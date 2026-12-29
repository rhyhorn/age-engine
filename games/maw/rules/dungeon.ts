import type { Random } from 'age';
import { Board, BOARD_SIZE, CELL_COUNT, getRowCells, type CellWeight } from './board.ts';
import {
  advanceEnemy,
  createEnemy,
  ENEMY_SPAWN,
  getActiveAttack,
  type AttackKind,
  type Enemy,
  type EnemyType,
} from '../entities/enemies.ts';
import type { Hero } from './hero.ts';
import { getItemAim, ITEMS, type ItemType } from '../entities/items.ts';
import type { Modifier, Modifiers } from '../entities/modifiers.ts';
import { PICKUP_EFFECTS, PICKUP_SPAWN, type PickupType } from '../entities/pickups.ts';
import { pickCells } from './random.ts';
import type { Run } from './run.ts';
import { TRAP_DAMAGE, TRAP_SPAWN, type TrapType } from '../entities/traps.ts';

/** Что ждёт героя в клетке: ничего плохого, урон или смерть. */
export type CellOutcome =
  | { readonly kind: 'safe' }
  | { readonly kind: 'damage'; readonly damage: number }
  | { readonly kind: 'death'; readonly damage: number };

/** Урон врага: насколько его текущая атака сильнее атаки героя того же вида. */
export function getEnemyDamage(enemy: Enemy, hero: Hero): number {
  const { kind, value } = getActiveAttack(enemy);
  return Math.max(0, value - hero[kind]);
}

/**
 * Золото за зачищенную комнату — когда в ней не осталось врагов и предметов. Умножается, как
 * любой доход золота.
 */
export const ROOM_CLEAR_GOLD = 2;

/** Модификатор, от которого зависит шанс попасть на врага с такой текущей атакой. */
const ENEMY_CHANCE: Record<AttackKind, Modifier> = { attack: 'attackChance', magic: 'magicChance' };
const PICKUP_CHANCE: Record<PickupType, Modifier> = { apple: 'appleChance', chest: 'chestChance' };
const TRAP_CHANCE: Record<TrapType, Modifier> = { spikes: 'spikesChance' };

type DangerEntry = { weight: number } & ({ enemy: EnemyType } | { trap: TrapType });

const DANGER_POOL: readonly DangerEntry[] = [
  ...ENEMY_SPAWN.types.map(({ type, weight }) => ({ enemy: type, weight })),
  ...TRAP_SPAWN.map(({ type, weight }) => ({ trap: type, weight })),
];

/** Комната с врагами: поле, герой и всё, что лежит на клетках. */
export class Dungeon {
  readonly board = new Board();
  readonly enemies = new Map<number, Enemy>();
  readonly pickups = new Map<number, PickupType>();
  /** Ловушки остаются на своих клетках до конца уровня. */
  readonly traps = new Map<number, TrapType>();
  readonly hero: Hero;
  /** Модификаторы шансов и бонус к множителю золота от зубов; за уровень зубы не меняются. */
  readonly modifiers: Modifiers;
  private readonly goldMultiplierBonus: number;
  private readonly random: Random;

  constructor(run: Run) {
    this.hero = run.hero;
    this.random = run.random;
    this.modifiers = run.modifiers;
    this.goldMultiplierBonus = run.goldMultiplierBonus;
    this.spawn();
  }

  /**
   * Вес клетки при выборе, куда попадёт игрок: 1 плюс модификатор её содержимого в процентах
   * (+50% даёт 1.5, -50% — 0.5). У врага считается атака, которая сейчас на значке. Пустая
   * клетка весит 1.
   */
  readonly weightOf: CellWeight = (index) => {
    const modifier = this.chanceModifierOf(index);
    return modifier ? 1 + this.modifiers[modifier] / 100 : 1;
  };

  private chanceModifierOf(index: number): Modifier | undefined {
    const enemy = this.enemies.get(index);
    if (enemy) return ENEMY_CHANCE[getActiveAttack(enemy).kind];
    const pickup = this.pickups.get(index);
    if (pickup) return PICKUP_CHANCE[pickup];
    const trap = this.traps.get(index);
    return trap && TRAP_CHANCE[trap];
  }

  /** Шанс (0..1) попасть на клетку, выбрав её ряд. */
  cellChance(index: number): number {
    return this.board.cellChance(index, this.weightOf);
  }

  /**
   * В каждом ряду — от `perRow.min` до `perRow.max` опасностей (враг или ловушка по весам) на
   * случайных клетках, остальные клетки заполняются предметами.
   */
  private spawn(): void {
    const { perRow } = ENEMY_SPAWN;
    for (let row = 0; row < BOARD_SIZE; row++) {
      const count = this.random.int(perRow.min, perRow.max);
      for (const cell of pickCells(getRowCells(row), count, this.random)) {
        const entry = this.random.pickWeighted(DANGER_POOL, ({ weight }) => weight);
        if ('enemy' in entry) this.enemies.set(cell, createEnemy(entry.enemy, this.random));
        else this.traps.set(cell, entry.trap);
      }
    }
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (this.enemies.has(cell) || this.traps.has(cell)) continue;
      this.pickups.set(cell, this.random.pickWeighted(PICKUP_SPAWN, ({ weight }) => weight).type);
    }
  }

  /** Урон при входе в клетку: от врага или ловушки. */
  cellDamage(index: number): number {
    const enemy = this.enemies.get(index);
    if (enemy) return getEnemyDamage(enemy, this.hero);
    const trap = this.traps.get(index);
    return trap ? TRAP_DAMAGE[trap] : 0;
  }

  cellOutcome(index: number): CellOutcome {
    const damage = this.cellDamage(index);
    if (damage === 0) return { kind: 'safe' };
    return { kind: this.hero.health - damage <= 0 ? 'death' : 'damage', damage };
  }

  /** В комнате не осталось ни врагов, ни предметов; шипы не в счёт. */
  get isCleared(): boolean {
    return this.enemies.size === 0 && this.pickups.size === 0;
  }

  /** Наградить героя за зачистку. Возвращает, сколько золота он получил. */
  rewardClear(): number {
    const before = this.hero.gold;
    this.hero.addGold(ROOM_CLEAR_GOLD, this.goldMultiplierBonus);
    return this.hero.gold - before;
  }

  /** Клетки с врагами. */
  enemyCells(): number[] {
    return [...this.enemies.keys()];
  }

  /** Ряды, в которые можно нацелить вихрь: те, где есть враги, — чтобы он не ушёл впустую. */
  rowItemTargets(): number[] {
    return Array.from({ length: BOARD_SIZE }, (_, row) => row).filter((row) =>
      getRowCells(row).some((cell) => this.enemies.has(cell)),
    );
  }

  /**
   * Сделает ли предмет сейчас хоть что-то: зелье — только раненому, вихрь и стрела — если есть
   * во что целиться. Копьё и бомбу можно использовать всегда: без врагов они просто тратятся.
   */
  canUseItem(item: ItemType): boolean {
    const { effect } = ITEMS[item];
    if (effect.kind === 'heal') return this.hero.health < this.hero.maxHealth;
    const aim = getItemAim(item);
    if (aim === 'row') return this.rowItemTargets().length > 0;
    if (aim === 'enemy') return this.enemies.size > 0;
    return true;
  }

  /**
   * Клетка, куда полетит предмет, который целится сам: случайный враг для копья. undefined —
   * предмет никуда не летит или врагов нет. Ничего не меняет: сцена сначала показывает полёт.
   */
  pickItemTarget(item: ItemType): number | undefined {
    if (ITEMS[item].effect.kind !== 'killRandomEnemy') return undefined;
    return pickCells(this.enemyCells(), 1, this.random)[0];
  }

  /**
   * Использовать предмет из слота на цели `target`: клетке от `pickItemTarget` или тому, что
   * выбрал игрок, — ряду для вихря, клетке врага для стрелы. Предмет пропадает из инвентаря.
   * Возвращает клетки убитых врагов или null, если предмет не использован: слот пуст, предмет
   * сейчас бесполезен или нацеленному предмету не дали цель. Враги после предмета не ходят.
   */
  useItem(slot: number, target?: number): number[] | null {
    const item = this.hero.itemAt(slot);
    if (item === null || !this.canUseItem(item)) return null;
    if (getItemAim(item) !== null && target === undefined) return null;

    const { effect } = ITEMS[item];
    let killed: number[] = [];
    if (effect.kind === 'heal') this.hero.heal(effect.amount);
    else if (effect.kind === 'killRowEnemies' && target !== undefined) {
      killed = this.killEnemies(getRowCells(target));
    } else if (effect.kind === 'killEnemyPerRow') killed = this.killEnemies(this.bombTargets());
    else if (target !== undefined) killed = this.killEnemies([target]);
    this.hero.removeItem(slot);
    return killed;
  }

  /** По случайному врагу в каждом ряду, где они есть. */
  private bombTargets(): number[] {
    return Array.from({ length: BOARD_SIZE }, (_, row) =>
      pickCells(getRowCells(row).filter((cell) => this.enemies.has(cell)), 1, this.random),
    ).flat();
  }

  /**
   * Убить врагов в клетках (где они ещё есть) и закрыть эти клетки, как посещённые. Если убит
   * хоть один — засчитывается один ход к двери, сколько бы их ни было.
   */
  private killEnemies(cells: readonly number[]): number[] {
    const killed = cells.filter((cell) => this.enemies.has(cell));
    for (const cell of killed) {
      this.enemies.delete(cell);
      this.board.markVisited(cell);
    }
    if (killed.length > 0) this.board.countMove();
    return killed;
  }

  /** Множитель золота сейчас: базовый у героя плюс бонус зубов. */
  get goldMultiplier(): number {
    return this.hero.goldMultiplier + this.goldMultiplierBonus;
  }

  /**
   * Клетка ряда, куда попадёт игрок, по весам клеток; ничего не меняет (см. `Board.pickRowCell`).
   */
  pickEntryCell(row: number): number | undefined {
    return this.board.pickRowCell(row, this.random, this.weightOf);
  }

  /**
   * Игрок входит в клетку. Враг бьёт героя и исчезает, предмет отдаёт своё и исчезает, шипы бьют,
   * но остаются — уйдя с них, игрок может попасть на них снова. Потом ходят враги.
   */
  enterCell(index: number): void {
    const previous = this.board.playerIndex;
    if (this.board.visited.has(index)) return;
    this.board.enterCell(index);
    if (previous !== null && this.traps.has(previous)) this.board.reopenCell(previous);

    this.hero.takeDamage(this.cellDamage(index));
    this.enemies.delete(index);

    const pickup = this.pickups.get(index);
    if (pickup) this.applyPickup(pickup);
    this.pickups.delete(index);

    for (const enemy of this.enemies.values()) advanceEnemy(enemy);
  }

  private applyPickup(type: PickupType): void {
    const effect = PICKUP_EFFECTS[type];
    if (effect.kind === 'heal') this.hero.heal(effect.amount);
    else this.hero.addGold(this.random.int(effect.min, effect.max), this.goldMultiplierBonus);
  }
}

import { Random } from 'age';
import type { BattleEvent, Weapon } from './events.ts';
import { isOpponent, opposite, type Facing, type Fighter, type Side } from './fighter.ts';
import { Health, MAX_MAX_HEALTH, MIN_MAX_HEALTH } from './health.ts';
import { Lane } from './lane.ts';

const HERO_MAX_HEALTH = 5;

/**
 * Состояние боя и его правила. Без графики и ввода: каждое действие сразу
 * доводит состояние до конечного и возвращает события для анимации.
 */
export class Battle {
  readonly lane = new Lane();
  readonly hero: Fighter;
  private readonly random: Random;
  private nextId = 0;
  private turnsTaken = 0;

  constructor(seed: number) {
    this.random = new Random(seed);
    this.hero = this.addFighter('hero', Math.floor(this.lane.cellCount / 2), 1, HERO_MAX_HEALTH);
    this.spawnEnemy();
  }

  /** Сколько ходов сделал герой с начала боя. */
  get turnCount(): number {
    return this.turnsTaken;
  }

  /** Засчитать ход героя. Вызывается после действия, которое что-то изменило. */
  endTurn(): BattleEvent[] {
    this.turnsTaken++;
    return [{ type: 'turnEnded', turn: this.turnsTaken }];
  }

  get enemies(): Fighter[] {
    return this.lane.fighters.filter((fighter) => fighter.side === 'enemy');
  }

  /** Сдвиг на cells клеток по взгляду (отрицательное — назад). Останавливается перед занятой клеткой или краем. */
  moveBy(fighter: Fighter, cells: number): BattleEvent[] {
    const direction = Math.sign(cells) * fighter.facing;
    const from = fighter.cell;
    let to = from;
    for (let i = 0; i < Math.abs(cells) && this.lane.isFree(to + direction); i++) to += direction;
    if (to === from) return [];

    fighter.cell = to;
    this.faceEnemiesToHero();
    return [{ type: 'moved', fighter, from, to }];
  }

  turn(fighter: Fighter): BattleEvent[] {
    fighter.facing = opposite(fighter.facing);
    return [{ type: 'turned', fighter }];
  }

  /** Удар по клеткам: урон получают только противники source. */
  attack(source: Fighter, cells: readonly number[], damage: number, weapon: Weapon): BattleEvent[] {
    const events: BattleEvent[] = [{ type: 'attacked', fighter: source, weapon, cells }];
    for (const cell of cells) {
      const target = this.lane.fighterAt(cell);
      if (target && isOpponent(source, target)) events.push(...this.damage(target, damage));
    }
    return events;
  }

  guard(fighter: Fighter, amount: number): BattleEvent[] {
    fighter.block += amount;
    return [{ type: 'guarded', fighter, amount }];
  }

  private damage(target: Fighter, amount: number): BattleEvent[] {
    const blocked = Math.min(target.block, amount);
    target.block -= blocked;
    // Урон сверх оставшихся сердечек пропадает: в событии — сколько здоровья
    // потеряно на самом деле, иначе анимация «вытечет» несуществующие сердечки.
    const lost = Math.min(target.health.current, amount - blocked);
    target.health.lose(lost);
    const events: BattleEvent[] = [{ type: 'damaged', fighter: target, amount: lost, blocked }];
    if (target.health.isDead) {
      this.lane.remove(target);
      events.push({ type: 'died', fighter: target });
    }
    return events;
  }

  private spawnEnemy(): void {
    const cells = this.lane.freeCells();
    if (cells.length === 0) return;
    this.addFighter('enemy', this.random.pick(cells), 1, this.random.int(MIN_MAX_HEALTH, MAX_MAX_HEALTH));
    this.faceEnemiesToHero();
  }

  private addFighter(side: Side, cell: number, facing: Facing, maxHealth: number): Fighter {
    const fighter: Fighter = { id: this.nextId++, side, cell, facing, health: new Health(maxHealth), block: 0 };
    this.lane.fighters.push(fighter);
    return fighter;
  }

  // Враги всегда смотрят на героя.
  private faceEnemiesToHero(): void {
    for (const enemy of this.enemies) enemy.facing = enemy.cell > this.hero.cell ? -1 : 1;
  }
}

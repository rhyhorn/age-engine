import { clamp, type Random } from 'age';
import { BOATMAN, CRAB, HERON, OWL, SNAIL, TOAD, type AllyCard, type EnemyCard } from '../entities/card.ts';
import { DiceSet } from './DiceSet.ts';
import { START_DICE, rollDice, type Die } from '../entities/dice.ts';
import { DiceSlots } from './DiceSlots.ts';
import { Enemy } from './Enemy.ts';

/** Сколько монет даёт полный набор. */
export const SET_REWARD = 1;
export const STASH_SIZE = 3;
/** Мест на подносе: с запасом на кубики от способностей. До 16 (`MAX_TRAY_COLUMNS` в view/layout.ts). */
const TRAY_CAPACITY = 10;
/** Сколько врагов помещается на доске. */
export const BOARD_SIZE = 5;

/** На чьей карте лежит здоровье, которое бьют враги. */
export type AllyId = 'hero' | 'helper';
export const ALLY_IDS: readonly AllyId[] = ['hero', 'helper'];
export const ALLY_CARDS: Readonly<Record<AllyId, AllyCard>> = { hero: BOATMAN, helper: OWL };

/** Кто выходит на каждое место доски; волна занимает места слева. */
const LINEUP: readonly EnemyCard[] = [SNAIL, HERON, TOAD, CRAB, TOAD];

/** Место, где может лежать кубик: сначала места подноса, за ними — запаса. */
export type Place = number;
export const TRAY_PLACES: readonly Place[] = Array.from({ length: TRAY_CAPACITY }, (_, i) => i);
export const STASH_PLACES: readonly Place[] = Array.from({ length: STASH_SIZE }, (_, i) => TRAY_CAPACITY + i);

/**
 * Куда можно положить кубик: здоровье героя или помощника (лечение), атака врага (ослабление),
 * слот здоровья врага, слот способности, слот набора с его значением или место в запасе.
 */
export type Target =
  | { readonly kind: 'heal'; readonly ally: AllyId }
  | { readonly kind: 'weaken'; readonly enemy: number }
  | { readonly kind: 'enemy'; readonly enemy: number; readonly slot: number }
  | { readonly kind: 'ability'; readonly ally: AllyId; readonly slot: number }
  | { readonly kind: 'set' }
  | { readonly kind: 'stash'; readonly place: Place };

/** Кубик, ушедший с подноса в запас. */
export interface StashMove {
  readonly from: Place;
  readonly to: Place;
  readonly die: Die;
}

/** Кубик, брошенный на поднос. */
export interface ThrownDie {
  readonly to: Place;
  readonly die: Die;
}

export interface RollResult {
  readonly stashed: readonly StashMove[];
  readonly thrown: readonly ThrownDie[];
}

function abilitySlots(ally: AllyId): DiceSlots | null {
  const { ability } = ALLY_CARDS[ally];
  return ability && new DiceSlots(ability.slots);
}

export class Battle {
  readonly set = new DiceSet();
  /** Места на доске слева направо; null — место пустое. */
  readonly enemies: (Enemy | null)[] = Array.from({ length: BOARD_SIZE }, () => null);
  readonly health: Record<AllyId, number> = { hero: BOATMAN.health, helper: OWL.health };
  /** Слоты способностей; null — у этой карты способности нет. */
  readonly abilities: Readonly<Record<AllyId, DiceSlots | null>> = {
    hero: abilitySlots('hero'),
    helper: abilitySlots('helper'),
  };
  /** Номер волны врагов, с единицы. */
  wave = 0;
  coins = 0;
  private readonly dice = new Map<Place, Die>();

  /** Кубик на этом месте; null — место пустое. */
  dieAt(place: Place): Die | null {
    return this.dice.get(place) ?? null;
  }

  /** Новый бросок: оставшиеся на подносе кубики уходят в запас, а не поместившиеся пропадают. */
  roll(random: Random): RollResult {
    const stashed = this.stashTray();
    return { stashed, thrown: this.throwDice(random, START_DICE) };
  }

  /** Заряжена ли способность и хватает ли на подносе места под её кубики. */
  canUseAbility(ally: AllyId): boolean {
    const { ability } = ALLY_CARDS[ally];
    if (!ability || !this.abilities[ally]?.isFull) return false;
    return this.freeTrayPlaces.length >= ability.extraDice;
  }

  /** Применить способность: её слоты освобождаются, на поднос летят новые кубики. */
  useAbility(ally: AllyId, random: Random): readonly ThrownDie[] {
    const { ability } = ALLY_CARDS[ally];
    if (!ability || !this.canUseAbility(ally)) throw new Error(`Battle.useAbility: способность ${ally} не готова`);
    this.abilities[ally]!.clear();
    return this.throwDice(random, ability.extraDice);
  }

  /** Куда подходит кубик с этого места: красный — к раненым, оранжевый — к атаке врагов, любой — к врагам, к способностям, в набор, а с подноса — ещё и в запас. */
  targetsFor(place: Place): Target[] {
    const die = this.dieAt(place);
    if (!die) return [];
    const targets: Target[] = [];
    if (die.color === 'red') {
      for (const ally of ALLY_IDS) if (this.canHeal(ally)) targets.push({ kind: 'heal', ally });
    }
    if (die.color === 'orange') {
      this.enemies.forEach((enemy, index) => {
        if (enemy?.canWeaken) targets.push({ kind: 'weaken', enemy: index });
      });
    }
    this.enemies.forEach((enemy, index) => {
      for (const slot of enemy?.health.slotsFor(die.value) ?? []) targets.push({ kind: 'enemy', enemy: index, slot });
    });
    for (const ally of ALLY_IDS) {
      for (const slot of this.abilities[ally]?.slotsFor(die.value) ?? []) targets.push({ kind: 'ability', ally, slot });
    }
    if (!this.set.has(die.value)) targets.push({ kind: 'set' });
    const stashPlace = this.freeStashPlace;
    if (TRAY_PLACES.includes(place) && stashPlace !== undefined) targets.push({ kind: 'stash', place: stashPlace });
    return targets;
  }

  /** Переложить кубик с подноса или из запаса в слот, полученный от `targetsFor`. */
  place(place: Place, target: Target): void {
    const die = this.dieAt(place);
    if (!die) throw new Error(`Battle.place: на месте ${place} нет кубика`);
    switch (target.kind) {
      case 'heal':
        this.health[target.ally] = Math.min(this.health[target.ally] + die.value, ALLY_CARDS[target.ally].health);
        break;
      case 'weaken':
        this.enemyAt(target.enemy).weaken(die.value);
        break;
      case 'enemy':
        this.enemyAt(target.enemy).health.put(target.slot, die);
        break;
      case 'ability':
        this.abilities[target.ally]!.put(target.slot, die);
        break;
      case 'set':
        this.set.add(die);
        break;
      case 'stash':
        this.dice.set(target.place, die);
        break;
    }
    this.dice.delete(place);
  }

  /** Бой проигран со смертью героя; без помощника он продолжается. */
  get isLost(): boolean {
    return this.health.hero === 0;
  }

  /** Места, на которых стоят враги. */
  get enemyPlaces(): number[] {
    return this.enemies.flatMap((enemy, index) => (enemy ? [index] : []));
  }

  enemyAt(index: number): Enemy {
    const enemy = this.enemies[index];
    if (!enemy) throw new Error(`Battle: на месте ${index} нет врага`);
    return enemy;
  }

  removeEnemy(index: number): void {
    this.enemies[index] = null;
  }

  /** Кого ударит враг: любой из живых, с равным шансом. */
  chooseVictim(random: Random): AllyId {
    return random.pick(ALLY_IDS.filter((ally) => this.health[ally] > 0));
  }

  /** Враг с этого места бьёт цель; возвращает, сколько здоровья потеряно. */
  enemyHit(index: number, victim: AllyId): number {
    const before = this.health[victim];
    this.health[victim] = clamp(before - this.enemyAt(index).attack, 0, before);
    return before - this.health[victim];
  }

  /** Выставить следующую волну: в первой один враг, в каждой новой на одного больше, пока есть места. */
  nextWave(): void {
    this.wave++;
    LINEUP.slice(0, this.wave).forEach((card, index) => {
      this.enemies[index] = new Enemy(card);
    });
  }

  /** Забрать награду за полный набор и начать его заново. */
  claimReward(): void {
    if (!this.set.isComplete) throw new Error('Battle.claimReward: набор не собран');
    this.set.clear();
    this.coins += SET_REWARD;
  }

  /** Лечить можно раненого; погибшего помощника кубик не вернёт. */
  private canHeal(ally: AllyId): boolean {
    return this.health[ally] > 0 && this.health[ally] < ALLY_CARDS[ally].health;
  }

  private get freeStashPlace(): Place | undefined {
    return STASH_PLACES.find((place) => !this.dice.has(place));
  }

  private get freeTrayPlaces(): Place[] {
    return TRAY_PLACES.filter((place) => !this.dice.has(place));
  }

  /** Бросить новые кубики на свободные места подноса. */
  private throwDice(random: Random, count: number): ThrownDie[] {
    const places = this.freeTrayPlaces;
    const thrown = rollDice(random, count).map((die, index) => ({ to: places[index]!, die }));
    for (const { to, die } of thrown) this.dice.set(to, die);
    return thrown;
  }

  /** Освободить поднос: кубики уходят в запас, пока там есть место. */
  private stashTray(): StashMove[] {
    const moves: StashMove[] = [];
    for (const from of TRAY_PLACES) {
      const die = this.dieAt(from);
      if (!die) continue;
      this.dice.delete(from);
      const to = this.freeStashPlace;
      if (to === undefined) continue;
      this.dice.set(to, die);
      moves.push({ from, to, die });
    }
    return moves;
  }
}

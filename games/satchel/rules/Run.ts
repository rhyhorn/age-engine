import type { Random } from 'age';
import { ARTIFACT_IDS, type ArtifactId } from '../entities/artifacts.ts';
import { Bag, type PackedItem } from './Bag.ts';
import { rollItems } from '../entities/items.ts';
import { generateMap, type MapNode, type RunMap } from './RunMap.ts';
import { canEnter, STAGE_SPINS, type LootItem, type SavedGame, type StageState } from './savedGame.ts';
import { SlotMachine, type Payout } from './SlotMachine.ts';
import { symbolRules } from './symbolRules.ts';
import type { SymbolId, SymbolRules } from '../entities/symbols/symbols.ts';

/** Сдвигов барабанов на старте партии; за каждую пройденную точку — ещё один. */
const START_SHIFTS = 3;
const SHIFTS_PER_STOP = 1;
/** Сколько сдвигов стоит заменить добычу. */
const REROLL_COST = 1;
/** Больше не накопить: иначе вёсла окупали бы повороты бесконечно. */
export const MAX_SHIFTS = 9;
/** Сколько сдвигов сверх этого даёт точка с такой наградой. */
export const REWARD_SHIFTS = 2;

/** Из скольких артефактов игрок выбирает один. */
const ARTIFACT_OFFER_SIZE = 3;
/** Сколько предметов выпадает перед первой точкой и после каждой пройденной. */
const LOOT_SIZE = 3;

const START_BAG: readonly PackedItem[] = [
  { id: 'purse', turns: 0, x: 1, y: 4 },
  { id: 'jar', turns: 0, x: 0, y: 0 },
  { id: 'bouquet', turns: 0, x: 2, y: 0 },
];

/**
 * Точка карты: `playing` — пуски ещё остались или последний не посчитан; `failed` — пуски кончились, а монет
 * меньше нужного; `choosingArtifact` — набрано, игрок выбирает артефакт; `passed` — можно уходить.
 */
export type StageResult = 'playing' | 'failed' | 'choosingArtifact' | 'passed';

export interface Stage {
  readonly index: number;
  readonly node: MapNode;
  readonly machine: SlotMachine;
  /** Артефакты на выбор за точку; null — выбора нет. */
  artifactOffer: readonly ArtifactId[] | null;
}

/** Партия: карта, пройденный путь, рюкзак и точка, в которой игрок сейчас. */
export class Run {
  readonly map: RunMap;
  readonly path: number[];
  readonly bag: Bag;
  /** Предметы рядом с рюкзаком, пока игрок его укладывает; null — рюкзак закрыт. */
  loot: LootItem[] | null;
  /** Артефакты в том порядке, в каком получены. */
  readonly artifacts: ArtifactId[];
  /**
   * Сколько барабанов ещё можно провернуть. Тратится при подсчёте: по одному за каждый
   * барабан, который стоит не так, как остановился, на сколько клеток его ни провернули.
   */
  shifts: number;
  /** null — игрок на карте. */
  stage: Stage | null = null;
  private readonly random: Random;

  /** `saved` — с какого места продолжить; null — новая партия. */
  constructor(random: Random, saved: SavedGame | null) {
    this.random = random;
    this.map = saved?.map ?? generateMap(random);
    this.path = [...(saved?.path ?? [])];
    this.bag = new Bag(saved?.bag ?? START_BAG);
    this.loot = saved ? saved.loot && [...saved.loot] : this.rollLoot(LOOT_SIZE);
    this.artifacts = [...(saved?.artifacts ?? [])];
    this.shifts = saved?.shifts ?? START_SHIFTS;
    if (saved?.stage) this.stage = this.createStage(saved.stage);
  }

  /** Символы, которые сейчас в игре: в точке — на лентах, вне её — в рюкзаке. */
  get symbols(): SymbolId[] {
    return this.stage?.machine.symbols ?? this.bag.strips.flat().filter((cell) => cell !== null);
  }

  /** Правила символов в этой партии: с поправкой на артефакты. */
  get rules(): SymbolRules {
    return symbolRules(this.artifacts);
  }

  /** Пройдены все ряды, включая финальную точку. */
  get isWon(): boolean {
    return this.path.length === this.map.length;
  }

  /** Точки следующего ряда, куда можно пойти. */
  get choices(): number[] {
    const row = this.map[this.path.length] ?? [];
    return row.flatMap((_, index) => (canEnter(this.map, this.path, index) ? [index] : []));
  }

  get stageResult(): StageResult {
    if (!this.stage) return 'playing';
    const { machine, node, artifactOffer } = this.stage;
    if (artifactOffer) return 'choosingArtifact';
    if (machine.spins < STAGE_SPINS || machine.isArranging) return 'playing';
    return machine.coins < node.target ? 'failed' : 'passed';
  }

  enter(index: number): Stage {
    const strips = this.bag.strips;
    const positions = strips.map(() => 0);
    this.stage = this.createStage({ index, artifactOffer: null, coins: 0, spins: 0, strips, positions, isArranging: false });
    return this.stage;
  }

  /** Сдвигов останется после подсчёта, если поле останется как сейчас. */
  get shiftsLeft(): number {
    return this.shifts - Math.max(0, this.shiftedReels - this.freeShifts);
  }

  /** Сколько сдвигов принесёт поле, если посчитать его сейчас, с учётом предела запаса. */
  get gainedShifts(): number {
    return Math.min(this.stage?.machine.shiftsPreview ?? 0, Math.max(0, MAX_SHIFTS - this.shiftsLeft));
  }

  /** Есть ли чем проворачивать барабаны в этом пуске. */
  get canArrange(): boolean {
    return this.shifts + this.freeShifts > 0;
  }

  /** Сколько барабанов за пуск проворачивается бесплатно. */
  private get freeShifts(): number {
    return this.artifacts.includes('charonHand') ? 1 : 0;
  }

  private get shiftedReels(): number {
    return this.stage?.machine.shiftedReels ?? 0;
  }

  /** Уже сдвинутый барабан крутится бесплатно, новый — если хватает сдвигов. */
  canShift(reel: number): boolean {
    const machine = this.stage?.machine;
    if (!machine?.isArranging) return false;
    return machine.isShifted(reel) || this.shiftedReels < this.shifts + this.freeShifts;
  }

  /**
   * Посчитать пуск, списать сдвиги за провёрнутые барабаны и начислить принесённые символами.
   * В выплатах — сколько сдвигов начислено на самом деле: лишние сверх `MAX_SHIFTS` пропадают.
   */
  count(): Payout[] {
    const { machine } = this.stage!;
    this.shifts = this.shiftsLeft;
    return machine.count().map((payout) => ({ ...payout, shifts: this.addShifts(payout.shifts) }));
  }

  /** Начислить сдвиги; возвращает, сколько поместилось в запас. */
  private addShifts(amount: number): number {
    const added = Math.max(0, Math.min(amount, MAX_SHIFTS - this.shifts));
    this.shifts += added;
    return added;
  }

  /** Открыть рюкзак на карте, чтобы переложить предметы. */
  openBag(): void {
    this.loot = [];
  }

  /** Закрыть рюкзак: что осталось рядом, пропадает. */
  closeBag(): void {
    this.loot = null;
  }

  /** Есть ли что заменять в добыче и хватает ли на это сдвигов. */
  get canReroll(): boolean {
    return this.shifts >= REROLL_COST && (this.loot?.some(({ isNew }) => isNew) ?? false);
  }

  /** Заменить за сдвиг всю добычу, которую игрок ещё не взял. */
  reroll(): void {
    if (!this.loot || !this.canReroll) return;
    this.shifts -= REROLL_COST;
    const replaced = this.loot.filter(({ isNew }) => isNew);
    const kept = this.loot.filter(({ isNew }) => !isNew);
    this.loot = [...this.rollLoot(replaced.length, replaced), ...kept];
  }

  private rollLoot(count: number, replaced: readonly LootItem[] = []): LootItem[] {
    return rollItems(this.random, count, replaced.map(({ id }) => id)).map((id) => ({ id, turns: 0, isNew: true }));
  }

  /** Предложить артефакты, если точка их даёт и ещё есть какие. */
  offerArtifacts(): void {
    const missing = ARTIFACT_IDS.filter((artifact) => !this.artifacts.includes(artifact));
    if (this.stage?.node.reward !== 'artifact' || missing.length === 0) return;
    this.stage.artifactOffer = this.random.shuffle(missing).slice(0, ARTIFACT_OFFER_SIZE);
  }

  takeArtifact(artifact: ArtifactId): void {
    this.artifacts.push(artifact);
    if (this.stage) this.stage.artifactOffer = null;
  }

  /** Отметить точку пройденной: дать сдвиги и, если партия не кончена, добычу. */
  leave(): void {
    if (!this.stage) return;
    this.addShifts(SHIFTS_PER_STOP + (this.stage.node.reward === 'shifts' ? REWARD_SHIFTS : 0));
    this.path.push(this.stage.index);
    this.stage = null;
    if (!this.isWon) this.loot = this.rollLoot(LOOT_SIZE);
  }

  get state(): SavedGame {
    const { bag, loot, artifacts, shifts, map, path } = this;
    const stage = this.stage && {
      index: this.stage.index,
      artifactOffer: this.stage.artifactOffer,
      ...this.stage.machine.state,
    };
    return { bag: bag.items, loot, artifacts, shifts, map, path, stage };
  }

  private createStage({ index, artifactOffer, ...machine }: StageState): Stage {
    const node = this.map[this.path.length]![index]!;
    const spinsBefore = this.path.length * STAGE_SPINS;
    return { index, node, artifactOffer, machine: new SlotMachine(this.random, machine, this.rules, spinsBefore) };
  }
}

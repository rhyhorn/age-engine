import type { Random } from 'age';
import { ARTIFACT_IDS, type ArtifactId } from '../entities/artifacts/artifacts.ts';
import { generateMap, type MapNode, type RunMap } from './RunMap.ts';
import { canEnter, STAGE_SPINS, type SavedGame } from './savedGame.ts';
import { SlotMachine, type Payout } from './SlotMachine.ts';
import { symbolRules } from './symbolRules.ts';
import type { SymbolId, SymbolRules } from '../entities/symbols/definition.ts';

/** Сдвигов барабанов на старте партии; за каждую пройденную точку — ещё один. */
const START_SHIFTS = 3;
const SHIFTS_PER_STOP = 1;
/** Сколько сдвигов стоит заменить символы, предложенные на выбор. */
const REROLL_COST = 1;
/** Больше не накопить: иначе вёсла окупали бы повороты бесконечно. */
export const MAX_SHIFTS = 9;
/** Сколько сдвигов сверх этого даёт точка с такой наградой. */
export const REWARD_SHIFTS = 2;

/** Из скольких артефактов игрок выбирает один за точку. */
const ARTIFACT_OFFER_SIZE = 3;

const START_INVENTORY: readonly SymbolId[] = [
  'obol', 'obol', 'obol', 'obol', 'obol',
  'moth', 'moth', 'moth',
  'lily', 'lily', 'lily',
];

/**
 * Точка карты: `playing` — пуски ещё остались, последний не посчитан или не выбран символ за
 * него; `failed` — пуски кончились, а монет меньше нужного; `rewarding` — набрано, игрок выбирает
 * награду; `choosingArtifact` — выбирает артефакт; `passed` — всё выбрано, можно на карту.
 */
export type StageResult = 'playing' | 'failed' | 'rewarding' | 'choosingArtifact' | 'passed';

export interface Stage {
  readonly index: number;
  readonly node: MapNode;
  readonly machine: SlotMachine;
  isRewarding: boolean;
  /** Артефакты на выбор за точку; null — ещё не предложены. */
  artifactOffer: readonly ArtifactId[] | null;
}

/** Партия: карта, пройденный путь, общий инвентарь и точка, в которой игрок сейчас. */
export class Run {
  readonly map: RunMap;
  readonly path: number[];
  readonly inventory: SymbolId[];
  /** Артефакты в том порядке, в каком получены: по одному за точку. */
  readonly artifacts: ArtifactId[];
  /**
   * Сколько барабанов ещё можно провернуть. Тратится при подсчёте: по одному за каждый
   * барабан, который стоит не так, как остановился, на сколько клеток его ни провернули.
   */
  shifts: number;
  /** null — игрок на карте. */
  stage: Stage | null = null;
  /** Символов, появившихся с прошлого подсчёта, — пока игрок на карте; в точке их считает автомат. */
  private carriedArrivals: number;
  private readonly random: Random;

  /** `saved` — с какого места продолжить; null — новая партия. */
  constructor(random: Random, saved: SavedGame | null) {
    this.random = random;
    this.map = saved?.map ?? generateMap(random);
    this.path = [...(saved?.path ?? [])];
    this.inventory = [...(saved?.inventory ?? START_INVENTORY)];
    this.artifacts = [...(saved?.artifacts ?? [])];
    this.shifts = saved?.shifts ?? START_SHIFTS;
    this.carriedArrivals = saved?.arrived ?? 0;
    if (saved?.stage) {
      const { index, isRewarding, artifactOffer, ...machine } = saved.stage;
      this.stage = { ...this.createStage(index, machine), isRewarding, artifactOffer };
    }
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
    const { machine, node, isRewarding, artifactOffer } = this.stage;
    if (isRewarding) return 'rewarding';
    if (artifactOffer) return 'choosingArtifact';
    if (machine.spins < STAGE_SPINS || machine.isArranging) return 'playing';
    if (machine.coins < node.target) return 'failed';
    return machine.offer ? 'playing' : 'passed';
  }

  enter(index: number): Stage {
    this.stage = this.createStage(index, { coins: 0, spins: 0, offer: null, field: null });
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

  /** Есть ли что заменять в выборе символа и хватает ли на это сдвигов. */
  get canReroll(): boolean {
    return this.stage?.machine.offer != null && this.shifts >= REROLL_COST;
  }

  /** Заменить предложенные символы за сдвиг: новые выпадают с теми же шансами, а в награде — только редкие. */
  reroll(): void {
    if (!this.stage || !this.canReroll) return;
    this.shifts -= REROLL_COST;
    this.stage.machine.replaceOffer(this.stage.isRewarding ? 'reward' : 'spin');
  }

  /** Перейти к выбору награды, если за точку её выбирают; сдвиги начисляет `leave`. */
  startReward(): void {
    const { stage } = this;
    if (stage?.node.reward !== 'remove' && stage?.node.reward !== 'rare') return;
    stage.isRewarding = true;
    if (stage.node.reward === 'rare') stage.machine.offerRare();
  }

  /** Награда выбрана или пропущена. */
  finishReward(): void {
    if (this.stage) this.stage.isRewarding = false;
  }

  /** Предложить артефакты за точку: только те, которых ещё нет. За финал не дают — партия кончена. */
  offerArtifacts(): void {
    const isFinal = this.path.length === this.map.length - 1;
    const missing = ARTIFACT_IDS.filter((artifact) => !this.artifacts.includes(artifact));
    if (!this.stage || isFinal || missing.length === 0) return;
    this.stage.artifactOffer = this.random.shuffle(missing).slice(0, ARTIFACT_OFFER_SIZE);
  }

  takeArtifact(artifact: ArtifactId): void {
    this.artifacts.push(artifact);
    if (this.stage) this.stage.artifactOffer = null;
  }

  /** Убрать из инвентаря один символ этого вида. */
  removeSymbol(symbol: SymbolId): void {
    this.inventory.splice(this.inventory.indexOf(symbol), 1);
  }

  /** Отметить точку пройденной и вернуться на карту. */
  leave(): void {
    this.addShifts(SHIFTS_PER_STOP + (this.stage?.node.reward === 'shifts' ? REWARD_SHIFTS : 0));
    if (this.stage) {
      this.path.push(this.stage.index);
      this.carriedArrivals = this.stage.machine.arrived;
    }
    this.stage = null;
  }

  get state(): SavedGame {
    const stage = this.stage && {
      index: this.stage.index,
      isRewarding: this.stage.isRewarding,
      artifactOffer: this.stage.artifactOffer,
      ...this.stage.machine.state,
    };
    const { inventory, artifacts, shifts, map, path } = this;
    const arrived = this.stage?.machine.arrived ?? this.carriedArrivals;
    return { inventory, artifacts, shifts, arrived, map, path, stage };
  }

  private createStage(index: number, machine: SlotMachine['state']): Stage {
    const node = this.map[this.path.length]![index]!;
    const spinsBefore = this.path.length * STAGE_SPINS;
    return {
      index,
      node,
      isRewarding: false,
      artifactOffer: null,
      machine: new SlotMachine(this.random, this.inventory, machine, this.rules, spinsBefore, this.carriedArrivals),
    };
  }
}

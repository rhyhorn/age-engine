import { ARTIFACT_IDS, type ArtifactId } from '../entities/artifacts.ts';
import { LANE_COUNT, REWARDS, type MapNode, type RunMap } from './RunMap.ts';
import { Bag, type PackedItem, type TurnedItem } from './Bag.ts';
import { ITEM_IDS } from '../entities/items.ts';
import { REEL_COUNT, ROW_COUNT, type Cell } from './SlotMachine.ts';
import { SYMBOL_IDS } from '../entities/symbols/symbols.ts';

/** Сколько пусков даётся в каждой точке карты. */
export const STAGE_SPINS = 3;

/** Автомат посреди точки карты. */
export interface MachineState {
  readonly coins: number;
  readonly spins: number;
  /** Ленты барабанов, какими они стали за пуски этой точки. */
  readonly strips: readonly (readonly Cell[])[];
  /** Какая клетка каждой ленты в верхнем ряду. */
  readonly positions: readonly number[];
  /** Пуск ещё не посчитан: барабаны можно проворачивать. */
  readonly isArranging: boolean;
}

/** Точка карты, в которой сейчас игрок. */
export interface StageState extends MachineState {
  /** Номер точки в её ряду. */
  readonly index: number;
  /** Точка пройдена, и игрок выбирает артефакт; иначе null. */
  readonly artifactOffer: readonly ArtifactId[] | null;
}

/** Предмет рядом с рюкзаком: что не положено, пропадёт. */
export interface LootItem extends TurnedItem {
  /** Из добычи, а не вынут из рюкзака: такие можно заменить за сдвиг. */
  readonly isNew: boolean;
}

/** Всё, что нужно, чтобы продолжить игру с последней контрольной точки. */
export interface SavedGame {
  readonly bag: readonly PackedItem[];
  /** Предметы рядом с рюкзаком, пока игрок его укладывает; null — рюкзак закрыт. */
  readonly loot: readonly LootItem[] | null;
  readonly artifacts: readonly ArtifactId[];
  /** Сколько барабанов ещё можно провернуть за партию. */
  readonly shifts: number;
  readonly map: RunMap;
  /** Пройденные точки: номер в ряду для каждого ряда с начала карты. */
  readonly path: readonly number[];
  /** null — игрок на карте или укладывает рюкзак. */
  readonly stage: StageState | null;
}

/** Проверить прочитанное сохранение; null — если это не похоже на игру. */
export function parseSavedGame(data: unknown): SavedGame | null {
  if (!isRecord(data)) return null;
  const { bag, loot, artifacts, shifts, map, path, stage } = data;
  if (!isBag(bag) || !isLoot(loot) || !isArtifactList(artifacts) || !isCount(shifts) || !isMap(map)) return null;
  if (!Array.isArray(path) || path.length > map.length) return null;
  if (!path.every((index, row) => isIndex(index, map[row]!.length) && canEnter(map, path.slice(0, row), index))) {
    return null;
  }
  if (stage === null) return { bag, loot, artifacts, shifts, map, path, stage };
  if (loot !== null || !isStage(stage) || path.length === map.length || !canEnter(map, path, stage.index)) return null;
  if (stage.artifactOffer?.some((artifact) => artifacts.includes(artifact))) return null;
  return { bag, loot, artifacts, shifts, map, path, stage };
}

/** Можно ли из конца пути `path` перейти в точку `index` следующего ряда. */
export function canEnter(map: RunMap, path: readonly number[], index: number): boolean {
  const row = map[path.length];
  if (!row || !isIndex(index, row.length)) return false;
  if (path.length === 0) return true;
  const from = map[path.length - 1]![path[path.length - 1]!]!;
  return from.next.includes(index);
}

function isMap(value: unknown): value is RunMap {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every(
    (row: unknown, rowIndex) =>
      Array.isArray(row) &&
      row.length > 0 &&
      row.every((node) => isNode(node, rowIndex === value.length - 1 ? 0 : (value[rowIndex + 1] as unknown[]).length)),
  );
}

/** `nextCount` — сколько точек в следующем ряду; у последнего ряда путей дальше нет. */
function isNode(value: unknown, nextCount: number): value is MapNode {
  if (!isRecord(value)) return false;
  const { lane, target, reward, next } = value;
  const rewards: readonly unknown[] = REWARDS;
  if (reward !== null && !rewards.includes(reward)) return false;
  if (!isIndex(lane, LANE_COUNT) || !isCount(target) || target === 0 || !Array.isArray(next)) return false;
  if (nextCount > 0 && next.length === 0) return false;
  return next.every((index) => isIndex(index, nextCount));
}

function isStage(value: unknown): value is StageState {
  if (!isRecord(value)) return false;
  const { index, artifactOffer, coins, spins, strips, positions, isArranging } = value;
  if (!isCount(index) || !isCount(coins) || !isCount(spins) || spins > STAGE_SPINS) return false;
  if (typeof isArranging !== 'boolean' || (isArranging && spins === 0)) return false;
  if (artifactOffer !== null) {
    if (!isArtifactList(artifactOffer) || artifactOffer.length === 0) return false;
    if (spins !== STAGE_SPINS || isArranging) return false;
  }
  if (!isStrips(strips) || !Array.isArray(positions) || positions.length !== REEL_COUNT) return false;
  return positions.every((position, reel) => isIndex(position, strips[reel]!.length));
}

function isStrips(value: unknown): value is Cell[][] {
  const known: readonly unknown[] = SYMBOL_IDS;
  return (
    Array.isArray(value) &&
    value.length === REEL_COUNT &&
    value.every(
      (strip) => Array.isArray(strip) && strip.length >= ROW_COUNT && strip.every((cell) => cell === null || known.includes(cell)),
    )
  );
}

function isTurnedItem(value: unknown): value is TurnedItem & Record<string, unknown> {
  const known: readonly unknown[] = ITEM_IDS;
  return isRecord(value) && known.includes(value.id) && isIndex(value.turns, 4);
}

function isBag(value: unknown): value is PackedItem[] {
  if (!Array.isArray(value)) return false;
  const bag = new Bag([]);
  return value.every((item: unknown) => {
    if (!isTurnedItem(item) || !isCount(item.x) || !isCount(item.y)) return false;
    const { id, turns, x, y } = item;
    const packed = { id, turns, x, y };
    if (bag.blockers(packed)?.length !== 0) return false;
    bag.add(packed);
    return true;
  });
}

function isLoot(value: unknown): value is LootItem[] | null {
  return value === null || (Array.isArray(value) && value.every((item) => isTurnedItem(item) && typeof item.isNew === 'boolean'));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isIndex(value: unknown, length: number): value is number {
  return isCount(value) && value < length;
}

function isArtifactList(value: unknown): value is ArtifactId[] {
  const known: readonly unknown[] = ARTIFACT_IDS;
  return Array.isArray(value) && new Set(value).size === value.length && value.every((item) => known.includes(item));
}

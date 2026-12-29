import { ARTIFACT_IDS, type ArtifactId } from '../entities/artifacts/artifacts.ts';
import { LANE_COUNT, REWARDS, type MapNode, type RunMap } from './RunMap.ts';
import { REEL_COUNT, ROW_COUNT, type Field } from './SlotMachine.ts';
import { SYMBOL_IDS, type SymbolId } from '../entities/symbols/definition.ts';

/** Сколько пусков даётся в каждой точке карты. */
export const STAGE_SPINS = 3;

/** Автомат посреди точки карты. */
export interface MachineState {
  readonly coins: number;
  readonly spins: number;
  /** Символы на выбор, если пуск уже посчитан, а выбор ещё не сделан. */
  readonly offer: readonly SymbolId[] | null;
  /** Поле пуска, который ещё не посчитан (барабаны можно проворачивать); иначе null. */
  readonly field: Field | null;
}

/** Точка карты, в которой сейчас игрок. */
export interface StageState extends MachineState {
  /** Номер точки в её ряду. */
  readonly index: number;
  /** Точка пройдена, и игрок выбирает награду: символ на удаление или редкий (тогда он в `offer`). */
  readonly isRewarding: boolean;
  /** Точка пройдена, награда выбрана, и игрок выбирает артефакт; иначе null. */
  readonly artifactOffer: readonly ArtifactId[] | null;
}

/** Всё, что нужно, чтобы продолжить игру с последней контрольной точки. */
export interface SavedGame {
  readonly inventory: readonly SymbolId[];
  readonly artifacts: readonly ArtifactId[];
  /** Сколько барабанов ещё можно провернуть за партию. */
  readonly shifts: number;
  /** Сколько символов попало в инвентарь с прошлого подсчёта. */
  readonly arrived: number;
  readonly map: RunMap;
  /** Пройденные точки: номер в ряду для каждого ряда с начала карты. */
  readonly path: readonly number[];
  /** null — игрок на карте и выбирает, куда идти. */
  readonly stage: StageState | null;
}

/** Проверить прочитанное сохранение; null — если это не похоже на игру. */
export function parseSavedGame(data: unknown): SavedGame | null {
  if (!isRecord(data)) return null;
  // В сохранениях до появления летописца поля `arrived` нет.
  const { inventory, artifacts, shifts, arrived = 0, map, path, stage } = data;
  if (!isSymbolList(inventory) || !isArtifactList(artifacts) || !isCount(shifts) || !isCount(arrived) || !isMap(map)) return null;
  if (!Array.isArray(path) || path.length > map.length) return null;
  if (!path.every((index, row) => isIndex(index, map[row]!.length) && canEnter(map, path.slice(0, row), index))) {
    return null;
  }
  if (stage === null) return { inventory, artifacts, shifts, arrived, map, path, stage };
  if (!isStage(stage) || path.length === map.length || !canEnter(map, path, stage.index)) return null;
  if (stage.artifactOffer?.some((artifact) => artifacts.includes(artifact))) return null;
  return { inventory, artifacts, shifts, arrived, map, path, stage };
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
  const { index, isRewarding, artifactOffer, coins, spins, offer, field } = value;
  if (typeof isRewarding !== 'boolean' || (isRewarding && spins !== STAGE_SPINS)) return false;
  if (!isCount(index) || !isCount(coins) || !isCount(spins) || spins > STAGE_SPINS) return false;
  if (artifactOffer !== null) {
    if (!isArtifactList(artifactOffer) || artifactOffer.length === 0) return false;
    if (isRewarding || spins !== STAGE_SPINS || offer !== null || field !== null) return false;
  }
  if (field !== null && (offer !== null || spins === 0 || !isField(field))) return false;
  return offer === null || (isSymbolList(offer) && offer.length > 0);
}

function isField(value: unknown): value is Field {
  const known: readonly unknown[] = SYMBOL_IDS;
  return (
    Array.isArray(value) &&
    value.length === REEL_COUNT &&
    value.every(
      (cells) => Array.isArray(cells) && cells.length === ROW_COUNT && cells.every((cell) => cell === null || known.includes(cell)),
    )
  );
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

function isSymbolList(value: unknown): value is SymbolId[] {
  const known: readonly unknown[] = SYMBOL_IDS;
  return Array.isArray(value) && value.every((item) => known.includes(item));
}

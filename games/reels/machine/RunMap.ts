import type { Random } from 'age';

/** Дорожек по вертикали; соседние ряды карты связаны только через соседние дорожки. */
export const LANE_COUNT = 3;

/**
 * Сколько монет нужно набрать в точке каждого ряда, если её сумма средняя. Растёт вслед за
 * доходом: инвентарь пополняется после каждого пуска, а за каждую точку игрок получает артефакт.
 */
// 28, а не 30: иначе после округления до 5 точка без награды стоит столько же, сколько с наградой.
const ROW_TARGETS = [28, 48, 70, 90, 115, 140, 165];
/** Что игрок получает за пройденную точку сверх обычного: убрать символ, взять редкий, сдвиги. */
export const REWARDS = ['remove', 'rare', 'shifts'] as const;
export type Reward = (typeof REWARDS)[number];

interface StopKind {
  /** Сумма точки относительно средней в ряду. */
  readonly factor: number;
  /** Награда — одна из этих; пусто — без награды. */
  readonly rewards: readonly Reward[];
}

/** Точки одного ряда: чем больше сумма, тем лучше награда. */
const STOP_KINDS: readonly StopKind[] = [
  { factor: 0.8, rewards: [] },
  { factor: 0.9, rewards: ['remove', 'shifts'] },
  { factor: 1.4, rewards: ['rare'] },
];
/** За финалом партия кончается, награждать незачем. */
const FINAL_KIND: StopKind = { factor: 1, rewards: [] };

export interface MapNode {
  readonly lane: number;
  /** Сколько монет нужно набрать за пуски точки, чтобы пройти её. */
  readonly target: number;
  /** null — точка без награды. */
  readonly reward: Reward | null;
  /** Куда отсюда можно пойти: номера точек следующего ряда. */
  readonly next: readonly number[];
}

/** Ряды карты слева направо; в последнем одна точка — финал. */
export type RunMap = readonly (readonly MapNode[])[];

export function generateMap(random: Random): RunMap {
  const lanes = ROW_TARGETS.map((_, row) => (row === ROW_TARGETS.length - 1 ? [1] : rowLanes(random)));
  return lanes.map((current, row) => {
    const nextLanes = lanes[row + 1] ?? [];
    const kinds = current.length === 1 ? [FINAL_KIND] : random.shuffle([...STOP_KINDS]);
    return current.map((lane, index) => ({
      lane,
      target: roundTo5(ROW_TARGETS[row]! * kinds[index]!.factor),
      reward: pickReward(random, kinds[index]!.rewards),
      next: nextLanes.flatMap((nextLane, nextIndex) => (Math.abs(nextLane - lane) <= 1 ? [nextIndex] : [])),
    }));
  }).map((row) => uncross(row));
}

function pickReward(random: Random, rewards: readonly Reward[]): Reward | null {
  return rewards.length > 0 ? rewards[random.int(0, rewards.length - 1)]! : null;
}

/**
 * Две или три дорожки из трёх, по возрастанию. С любыми двумя у каждой дорожки соседнего ряда
 * найдётся соседняя здесь, поэтому все точки карты достижимы и из каждой есть путь дальше.
 */
function rowLanes(random: Random): number[] {
  const all = Array.from({ length: LANE_COUNT }, (_, lane) => lane);
  if (random.int(0, 2) === 0) return all;
  const skipped = random.int(0, LANE_COUNT - 1);
  return all.filter((lane) => lane !== skipped);
}

/**
 * Убрать пересечения: путь с верхней дорожки вниз и с нижней вверх рисуются крестом. Из пары
 * убирается путь, без которого обе точки сохраняют хотя бы один выход и вход.
 */
function uncross(row: readonly MapNode[]): MapNode[] {
  const next = row.map((node) => [...node.next]);
  const incoming = (target: number) => next.filter((targets) => targets.includes(target)).length;
  for (let upper = 0; upper < row.length; upper++) {
    for (let lower = upper + 1; lower < row.length; lower++) {
      for (const down of [...next[upper]!]) {
        const up = next[lower]!.find((target) => target < down);
        if (up === undefined) continue;
        if (next[upper]!.length > 1 && incoming(down) > 1) remove(next[upper]!, down);
        else if (next[lower]!.length > 1 && incoming(up) > 1) remove(next[lower]!, up);
      }
    }
  }
  return row.map((node, index) => ({ ...node, next: next[index]! }));
}

function remove(list: number[], item: number): void {
  list.splice(list.indexOf(item), 1);
}

function roundTo5(value: number): number {
  return Math.round(value / 5) * 5;
}

import type { Random } from 'age';

/** `count` разных клеток в случайном порядке. */
export function pickCells(cells: readonly number[], count: number, random: Random): number[] {
  const pool = [...cells];
  return Array.from(
    { length: Math.min(count, pool.length) },
    () => pool.splice(random.int(0, pool.length - 1), 1)[0]!,
  );
}

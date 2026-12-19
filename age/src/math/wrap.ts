/** Индекс по кругу: за последним из `count` идёт нулевой, перед нулевым — последний. */
export function wrap(index: number, count: number): number {
  return ((index % count) + count) % count;
}

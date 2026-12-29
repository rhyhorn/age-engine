import type { Random } from 'age';
import { COLUMNS, type Cell } from './grid.ts';
import { createEnemy, type Enemy } from './enemy.ts';
import type { EnemyKind } from '../entities/enemyTypes.ts';

/** Кто выходит в бой: сколько врагов каждого вида и в скольких верхних рядах они стоят. */
export const ENCOUNTER = {
  rows: 3,
  enemies: { bug: 4, gunner: 2 } satisfies Record<EnemyKind, number>,
};

/** Враги боя в случайных разных клетках верхних `ENCOUNTER.rows` рядов. */
export function spawnEnemies(random: Random): Enemy[] {
  const spots: Cell[] = [];
  for (let row = 0; row < ENCOUNTER.rows; row++) {
    for (let column = 0; column < COLUMNS; column++) spots.push({ column, row });
  }
  const kinds = Object.entries(ENCOUNTER.enemies).flatMap(([kind, count]) => Array<EnemyKind>(count).fill(kind as EnemyKind));
  const cells = random.shuffle(spots);
  return kinds.map((kind, i) => createEnemy(kind, cells[i]!));
}

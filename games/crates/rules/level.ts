import { FIELD_COLUMNS, FIELD_ROWS } from '../entities/grid.ts';

export type Tile = 'outside' | 'wall' | 'floor';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Level {
  readonly width: number;
  readonly height: number;
  readonly tiles: readonly Tile[];
  readonly targets: readonly boolean[];
  readonly boxes: readonly Point[];
  readonly player: Point;
}

// Стандартная текстовая запись Sokoban:
// # стена, пробел пол, . цель, $ ящик, * ящик на цели, @ игрок, + игрок на цели.
export function parseLevel(rows: readonly string[]): Level {
  const height = rows.length;
  const width = Math.max(...rows.map((row) => row.length));
  if (width > FIELD_COLUMNS || height > FIELD_ROWS) {
    throw new Error(`Уровень ${width}×${height} не помещается в поле ${FIELD_COLUMNS}×${FIELD_ROWS}`);
  }

  const walls: boolean[] = [];
  const targets: boolean[] = [];
  const boxes: Point[] = [];
  let player: Point | null = null;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = rows[y]![x] ?? ' ';
      walls.push(ch === '#');
      targets.push(ch === '.' || ch === '*' || ch === '+');
      if (ch === '$' || ch === '*') boxes.push({ x, y });
      if (ch === '@' || ch === '+') {
        if (player) throw new Error('В уровне больше одного игрока');
        player = { x, y };
      }
    }
  }

  if (!player) throw new Error('В уровне нет игрока');
  const targetCount = targets.filter(Boolean).length;
  if (boxes.length !== targetCount) {
    throw new Error(`Ящиков ${boxes.length}, а целей ${targetCount}`);
  }

  const inside = floodFrom(player, width, height, walls);
  const tiles: Tile[] = walls.map((isWall, i) => (isWall ? 'wall' : inside[i] ? 'floor' : 'outside'));

  return { width, height, tiles, targets, boxes, player };
}

// Пробелы в записи — и пол, и пустота снаружи. Пол — то, куда может дойти игрок.
function floodFrom(start: Point, width: number, height: number, walls: readonly boolean[]): boolean[] {
  const inside = walls.map(() => false);
  const stack: Point[] = [start];
  while (stack.length > 0) {
    const { x, y } = stack.pop()!;
    if (x < 0 || y < 0 || x >= width || y >= height) {
      throw new Error('Уровень не замкнут стенами');
    }
    const i = y * width + x;
    if (walls[i] || inside[i]) continue;
    inside[i] = true;
    stack.push({ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 });
  }
  return inside;
}

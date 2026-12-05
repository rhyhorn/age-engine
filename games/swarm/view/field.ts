import { drawText, measureText, type Color, type FrameBuffer, type Point } from 'age';
import { COLUMNS, DANGER_ROWS, ROWS, type Cell } from '../battle/field.ts';
import {
  BULLET,
  CELL_FILL,
  DANGER_EDGE,
  DANGER_FILL,
  ENEMY,
  ENEMY_EYE,
  FEAR_BADGE,
  FEAR_BADGE_EDGE,
  FEAR_BADGE_TEXT,
  FIELD_EDGE,
  FIRE_CURSOR,
  FIRE_FILL,
  INSPECT_CURSOR,
  REACH_CURSOR,
  REACH_FILL,
  SHIP,
} from '../palette.ts';
import { CELL_SIZE, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y, cellX, cellY } from './layout.ts';

const SHIP_INSET = 4;
const ENEMY_INSET = 3;
const FEAR_BADGE_WIDTH = 9;
const FEAR_BADGE_HEIGHT = 10;
export const BULLET_WIDTH = 2;
export const BULLET_HEIGHT = 5;

/** Подсветка разыгрываемой карты: куда пойти или линия выстрела. */
export interface FieldHighlight {
  readonly tone: 'move' | 'fire';
  readonly cells: readonly Cell[];
  /** Клетка в рамке: цель хода или куда попадёт пуля. */
  readonly target: Cell;
}

export interface EnemyView {
  /** Левый верхний угол клетки: между клетками — пока враг идёт. */
  readonly x: number;
  readonly y: number;
  /** Страх, который враг добавит, если переживёт ход; `null` — не в опасной зоне. */
  readonly fear: number | null;
}

/** Что показать на поле. Рисование ничего не меняет. */
export interface FieldViewState {
  readonly ship: Cell;
  readonly enemies: readonly EnemyView[];
  readonly highlight: FieldHighlight | null;
  /** Клетка под курсором осмотра. */
  readonly cursor: Cell | null;
  /** Левый верхний угол летящей пули. */
  readonly bullet: Point | null;
}

const TONES = {
  move: { fill: REACH_FILL, cursor: REACH_CURSOR },
  fire: { fill: FIRE_FILL, cursor: FIRE_CURSOR },
};

export function drawField(screen: FrameBuffer, state: FieldViewState): void {
  screen.strokeRect(FIELD_X - 1, FIELD_Y - 1, FIELD_WIDTH + 2, FIELD_HEIGHT + 2, FIELD_EDGE);
  for (let row = 0; row < ROWS; row++) {
    const isDanger = row >= ROWS - DANGER_ROWS;
    for (let column = 0; column < COLUMNS; column++) {
      screen.fillRect(cellX(column), cellY(row), CELL_SIZE, CELL_SIZE, isDanger ? DANGER_FILL : CELL_FILL);
    }
  }
  const dangerTop = cellY(ROWS - DANGER_ROWS) - 1;
  screen.fillRect(FIELD_X, dangerTop, FIELD_WIDTH, 1, DANGER_EDGE);

  if (state.highlight) drawHighlight(screen, state.highlight);
  // До врагов: значок страха в углу клетки остаётся поверх рамки.
  if (state.cursor) drawFrame(screen, state.cursor, INSPECT_CURSOR);
  for (const enemy of state.enemies) drawEnemy(screen, enemy);

  // Заглушки корабля и врагов, пока нет спрайтов.
  const shipSize = CELL_SIZE - SHIP_INSET * 2;
  screen.fillRect(cellX(state.ship.column) + SHIP_INSET, cellY(state.ship.row) + SHIP_INSET, shipSize, shipSize, SHIP);

  if (state.bullet) screen.fillRect(state.bullet.x, state.bullet.y, BULLET_WIDTH, BULLET_HEIGHT, BULLET);
}

function drawHighlight(screen: FrameBuffer, { tone, cells, target }: FieldHighlight): void {
  const { fill, cursor } = TONES[tone];
  for (const cell of cells) screen.fillRect(cellX(cell.column), cellY(cell.row), CELL_SIZE, CELL_SIZE, fill);
  drawFrame(screen, target, cursor);
}

/** Двойная рамка по краю клетки. */
function drawFrame(screen: FrameBuffer, cell: Cell, color: Color): void {
  const x = cellX(cell.column);
  const y = cellY(cell.row);
  screen.strokeRect(x, y, CELL_SIZE, CELL_SIZE, color);
  screen.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2, color);
}

function drawEnemy(screen: FrameBuffer, enemy: EnemyView): void {
  const x = enemy.x + ENEMY_INSET;
  const y = enemy.y + ENEMY_INSET;
  const size = CELL_SIZE - ENEMY_INSET * 2;
  screen.fillRect(x, y, size, size, ENEMY);
  screen.fillRect(x + 3, y + 4, 2, 2, ENEMY_EYE);
  screen.fillRect(x + size - 5, y + 4, 2, 2, ENEMY_EYE);
  if (enemy.fear !== null) drawFearBadge(screen, enemy.x + CELL_SIZE - FEAR_BADGE_WIDTH, enemy.y, enemy.fear);
}

/** Значок страха в правом верхнем углу клетки: число на тёмно-красной плашке. */
function drawFearBadge(screen: FrameBuffer, x: number, y: number, fear: number): void {
  const text = String(fear);
  screen.fillRect(x, y, FEAR_BADGE_WIDTH, FEAR_BADGE_HEIGHT, FEAR_BADGE);
  screen.strokeRect(x, y, FEAR_BADGE_WIDTH, FEAR_BADGE_HEIGHT, FEAR_BADGE_EDGE);
  drawText(screen, x + Math.ceil((FEAR_BADGE_WIDTH - measureText(text).width) / 2), y + 1, text, FEAR_BADGE_TEXT);
}

import { drawTextCentered, type Color, type FrameBuffer, type Point, type Sprite } from 'age';
import { COLUMNS, DANGER_ROWS, ROWS, type Cell } from '../../field/grid.ts';
import {
  BULLET,
  CELL_FILL,
  ENEMY_BULLET,
  DANGER_EDGE,
  DANGER_FILL,
  FEAR_BADGE,
  FEAR_BADGE_EDGE,
  FEAR_BADGE_TEXT,
  FIELD_EDGE,
  FIRE_CURSOR,
  FIRE_FILL,
  INSPECT_CURSOR,
  REACH_CURSOR,
  REACH_FILL,
  THREAT_CURSOR,
  THREAT_FILL,
} from '../../palette.ts';
import { CELL_SIZE, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y, cellX, cellY } from './layout.ts';

const FEAR_BADGE_WIDTH = 9;
const FEAR_BADGE_HEIGHT = 10;
/** Пуля — черта 2×5 вдоль полёта: вверх — стоймя, вбок — лёжа. */
export const BULLET_THICKNESS = 2;
export const BULLET_LENGTH = 5;

/** Подсветка: куда пойти, линия выстрела — или линии огня стрелков. */
export interface FieldHighlight {
  readonly tone: 'move' | 'fire' | 'threat';
  readonly cells: readonly Cell[];
  /** Клетки в рамке: цель хода или куда попадут пули. */
  readonly targets: readonly Cell[];
}

export interface BulletView {
  /** Левый верхний угол. */
  readonly x: number;
  readonly y: number;
  /** Летит вбок: черта лёжа. */
  readonly horizontal: boolean;
  /** Выстрел стрелка — другого цвета. */
  readonly hostile: boolean;
}

export interface EnemyView {
  /** Левый верхний угол клетки: между клетками — пока враг идёт. */
  readonly x: number;
  readonly y: number;
  /** Текущий кадр анимации врага. */
  readonly frame: Sprite;
  /** Страх, который враг добавит, если переживёт ход; `null` — не в опасной зоне. */
  readonly fear: number | null;
}

export interface DyingView {
  readonly x: number;
  readonly y: number;
  readonly frame: Sprite;
}

/** Что показать на поле. Рисование ничего не меняет. */
export interface FieldViewState {
  /** Левый верхний угол клетки меха — или точка на пути, пока он перелетает. */
  readonly ship: Point;
  /** Текущий кадр меха. */
  readonly shipFrame: Sprite;
  readonly enemies: readonly EnemyView[];
  /** Исчезающие враги: кадр гибели в левом верхнем углу клетки. */
  readonly dying: readonly DyingView[];
  /** Линии огня стрелков (тон `threat`) — под подсветкой карты. */
  readonly threat: FieldHighlight | null;
  readonly highlight: FieldHighlight | null;
  /** Клетка под курсором осмотра. */
  readonly cursor: Cell | null;
  /** Летящие пули. */
  readonly bullets: readonly BulletView[];
}

const TONES = {
  move: { fill: REACH_FILL, cursor: REACH_CURSOR },
  fire: { fill: FIRE_FILL, cursor: FIRE_CURSOR },
  threat: { fill: THREAT_FILL, cursor: THREAT_CURSOR },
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

  if (state.threat) drawHighlight(screen, state.threat);
  if (state.highlight) drawHighlight(screen, state.highlight);
  // До врагов: значок страха в углу клетки остаётся поверх рамки.
  if (state.cursor) drawFrame(screen, state.cursor, INSPECT_CURSOR);
  for (const enemy of state.enemies) drawEnemy(screen, enemy);
  for (const { x, y, frame } of state.dying) {
    const inset = Math.floor((CELL_SIZE - frame.width) / 2);
    screen.drawSprite(frame, x + inset, y + inset);
  }

  const frame = state.shipFrame;
  const shipX = state.ship.x + Math.floor((CELL_SIZE - frame.width) / 2);
  const shipY = state.ship.y + Math.floor((CELL_SIZE - frame.height) / 2);
  screen.drawSprite(frame, shipX, shipY);

  for (const bullet of state.bullets) drawBullet(screen, bullet);
}

function drawHighlight(screen: FrameBuffer, { tone, cells, targets }: FieldHighlight): void {
  const { fill, cursor } = TONES[tone];
  for (const cell of cells) screen.fillRect(cellX(cell.column), cellY(cell.row), CELL_SIZE, CELL_SIZE, fill);
  for (const target of targets) drawFrame(screen, target, cursor);
}

/** Пуля видна только целиком над полем: улетая за край, она не рисуется поверх рамки. */
function drawBullet(screen: FrameBuffer, { x, y, horizontal, hostile }: BulletView): void {
  const width = horizontal ? BULLET_LENGTH : BULLET_THICKNESS;
  const height = horizontal ? BULLET_THICKNESS : BULLET_LENGTH;
  const inside = x >= FIELD_X && y >= FIELD_Y && x + width <= FIELD_X + FIELD_WIDTH && y + height <= FIELD_Y + FIELD_HEIGHT;
  if (inside) screen.fillRect(x, y, width, height, hostile ? ENEMY_BULLET : BULLET);
}

/** Двойная рамка по краю клетки. */
function drawFrame(screen: FrameBuffer, cell: Cell, color: Color): void {
  const x = cellX(cell.column);
  const y = cellY(cell.row);
  screen.strokeRect(x, y, CELL_SIZE, CELL_SIZE, color);
  screen.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2, color);
}

function drawEnemy(screen: FrameBuffer, enemy: EnemyView): void {
  const inset = Math.floor((CELL_SIZE - enemy.frame.width) / 2);
  screen.drawSprite(enemy.frame, enemy.x + inset, enemy.y + inset);
  if (enemy.fear !== null) drawFearBadge(screen, enemy.x + CELL_SIZE - FEAR_BADGE_WIDTH, enemy.y, enemy.fear);
}

/** Значок страха в правом верхнем углу клетки: число на тёмно-красной плашке. */
function drawFearBadge(screen: FrameBuffer, x: number, y: number, fear: number): void {
  const text = String(fear);
  screen.fillRect(x, y, FEAR_BADGE_WIDTH, FEAR_BADGE_HEIGHT, FEAR_BADGE);
  screen.strokeRect(x, y, FEAR_BADGE_WIDTH, FEAR_BADGE_HEIGHT, FEAR_BADGE_EDGE);
  drawTextCentered(screen, y + 1, text, FEAR_BADGE_TEXT, x, FEAR_BADGE_WIDTH);
}

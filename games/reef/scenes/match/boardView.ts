import type { Camera, FrameBuffer, Point, Sprite } from 'age';
import type { Resources } from '../../resources.ts';
import type { Board } from '../../rules/Board.ts';
import { cellR, type Cell } from '../../rules/hex.ts';
import type { Piece } from '../../entities/piece.ts';
import { HEX_HEIGHT, HEX_WIDTH, STACK_LIFT, cellCenter } from '../../ui/layout.ts';

/** Точка мира, куда встаёт центр фишки на высоте `level` (0 — дно). */
export function tileCenter(cell: Cell, level: number): Point {
  const { x, y } = cellCenter(cell);
  return { x, y: y - level * STACK_LIFT };
}

/** Спрайт клетки или фишки с центром шестиугольника в точке мира. */
export function drawHex(screen: FrameBuffer, camera: Camera, sprite: Sprite, center: Point): void {
  const { x, y } = camera.toScreen(center);
  screen.drawSprite(sprite, Math.round(x) - HEX_WIDTH / 2, Math.round(y) - HEX_HEIGHT / 2);
}

export function drawPiece(
  screen: FrameBuffer,
  camera: Camera,
  { tiles }: Resources,
  { side, kind }: Piece,
  center: Point,
): void {
  drawHex(screen, camera, tiles[side][kind], center);
}

/** `hidden` — клетка, верхнюю фишку которой не рисовать: она в полёте. */
export function drawBoard(
  screen: FrameBuffer,
  camera: Camera,
  resources: Resources,
  board: Board,
  hidden: Cell | null,
): void {
  // Сверху вниз: нижний ряд закрывает торцы верхнего.
  const cells = [...board.occupied].sort((a, b) => cellR(a) - cellR(b));
  for (const cell of cells) {
    const stack = board.stack(cell);
    const visible = cell === hidden ? stack.slice(0, -1) : stack;
    visible.forEach((piece, level) => drawPiece(screen, camera, resources, piece, tileCenter(cell, level)));
  }
}

/** Отметка на клетке, по высоте — на верхней фишке. */
export function drawMarker(screen: FrameBuffer, camera: Camera, board: Board, sprite: Sprite, cell: Cell): void {
  drawHex(screen, camera, sprite, tileCenter(cell, Math.max(0, board.height(cell) - 1)));
}

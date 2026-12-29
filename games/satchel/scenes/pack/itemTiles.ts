import type { Color, FrameBuffer, Sprite } from 'age';
import type { ItemCell } from '../../rules/Bag.ts';
import type { SymbolId } from '../../entities/symbols/symbols.ts';
import { REEL_SLOT } from '../../palette.ts';

export const TILE_WIDTH = 24;
export const TILE_HEIGHT = 21;

/**
 * Предмет — слитная фигура из клеток с общим контуром, чтобы соседние предметы не сливались. (x, y) — где на экране
 * клетка (0, 0), от которой отсчитаны `cells`.
 */
export function drawItem(
  screen: FrameBuffer,
  cells: readonly ItemCell[],
  x: number,
  y: number,
  symbols: Readonly<Record<SymbolId, Sprite>>,
  border: Color,
): void {
  const has = (cellX: number, cellY: number): boolean => cells.some((cell) => cell.x === cellX && cell.y === cellY);
  for (const cell of cells) {
    const left = x + cell.x * TILE_WIDTH;
    const top = y + cell.y * TILE_HEIGHT;
    screen.fillRect(left, top, TILE_WIDTH, TILE_HEIGHT, REEL_SLOT);
    if (!has(cell.x, cell.y - 1)) screen.fillRect(left, top, TILE_WIDTH, 1, border);
    if (!has(cell.x, cell.y + 1)) screen.fillRect(left, top + TILE_HEIGHT - 1, TILE_WIDTH, 1, border);
    if (!has(cell.x - 1, cell.y)) screen.fillRect(left, top, 1, TILE_HEIGHT, border);
    if (!has(cell.x + 1, cell.y)) screen.fillRect(left + TILE_WIDTH - 1, top, 1, TILE_HEIGHT, border);
  }
  for (const cell of cells) {
    const left = x + cell.x * TILE_WIDTH;
    const top = y + cell.y * TILE_HEIGHT;
    screen.drawSpriteCentered(symbols[cell.symbol], left + TILE_WIDTH / 2, top + Math.floor(TILE_HEIGHT / 2));
  }
}

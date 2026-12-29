import { easeInQuad, mixColor, Tween, type Color, type FrameBuffer } from 'age';
import type { CellPosition } from '../../rules/SlotMachine.ts';
import { BONUS_GLOW, REEL } from '../../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_Y, REEL_GAP, reelX } from '../../ui/layout.ts';

const GLOW_TICKS = 44;

interface Glow {
  readonly cells: readonly CellPosition[];
  /** Яркость: от 1 до 0, сначала гаснет медленно. */
  readonly strength: Tween;
}

/** Подсветка клеток, когда символ получает прибавку: он сам и соседи, которые её дали. */
export class BonusGlow {
  private glows: Glow[] = [];

  launch(cell: CellPosition, neighbours: readonly CellPosition[]): void {
    this.glows.push({ cells: [cell, ...neighbours], strength: new Tween(1, 0, GLOW_TICKS, easeInQuad) });
  }

  update(): void {
    for (const { strength } of this.glows) strength.update();
    this.glows = this.glows.filter(({ strength }) => !strength.isDone);
  }

  /** Рисуется под символами. Новые вспышки — поверх старых, уже гаснущих. */
  draw(screen: FrameBuffer): void {
    for (const { cells, strength } of this.glows) {
      const color = mixColor(REEL, BONUS_GLOW, strength.value);
      for (const cell of cells) fillCell(screen, cell, color);
    }
  }
}

// Ряды стоят вплотную: без отступа соседние вспышки слились бы. Зазор — как между барабанами.
function fillCell(screen: FrameBuffer, { reel, row }: CellPosition, color: Color): void {
  screen.fillRect(reelX(reel), FIELD_Y + row * CELL_HEIGHT + REEL_GAP / 2, CELL_WIDTH, CELL_HEIGHT - REEL_GAP, color);
}

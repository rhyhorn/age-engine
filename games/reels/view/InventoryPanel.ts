import {
  DPAD,
  drawText,
  drawTextRight,
  GridLayout,
  measureText,
  type FrameBuffer,
  type Input,
  type Sprite,
} from 'age';
import type { SymbolId } from '../machine/symbols.ts';
import { COINS, OUTLINE, REEL } from '../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';
import { drawSelectedSymbol } from './tooltip.ts';

const COLUMNS = 5;
const TITLE_Y = FIELD_Y + 6;
const GRID_Y = FIELD_Y + 20;

interface InventoryEntry {
  readonly symbol: SymbolId;
  readonly count: number;
}

/** Инвентарь поверх поля: каждый вид символа с количеством и подсказка у выбранного. */
export class InventoryPanel {
  private readonly entries: readonly InventoryEntry[];
  private readonly grid: GridLayout;
  private readonly gridX: number;
  private selected = 0;

  constructor(inventory: readonly SymbolId[]) {
    this.entries = groupSymbols(inventory);
    this.grid = new GridLayout({
      count: this.entries.length,
      columns: COLUMNS,
      cellWidth: CELL_WIDTH,
      cellHeight: CELL_HEIGHT,
    });
    this.gridX = FIELD_X + Math.floor((FIELD_WIDTH - COLUMNS * CELL_WIDTH) / 2);
  }

  update(input: Input): void {
    for (const { button, dx, dy } of DPAD) {
      if (!input.isRepeated(button)) continue;
      const column = (this.selected % COLUMNS) + dx;
      const next = this.selected + dx + dy * COLUMNS;
      if (column >= 0 && column < COLUMNS && next >= 0 && next < this.entries.length) this.selected = next;
    }
  }

  draw(screen: FrameBuffer, symbols: Readonly<Record<SymbolId, Sprite>>, tick: number): void {
    screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
    drawText(screen, this.gridX + 4, TITLE_Y, 'INVENTORY', COINS);
    this.entries.forEach(({ symbol, count }, index) => {
      const x = this.gridX + this.grid.x(index);
      const y = GRID_Y + this.grid.y(index);
      screen.drawSpriteCentered(symbols[symbol], x + CELL_WIDTH / 2, y + CELL_HEIGHT / 2);
      drawCount(screen, x + CELL_WIDTH - 3, y + CELL_HEIGHT - 11, count);
    });
    this.drawSelection(screen, tick);
  }

  private drawSelection(screen: FrameBuffer, tick: number): void {
    const entry = this.entries[this.selected];
    if (!entry) return;
    const x = this.gridX + this.grid.x(this.selected);
    const y = GRID_Y + this.grid.y(this.selected);
    drawSelectedSymbol(screen, x, y, entry.symbol, tick);
  }
}

/** Виды символов в том порядке, в котором они впервые встретились в инвентаре. */
function groupSymbols(inventory: readonly SymbolId[]): InventoryEntry[] {
  const counts = new Map<SymbolId, number>();
  for (const symbol of inventory) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  return [...counts].map(([symbol, count]) => ({ symbol, count }));
}

/** Количество в углу клетки, на тёмной подложке: число ложится на рисунок символа. */
function drawCount(screen: FrameBuffer, right: number, y: number, count: number): void {
  const label = `x${count}`;
  const { width, height } = measureText(label);
  screen.fillRect(right - width - 1, y - 1, width + 2, height + 1, OUTLINE);
  drawTextRight(screen, right, y, label, COINS);
}

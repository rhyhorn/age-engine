import {
  Button,
  clamp,
  DPAD,
  drawText,
  drawTextRight,
  GridLayout,
  measureText,
  type FrameBuffer,
  type Input,
  type Point,
} from 'age';
import type { ArtifactId } from '../machine/artifacts.ts';
import type { Run } from '../machine/Run.ts';
import type { SymbolId, SymbolRules } from '../machine/symbols.ts';
import { COINS, GHOST, OUTLINE, REEL, SIGN_TEXT_LOCKED, TOOLTIP_TEXT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';
import { drawArtifactList } from './artifactList.ts';
import { describeSymbol, drawSelectedSymbol, type SymbolDescription } from './tooltip.ts';

const COLUMNS = 5;
/** Рядов видно сразу; остальные прокручиваются вслед за курсором. */
const VISIBLE_ROWS = 3;
const TITLE_Y = FIELD_Y + 6;
const GRID_Y = FIELD_Y + 20;
const SHIFT_NOTE_Y = FIELD_Y + FIELD_HEIGHT - 17;

const TABS = [
  { id: 'symbols', label: 'SYMBOLS' },
  { id: 'artifacts', label: 'ARTIFACTS' },
] as const;
type TabId = (typeof TABS)[number]['id'];
const TAB_GAP = 12;
/** Значок кнопки выше букв и стоит в стороне от подписи раздела. */
const TAB_BUTTON_GAP = 5;
const TAB_BUTTON_RISE = 2;

type InventoryMode = 'view' | 'removal' | 'glossary';
/** Что показывать: у партии это её символы и артефакты, у справочника — все, какие есть в игре. */
type InventoryContent = Pick<Run, 'rules'> & {
  readonly inventory: readonly SymbolId[];
  readonly artifacts: readonly ArtifactId[];
};

interface InventoryEntry {
  readonly symbol: SymbolId;
  readonly count: number;
  readonly description: SymbolDescription;
}

/**
 * Инвентарь поверх поля: каждый вид символа с количеством и подсказка у выбранного. `removal` —
 * выбор символа, от которого игрок избавляется, `glossary` — справочник, без количества. L и R
 * переключают на раздел артефактов (кроме `removal`).
 */
export class InventoryPanel {
  private readonly mode: InventoryMode;
  private readonly entries: readonly InventoryEntry[];
  private readonly artifacts: readonly ArtifactId[];
  private readonly grid: GridLayout;
  private readonly gridX: number;
  private selected = 0;
  private firstRow = 0;
  private tab: TabId = 'symbols';

  constructor({ inventory, artifacts, rules }: InventoryContent, mode: InventoryMode = 'view') {
    this.mode = mode;
    this.entries = groupSymbols(inventory, rules);
    this.artifacts = artifacts;
    this.grid = new GridLayout({
      count: this.entries.length,
      columns: COLUMNS,
      cellWidth: CELL_WIDTH,
      cellHeight: CELL_HEIGHT,
    });
    this.gridX = FIELD_X + Math.floor((FIELD_WIDTH - COLUMNS * CELL_WIDTH) / 2);
  }

  get selectedSymbol(): SymbolId | undefined {
    return this.entries[this.selected]?.symbol;
  }

  /** Центр выбранной клетки на экране. */
  get selectedCenter(): Point {
    return {
      x: this.gridX + this.grid.x(this.selected) + CELL_WIDTH / 2,
      y: this.cellY(this.selected) + CELL_HEIGHT / 2,
    };
  }

  update(input: Input): void {
    if (this.mode !== 'removal') {
      if (input.isPressed(Button.L)) this.tab = 'symbols';
      if (input.isPressed(Button.R)) this.tab = 'artifacts';
    }
    if (this.tab === 'artifacts') return;
    for (const { button, dx, dy } of DPAD) {
      if (!input.isRepeated(button)) continue;
      const column = (this.selected % COLUMNS) + dx;
      const next = this.selected + dx + dy * COLUMNS;
      if (column >= 0 && column < COLUMNS && next >= 0 && next < this.entries.length) this.selected = next;
    }
    const row = Math.floor(this.selected / COLUMNS);
    this.firstRow = clamp(this.firstRow, row - VISIBLE_ROWS + 1, row);
  }

  draw(screen: FrameBuffer, resources: Resources, tick: number): void {
    const { symbols, shiftIcon } = resources;
    screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
    if (this.mode !== 'removal') this.drawTabs(screen, resources);
    else drawText(screen, this.gridX + 4, TITLE_Y, 'REMOVE A SYMBOL', COINS);
    if (this.tab === 'artifacts') {
      drawArtifactList(screen, resources.artifacts, this.artifacts);
      return;
    }
    this.drawScrollMarks(screen);
    this.entries.forEach(({ symbol, count }, index) => {
      const row = Math.floor(index / COLUMNS) - this.firstRow;
      if (row < 0 || row >= VISIBLE_ROWS) return;
      const x = this.gridX + this.grid.x(index);
      const y = this.cellY(index);
      screen.drawSpriteCentered(symbols.still[symbol], x + CELL_WIDTH / 2, y + CELL_HEIGHT / 2);
      if (this.mode !== 'glossary') drawCount(screen, x + CELL_WIDTH - 3, y + CELL_HEIGHT - 11, count);
    });
    if (this.mode === 'view') {
      // Иконка сдвигов на экране без подписи, поэтому объясняется здесь.
      screen.drawSprite(shiftIcon.normal, this.gridX + 4, SHIFT_NOTE_Y);
      drawText(screen, this.gridX + 22, SHIFT_NOTE_Y + 4, 'Turn a reel before counting', TOOLTIP_TEXT);
    }
    this.drawSelection(screen, tick);
  }

  /** Названия разделов между кнопками, которые их переключают; открытый — ярче и подчёркнут. */
  private drawTabs(screen: FrameBuffer, { hints }: Resources): void {
    const buttonY = TITLE_Y - TAB_BUTTON_RISE;
    let x = this.gridX + 4;
    drawText(screen, x, buttonY, hints.previousTab, SIGN_TEXT_LOCKED);
    x += measureText(hints.previousTab).width + TAB_BUTTON_GAP;
    for (const { id, label } of TABS) {
      const isOpen = id === this.tab;
      const { width } = measureText(label);
      drawText(screen, x, TITLE_Y, label, isOpen ? COINS : SIGN_TEXT_LOCKED);
      if (isOpen) screen.fillRect(x, TITLE_Y + 9, width, 1, GHOST);
      x += width + TAB_GAP;
    }
    drawText(screen, x - TAB_GAP + TAB_BUTTON_GAP, buttonY, hints.nextTab, SIGN_TEXT_LOCKED);
  }

  private cellY(index: number): number {
    return GRID_Y + this.grid.y(index) - this.firstRow * CELL_HEIGHT;
  }

  /** Стрелки справа от заголовка: выше или ниже есть ещё ряды. */
  private drawScrollMarks(screen: FrameBuffer): void {
    const rows = Math.ceil(this.entries.length / COLUMNS);
    const x = this.gridX + COLUMNS * CELL_WIDTH - 12;
    if (this.firstRow > 0) drawArrow(screen, x - 12, TITLE_Y + 1, -1);
    if (this.firstRow + VISIBLE_ROWS < rows) drawArrow(screen, x, TITLE_Y + 1, 1);
  }

  private drawSelection(screen: FrameBuffer, tick: number): void {
    const entry = this.entries[this.selected];
    if (!entry) return;
    const x = this.gridX + this.grid.x(this.selected);
    const y = this.cellY(this.selected);
    drawSelectedSymbol(screen, x, y, entry.description, tick);
  }
}

/** Треугольник 7×4 остриём вверх (-1) или вниз (1). */
function drawArrow(screen: FrameBuffer, x: number, y: number, direction: 1 | -1): void {
  for (let line = 0; line < 4; line++) {
    const inset = direction === 1 ? line : 3 - line;
    screen.fillRect(x + inset, y + line, 7 - inset * 2, 1, GHOST);
  }
}

/** Виды символов в том порядке, в котором они впервые встретились в инвентаре. */
function groupSymbols(inventory: readonly SymbolId[], rules: SymbolRules): InventoryEntry[] {
  const counts = new Map<SymbolId, number>();
  for (const symbol of inventory) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  return [...counts].map(([symbol, count]) => ({ symbol, count, description: describeSymbol(symbol, rules) }));
}

/** Количество в углу клетки, на тёмной подложке: число ложится на рисунок символа. */
function drawCount(screen: FrameBuffer, right: number, y: number, count: number): void {
  const label = `x${count}`;
  const { width, height } = measureText(label);
  screen.fillRect(right - width - 1, y - 1, width + 2, height + 1, OUTLINE);
  drawTextRight(screen, right, y, label, COINS);
}

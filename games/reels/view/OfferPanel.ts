import { Button, clamp, drawTextCentered, GridLayout, type FrameBuffer, type Input, type Point, type Sprite } from 'age';
import type { SymbolId } from '../machine/symbols.ts';
import { COINS, REEL, REEL_SLOT } from '../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';
import { drawSelectedSymbol } from './tooltip.ts';

const TITLE_Y = FIELD_Y + 18;
const CHOICES_Y = FIELD_Y + 46;
const CHOICE_GAP = 24;

/** Выбор нового символа поверх поля. Выбранный символ забирает сцена. */
export class OfferPanel {
  private readonly choices: readonly SymbolId[];
  private readonly grid: GridLayout;
  private readonly gridX: number;
  private index = 0;

  constructor(choices: readonly SymbolId[]) {
    this.choices = choices;
    this.grid = new GridLayout({
      count: choices.length,
      cellWidth: CELL_WIDTH,
      cellHeight: CELL_HEIGHT,
      gap: CHOICE_GAP,
    });
    this.gridX = FIELD_X + Math.floor((FIELD_WIDTH - this.grid.width) / 2);
  }

  get selected(): SymbolId {
    return this.choices[this.index]!;
  }

  /** Центр выбранного символа на экране. */
  get selectedCenter(): Point {
    return { x: this.choiceX(this.index) + CELL_WIDTH / 2, y: CHOICES_Y + CELL_HEIGHT / 2 };
  }

  update(input: Input): void {
    const step = Number(input.isRepeated(Button.Right)) - Number(input.isRepeated(Button.Left));
    this.index = clamp(this.index + step, 0, this.choices.length - 1);
  }

  draw(screen: FrameBuffer, symbols: Readonly<Record<SymbolId, Sprite>>, tick: number): void {
    screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
    drawTextCentered(screen, TITLE_Y, 'ADD A SYMBOL', COINS);
    this.choices.forEach((symbol, index) => {
      const x = this.choiceX(index);
      screen.fillRect(x, CHOICES_Y, CELL_WIDTH, CELL_HEIGHT, REEL_SLOT);
      screen.drawSpriteCentered(symbols[symbol], x + CELL_WIDTH / 2, CHOICES_Y + CELL_HEIGHT / 2);
    });
    drawSelectedSymbol(screen, this.choiceX(this.index), CHOICES_Y, this.selected, tick);
  }

  private choiceX(index: number): number {
    return this.gridX + this.grid.x(index);
  }
}

import { Button, clamp, drawTextCentered, GridLayout, type FrameBuffer, type Input, type Point, type TextContent } from 'age';
import type { SymbolId, SymbolRules } from '../machine/symbols.ts';
import { COINS, REEL, REEL_SLOT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';
import { describeSymbol, drawSelectedSymbol, type SymbolDescription } from './tooltip.ts';

const TITLE_Y = FIELD_Y + 12;
/** Под выбором должна помещаться подсказка в четыре строки с тегом, а ниже — «пропустить». */
const CHOICES_Y = FIELD_Y + 35;
const CHOICE_GAP = 24;

/** Выбор нового символа поверх поля. Выбранный символ забирает сцена. */
export class OfferPanel {
  private readonly title: TextContent;
  private readonly choices: readonly SymbolId[];
  private readonly descriptions: readonly SymbolDescription[];
  private readonly grid: GridLayout;
  private readonly gridX: number;
  private index = 0;

  constructor(title: TextContent, choices: readonly SymbolId[], rules: SymbolRules) {
    this.title = title;
    this.choices = choices;
    this.descriptions = choices.map((symbol) => describeSymbol(symbol, rules));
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

  draw(screen: FrameBuffer, { symbols }: Resources, tick: number): void {
    screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
    drawTextCentered(screen, TITLE_Y, this.title, COINS);
    this.choices.forEach((symbol, index) => {
      const x = this.choiceX(index);
      screen.fillRect(x, CHOICES_Y, CELL_WIDTH, CELL_HEIGHT, REEL_SLOT);
      screen.drawSpriteCentered(symbols.still[symbol], x + CELL_WIDTH / 2, CHOICES_Y + CELL_HEIGHT / 2);
    });
    drawSelectedSymbol(screen, this.choiceX(this.index), CHOICES_Y, this.descriptions[this.index]!, tick);
  }

  private choiceX(index: number): number {
    return this.gridX + this.grid.x(index);
  }
}

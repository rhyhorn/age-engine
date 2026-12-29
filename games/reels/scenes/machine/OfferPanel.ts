import {
  Button,
  clamp,
  drawTextCentered,
  easeOutCubic,
  FrameBuffer,
  GridLayout,
  Tween,
  type Input,
  type Point,
  type TextContent,
} from 'age';
import type { SymbolId, SymbolRules } from '../../entities/symbols/definition.ts';
import { SYMBOLS } from '../../entities/symbols/symbols.ts';
import { COINS, REEL, REEL_SLOT, TEXT_RARE } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from '../../ui/layout.ts';
import { describeSymbol, drawSelectedSymbol, type SymbolDescription } from '../../ui/tooltip.ts';

const TITLE_Y = FIELD_Y + 12;
/** Под выбором должна помещаться подсказка в четыре строки с тегом, а ниже — «пропустить». */
const CHOICES_Y = FIELD_Y + 35;
const CHOICE_GAP = 24;
/** При замене окошки прокручиваются, как барабаны, и встают слева направо. */
const ROLL_TICKS = 24;
const ROLL_STAGGER = 8;

/** Прокрутка окошка: лента сверху вниз, от нового символа к прежнему. */
interface Roll {
  readonly tape: readonly SymbolId[];
  /** Какая клетка ленты сейчас в окошке. */
  readonly position: Tween;
}

/** Выбор нового символа поверх поля. Выбранный символ забирает сцена. */
export class OfferPanel {
  private readonly title: TextContent;
  private readonly rules: SymbolRules;
  private choices: readonly SymbolId[];
  private descriptions: readonly SymbolDescription[];
  private readonly grid: GridLayout;
  private readonly gridX: number;
  private index = 0;
  private rolls: readonly Roll[] = [];
  /** Окошко с лентой рисуется отдельно: символы, выехавшие за его край, не видны. */
  private readonly slot = new FrameBuffer(CELL_WIDTH, CELL_HEIGHT);

  constructor(title: TextContent, choices: readonly SymbolId[], rules: SymbolRules) {
    this.title = title;
    this.rules = rules;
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

  /** Окошки ещё крутятся: выбирать рано. */
  get isRolling(): boolean {
    return this.rolls.some(({ position }) => !position.isDone);
  }

  /** Заменить символы: окошки прокручиваются от прежних к новым. */
  replace(choices: readonly SymbolId[]): void {
    const before = this.choices;
    this.rolls = choices.map((symbol, index) => {
      const next = (index + 1) % choices.length;
      const tape = [symbol, before[next]!, choices[next]!, before[index]!];
      return { tape, position: new Tween(tape.length - 1, 0, ROLL_TICKS + index * ROLL_STAGGER, easeOutCubic) };
    });
    this.choices = choices;
    this.descriptions = choices.map((symbol) => describeSymbol(symbol, this.rules));
  }

  update(input: Input): void {
    for (const { position } of this.rolls) position.update();
    if (this.isRolling) return;
    const step = Number(input.isRepeated(Button.Right)) - Number(input.isRepeated(Button.Left));
    this.index = clamp(this.index + step, 0, this.choices.length - 1);
  }

  draw(screen: FrameBuffer, { symbols }: Resources, tick: number): void {
    screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
    drawTextCentered(screen, TITLE_Y, this.title, COINS);
    this.choices.forEach((symbol, index) => {
      const x = this.choiceX(index);
      const roll = this.rolls[index];
      this.slot.clear(REEL_SLOT);
      const top = roll?.position.value ?? 0;
      (roll?.tape ?? [symbol]).forEach((id, row) => {
        if (Math.abs(row - top) >= 1) return;
        this.slot.drawSpriteCentered(symbols.still[id], CELL_WIDTH / 2, (row - top + 0.5) * CELL_HEIGHT);
      });
      screen.blit(this.slot, x, CHOICES_Y);
      const isStopped = roll?.position.isDone ?? true;
      if (isStopped && SYMBOLS[symbol].rarity === 'rare') {
        screen.strokeRect(x, CHOICES_Y, CELL_WIDTH, CELL_HEIGHT, TEXT_RARE);
      }
    });
    if (this.isRolling) return;
    drawSelectedSymbol(screen, this.choiceX(this.index), CHOICES_Y, this.descriptions[this.index]!, tick);
  }

  private choiceX(index: number): number {
    return this.gridX + this.grid.x(index);
  }
}

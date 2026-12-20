import { DPAD, type Random } from 'age';
import type { SavedGame } from './savedGame.ts';
import { SYMBOL_IDS, SYMBOLS, type SymbolId } from './symbols.ts';

export const REEL_COUNT = 5;
export const ROW_COUNT = 4;

const OFFER_SIZE = 3;

const CELL_COUNT = REEL_COUNT * ROW_COUNT;
const NEW_GAME: SavedGame = {
  coins: 0,
  inventory: [
    'gold', 'gold', 'gold', 'gold', 'gold',
    'bee', 'bee', 'bee',
    'flower', 'flower', 'flower',
  ],
  offer: null,
};

/** Клетка барабана: символ или пусто. */
export type Cell = SymbolId | null;

export interface ReelStop {
  /** Полоса барабана, замкнутая в кольцо. */
  readonly strip: readonly Cell[];
  /** Какая клетка полосы остановилась в верхнем ряду. */
  readonly position: number;
}

export interface CellPosition {
  readonly reel: number;
  readonly row: number;
}

export interface Payout extends CellPosition {
  /** Монеты символа вместе с прибавкой. */
  readonly amount: number;
  /** Соседи, за которых дана прибавка. */
  readonly bonusFrom: readonly CellPosition[];
}

/** Клетка полосы на `offset` ниже верхнего ряда остановившегося барабана. */
export function cellAt({ strip, position }: ReelStop, offset: number): Cell {
  return strip[(position + offset) % strip.length]!;
}

/** Правила автомата без графики: инвентарь, полосы барабанов и подсчёт. */
export class SlotMachine {
  readonly inventory: SymbolId[];
  coins: number;
  /** Символы на выбор за последний пуск; null — выбор сделан, можно пускать. */
  offer: readonly SymbolId[] | null;
  reels: readonly ReelStop[];
  private readonly random: Random;

  constructor(random: Random, { coins, inventory, offer }: SavedGame = NEW_GAME) {
    this.random = random;
    this.coins = coins;
    this.inventory = [...inventory];
    this.offer = offer;
    this.reels = this.rollReels();
  }

  /** Что сохранять, чтобы продолжить с этого места. */
  get state(): SavedGame {
    return { coins: this.coins, inventory: this.inventory, offer: this.offer };
  }

  /**
   * Пуск целиком: новые полосы и остановки, монеты за поле, символы на выбор. Всё решается
   * сразу, экран потом только показывает, — поэтому сохранённый пуск нельзя перекрутить,
   * выйдя из игры.
   */
  spin(): Payout[] {
    this.reels = this.rollReels();
    const payouts = this.countPayouts();
    for (const { amount } of payouts) this.coins += amount;
    this.offer = this.random.shuffle([...SYMBOL_IDS]).slice(0, OFFER_SIZE);
    return payouts;
  }

  /** Забрать символ из предложенных. */
  take(symbol: SymbolId): void {
    this.inventory.push(symbol);
    this.offer = null;
  }

  /** Выплаты за символы на поле в порядке подсчёта: по рядам сверху вниз. */
  countPayouts(): Payout[] {
    const payouts: Payout[] = [];
    for (let row = 0; row < ROW_COUNT; row++) {
      this.reels.forEach((stop, reel) => {
        const symbol = cellAt(stop, row);
        if (symbol) payouts.push(this.payoutAt(symbol, reel, row));
      });
    }
    return payouts;
  }

  /** Выплата символа в клетке поля вместе с прибавкой за соседей. */
  private payoutAt(symbol: SymbolId, reel: number, row: number): Payout {
    const { payout, bonus } = SYMBOLS[symbol];
    if (!bonus) return { reel, row, amount: payout, bonusFrom: [] };
    const bonusFrom = DPAD.map(({ dx, dy }) => ({ reel: reel + dx, row: row + dy })).filter(
      (cell) => this.fieldCell(cell) === bonus.neighbour,
    );
    return { reel, row, amount: payout + bonusFrom.length * bonus.amount, bonusFrom };
  }

  /** Клетка поля; за его краями пусто, хотя полоса барабана там продолжается. */
  private fieldCell({ reel, row }: CellPosition): Cell {
    const stop = this.reels[reel];
    return stop && row >= 0 && row < ROW_COUNT ? cellAt(stop, row) : null;
  }

  private rollReels(): ReelStop[] {
    const cells: Cell[] = [...this.inventory];
    // Пустые клетки — только когда символов не хватает на поле.
    while (cells.length < CELL_COUNT) cells.push(null);
    this.random.shuffle(cells);

    return Array.from({ length: REEL_COUNT }, (_, reel) => {
      const strip = cells.filter((_, index) => index % REEL_COUNT === reel);
      return { strip, position: this.random.int(0, strip.length - 1) };
    });
  }
}

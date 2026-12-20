import { SYMBOL_IDS, type SymbolId } from './symbols.ts';

/** Всё, что нужно, чтобы продолжить игру с последней контрольной точки. */
export interface SavedGame {
  readonly coins: number;
  readonly inventory: readonly SymbolId[];
  /** Символы на выбор, если пуск уже посчитан, а выбор ещё не сделан. */
  readonly offer: readonly SymbolId[] | null;
}

/** Проверить прочитанное сохранение; null — если это не похоже на игру. */
export function parseSavedGame(data: unknown): SavedGame | null {
  if (typeof data !== 'object' || data === null) return null;
  const { coins, inventory, offer } = data as Record<string, unknown>;
  if (typeof coins !== 'number' || !Number.isInteger(coins) || coins < 0) return null;
  if (!isSymbolList(inventory)) return null;
  if (offer !== null && !(isSymbolList(offer) && offer.length > 0)) return null;
  return { coins, inventory, offer };
}

function isSymbolList(value: unknown): value is SymbolId[] {
  const known: readonly unknown[] = SYMBOL_IDS;
  return Array.isArray(value) && value.every((item) => known.includes(item));
}

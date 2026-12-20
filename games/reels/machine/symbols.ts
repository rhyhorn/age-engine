export const SYMBOL_IDS = ['gold', 'bee', 'flower'] as const;

export type SymbolId = (typeof SYMBOL_IDS)[number];

/** Прибавка за каждого соседа нужного вида — по горизонтали и вертикали, не по диагонали. */
export interface NeighbourBonus {
  readonly neighbour: SymbolId;
  readonly amount: number;
}

export interface SymbolInfo {
  readonly name: string;
  /** Сколько монет символ приносит при подсчёте. */
  readonly payout: number;
  readonly bonus?: NeighbourBonus;
}

export const SYMBOLS: Readonly<Record<SymbolId, SymbolInfo>> = {
  gold: { name: 'GOLD', payout: 1 },
  bee: { name: 'BEE', payout: 1, bonus: { neighbour: 'flower', amount: 1 } },
  flower: { name: 'FLOWER', payout: 1 },
};

export const SYMBOL_IDS = [
  'obol', 'moth', 'lily', 'digger', 'raven', 'drowned', 'oar', 'whirlpool',
  'candle', 'candle4', 'candle3', 'candle2', 'candle1',
  'moon', 'reaper', 'scales', 'hound',
  'grave', 'ghost', 'mourner', 'urn', 'scribe',
] as const;

export type SymbolId = (typeof SYMBOL_IDS)[number];

/** За что символ получает прибавку. Соседи — по горизонтали и вертикали, по диагонали — только с `diagonal`. */
export type SymbolBonus =
  /** За каждого соседа нужного вида ('any' — любого). */
  | {
      readonly kind: 'perNeighbour';
      readonly neighbour: SymbolId | 'any';
      readonly amount: number;
      /** Считать и соседей по диагонали. */
      readonly diagonal?: boolean;
      /** Сосед, за которого дана прибавка, навсегда уходит из инвентаря, а могилы рядом раскапываются (`buried`). */
      readonly consumes?: boolean;
    }
  /** За каждый символ этих видов на поле, где бы он ни стоял. */
  | {
      readonly kind: 'perOnField';
      readonly symbols: readonly SymbolId[];
      readonly amount: number;
      /** Вместо `amount`, когда получатель сам стоит в верхнем ряду. */
      readonly topRowAmount?: number;
    }
  /** Если рядом нет живых; с `ignoresOwnKind` такие же символы не мешают. */
  | { readonly kind: 'withoutLiving'; readonly amount: number; readonly ignoresOwnKind?: boolean }
  /** Если символ стоит в нижнем ряду; `rows` — в скольких нижних рядах, если не в одном. */
  | { readonly kind: 'bottomRow'; readonly amount: number; readonly rows?: number }
  /** Если символ стоит в верхнем ряду. */
  | { readonly kind: 'topRow'; readonly amount: number }
  /** Как `bottomRow`, но прибавка — сдвиги барабанов, а не монеты. */
  | { readonly kind: 'bottomRowShifts'; readonly amount: number; readonly rows?: number }
  /** За каждый барабан, провёрнутый игроком в этом пуске. */
  | { readonly kind: 'perShiftedReel'; readonly amount: number }
  /** За каждый символ, который навсегда исчезает в этом подсчёте. */
  | { readonly kind: 'perRemoved'; readonly amount: number }
  /** За каждый символ, попавший в инвентарь с прошлого подсчёта. */
  | { readonly kind: 'perArrived'; readonly amount: number };

/** Символ живёт ограниченное число подсчётов: после каждого превращается в `next`, null — исчезает. */
export interface SymbolBurning {
  readonly spinsLeft: number;
  readonly next: SymbolId | null;
  /** Превращается не каждый подсчёт, а раз в столько пусков партии. */
  readonly everySpins?: number;
}

/** Что лежит в могиле: поровну шансов на монеты и на символ, который встанет на её место. */
export interface SymbolBuried {
  readonly coins: number;
  readonly symbol: SymbolId;
}

/**
 * При подсчёте кладёт `symbol` рядом, и он навсегда попадает в инвентарь. Место — сосед вида `replaces`
 * (он уходит из инвентаря), а если такого нет, пустая клетка.
 */
export interface SymbolPlaces {
  readonly symbol: SymbolId;
  readonly replaces: SymbolId;
}

/** Живые соседи (`isLiving`) при подсчёте навсегда превращаются в `into`; своё они получить успевают. */
export interface SymbolConverts {
  readonly into: SymbolId;
  /** Монеты за каждого. */
  readonly amount: number;
  /** Не больше стольких за подсчёт; первые — по часовой стрелке, начиная сверху. */
  readonly limit?: number;
  /** Только тех, кто стоит в воде (`waterRows`). */
  readonly onlyInWater?: boolean;
}

export const RARITIES = ['common', 'rare'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Теги в подсказке: `living` — живой, `water` и `sky` — платит в нижних рядах или в верхнем. */
export type SymbolTag = 'living' | 'water' | 'sky';

/** Правила символа. */
export interface SymbolInfo {
  readonly name: string;
  readonly isLiving?: boolean;
  /** Сколько монет символ приносит при подсчёте. */
  readonly payout: number;
  readonly bonus?: SymbolBonus;
  readonly burning?: SymbolBurning;
  readonly buried?: SymbolBuried;
  /** Получив прибавку, навсегда уходит из инвентаря. */
  readonly leaves?: boolean;
  readonly places?: SymbolPlaces;
  /** Рядом с этим символом перед подсчётом опускается на дно барабана. */
  readonly sinksBeside?: SymbolId;
  readonly converts?: SymbolConverts;
  /** Соседи этого вида навсегда сгорают; `amount` — за каждого, сверх обычной прибавки. */
  readonly burnsNeighbour?: { readonly symbol: SymbolId; readonly amount: number };
}

export type SymbolRules = Readonly<Record<SymbolId, SymbolInfo>>;

/** Движение символа на стоящем поле. */
export interface IdleMotion {
  /** Кадры листа по порядку. */
  readonly frames: readonly string[];
  /** Порядок показа: долгий покой и короткое движение. */
  readonly sequence: readonly string[];
  readonly frameTicks: number;
}

/** Всё, что настраивается у символа; по файлу на символ в `catalog/`. */
export interface SymbolDefinition extends SymbolInfo {
  /** null — на выбор не предлагается: он появляется только на поле. */
  readonly rarity: Rarity | null;
  readonly idle: IdleMotion;
}

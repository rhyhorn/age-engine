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
 * При подсчёте кладёт `symbol` рядом, и он навсегда попадает в инвентарь. Место — пустая клетка, а если её нет,
 * сосед вида `replaces`: он уходит из инвентаря.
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

/** Теги в подсказке: `living` — живой, `water` и `sky` — платит в нижних рядах или в верхнем. */
export type SymbolTag = 'living' | 'water' | 'sky';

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
  /** Соседи этого вида навсегда сгорают; `amount` — за каждого, сверх обычной прибавки. */
  readonly converts?: SymbolConverts;
  readonly burnsNeighbour?: { readonly symbol: SymbolId; readonly amount: number };
}

export type SymbolRules = Readonly<Record<SymbolId, SymbolInfo>>;

/** Правила без артефактов; в партии действуют `Run.rules`. */
export const SYMBOLS: SymbolRules = {
  obol: { name: 'OBOL', payout: 1 },
  moth: { name: 'MOTH', isLiving: true, payout: 1, bonus: { kind: 'perNeighbour', neighbour: 'lily', amount: 2 } },
  lily: { name: 'LILY', payout: 1 },
  digger: {
    name: 'GRAVEDIGGER',
    isLiving: true,
    payout: 1,
    bonus: { kind: 'perNeighbour', neighbour: 'obol', amount: 5, consumes: true },
  },
  raven: { name: 'RAVEN', isLiving: true, payout: 0, bonus: { kind: 'withoutLiving', amount: 7 } },
  drowned: { name: 'DROWNED', payout: 0, bonus: { kind: 'bottomRow', amount: 6 }, sinksBeside: 'whirlpool' },
  oar: { name: 'OAR', payout: 0, bonus: { kind: 'bottomRowShifts', amount: 1 } },
  whirlpool: {
    name: 'WHIRLPOOL',
    payout: 0,
    bonus: { kind: 'perShiftedReel', amount: 2 },
    converts: { into: 'drowned', amount: 0, onlyInWater: true },
  },
  // Свеча каждой длины — свой вид: так остаток виден на поле и сохраняется вместе с инвентарём.
  candle: candle(5, 'candle4'),
  candle4: candle(4, 'candle3'),
  candle3: candle(3, 'candle2'),
  candle2: candle(2, 'candle1'),
  candle1: candle(1, null),
  moon: { name: 'MOON', payout: 0, bonus: { kind: 'perOnField', symbols: ['lily'], amount: 1, topRowAmount: 2 } },
  reaper: {
    name: 'REAPER',
    payout: 0,
    bonus: { kind: 'perOnField', symbols: ['drowned', 'ghost'], amount: 1 },
    converts: { into: 'ghost', amount: 15, limit: 1 },
  },
  scales: { name: 'SCALES', payout: 0, bonus: { kind: 'perOnField', symbols: ['obol'], amount: 3 } },
  hound: { name: 'HOUND', payout: 0, bonus: { kind: 'perNeighbour', neighbour: 'any', amount: 2 } },
  grave: { name: 'GRAVE', payout: 1, buried: { coins: 10, symbol: 'ghost' } },
  ghost: { name: 'GHOST', payout: 0, bonus: { kind: 'topRow', amount: 20 }, leaves: true },
  mourner: { name: 'MOURNER', isLiving: true, payout: 3, places: { symbol: 'obol', replaces: 'lily' } },
  urn: { name: 'URN', payout: 0, bonus: { kind: 'perRemoved', amount: 4 } },
  scribe: { name: 'SCRIBE', isLiving: true, payout: 0, bonus: { kind: 'perArrived', amount: 3 } },
};

/** Что можно получить на выбор после пуска: начатых свечей и призраков там не бывает. */
export const OFFERED_SYMBOLS: readonly SymbolId[] = [
  'obol', 'moth', 'lily', 'digger', 'grave', 'mourner', 'raven', 'drowned', 'oar', 'whirlpool', 'candle',
];

/** Редкие: только в награду за точку карты. */
export const RARE_SYMBOLS: readonly SymbolId[] = ['moon', 'reaper', 'scales', 'hound', 'urn', 'scribe'];

/** Сколько нижних рядов под водой: те, где платит утопленник (с приливом их больше). */
export function waterRows({ drowned }: SymbolRules): number {
  return drowned.bonus?.kind === 'bottomRow' ? (drowned.bonus.rows ?? 1) : 0;
}

/** Вода и небо следуют из прибавки, поэтому новый символ с такой прибавкой получит тег сам. */
export function symbolTags({ isLiving, bonus }: SymbolInfo): SymbolTag[] {
  const tags: SymbolTag[] = [];
  if (isLiving) tags.push('living');
  if (bonus?.kind === 'bottomRow' || bonus?.kind === 'bottomRowShifts') tags.push('water');
  const isBetterInSky = bonus?.kind === 'perOnField' && bonus.topRowAmount !== undefined;
  if (bonus?.kind === 'topRow' || isBetterInSky) tags.push('sky');
  return tags;
}

function candle(spinsLeft: number, next: SymbolId | null): SymbolInfo {
  return {
    name: 'CANDLE',
    payout: 0,
    bonus: { kind: 'perNeighbour', neighbour: 'any', amount: 2 },
    burning: { spinsLeft, next },
    burnsNeighbour: { symbol: 'moth', amount: 4 },
  };
}

/** Артефакт действует всю партию и меняет правило, а не занимает клетку на поле. */
export const ARTIFACT_IDS = ['tide', 'fullMoon', 'scarecrow', 'longWick', 'kindSpade', 'charonHand'] as const;

export type ArtifactId = (typeof ARTIFACT_IDS)[number];

export interface ArtifactInfo {
  readonly name: string;
  /** Правило словами, с разметкой `ui/markup.ts`. */
  readonly effect: string;
}

/**
 * Название и правило: каждое — в одну строку, до 32 знаков, чтобы все артефакты помещались без прокрутки.
 * Что артефакт меняет на деле — `rules/symbolRules.ts`.
 */
export const ARTIFACTS: Readonly<Record<ArtifactId, ArtifactInfo>> = {
  tide: { name: 'TIDE', effect: '{symbol:DROWNED} and {symbol:OAR}: {gain:2 bottom rows}' },
  fullMoon: { name: 'FULL MOON', effect: '{symbol:MOTH} counts {symbol:LILY} {gain:diagonally}' },
  scarecrow: { name: 'SCARECROW', effect: '{symbol:RAVENS} {gain:no longer fear} each other' },
  longWick: { name: 'LONG WICK', effect: '{symbol:CANDLE} burns every {spins:2nd spin}' },
  kindSpade: { name: 'KIND SPADE', effect: '{symbol:GRAVEDIGGER}: {gain:double} per {symbol:OBOL}' },
  charonHand: { name: "CHARON'S HAND", effect: 'Each spin, first turn is {gain:free}' },
};

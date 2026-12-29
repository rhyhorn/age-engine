export type Side = 0 | 1;
export const LIGHT: Side = 0;
export const DARK: Side = 1;

export function otherSide(side: Side): Side {
  return side === LIGHT ? DARK : LIGHT;
}

export type Kind = 'pearl' | 'crab' | 'dart' | 'urchin' | 'eel';

/** Порядок видов в запасе и в листе спрайтов. */
export const KINDS: readonly Kind[] = ['pearl', 'crab', 'dart', 'urchin', 'eel'];

/** Сколько фишек каждого вида у игрока. */
export const PIECE_COUNT: Readonly<Record<Kind, number>> = {
  pearl: 1,
  crab: 2,
  dart: 3,
  urchin: 2,
  eel: 3,
};

export interface Piece {
  readonly side: Side;
  readonly kind: Kind;
}

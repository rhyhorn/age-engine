import { spriteSheet, type Assets, type Sprite } from 'age';
import type { CardKind } from './cards/card.ts';

/** Порядок картинок в cards.png — как ключи `ART` в art/generate.mjs. */
const CARD_ART_ORDER = ['move', 'fire'] as const satisfies readonly CardKind[];
const CARD_ART_SIZE = 16;
const BOLT_WIDTH = 4;
const BOLT_HEIGHT = 6;

/** Картинка в двух видах: обычная и тусклая — когда карту не разыграть. */
export interface Toned {
  readonly normal: Sprite;
  readonly dim: Sprite;
}

export interface Resources {
  /** Картинка карты вместо названия. */
  readonly cardArt: Record<CardKind, Toned>;
  /** Молния стоимости: на карте по одной за очко действия. */
  readonly bolt: Toned;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [cards, bolt] = await Promise.all([
    // Обычные картинки в порядке CARD_ART_ORDER, за ними тусклые в том же порядке.
    assets.loadImage('sprites/cards.png'),
    // Молния / тусклая молния.
    assets.loadImage('sprites/bolt.png'),
  ]);
  const frames = spriteSheet(cards, CARD_ART_SIZE, CARD_ART_SIZE);
  const count = CARD_ART_ORDER.length;
  const cardArt = Object.fromEntries(
    CARD_ART_ORDER.map((kind, i) => [kind, { normal: frames[i]!, dim: frames[count + i]! }]),
  ) as Record<CardKind, Toned>;
  const [boltNormal, boltDim] = spriteSheet(bolt, BOLT_WIDTH, BOLT_HEIGHT);
  return { cardArt, bolt: { normal: boltNormal!, dim: boltDim! } };
}

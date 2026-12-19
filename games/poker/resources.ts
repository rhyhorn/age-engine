import {
  FrameBuffer, Sprite, buttonIcons, drawText, measureText, richText, spriteSheet,
  type Assets, type Bitmap, type RichText,
} from 'age';
import { SUITS, cardIndex, isRed, newDeck, rankLabel, type Card, type Suit } from './cards/card.ts';
import { DIM, ROOM, SUIT_BLACK, SUIT_RED } from './palette.ts';

/** Один размер карт: лица всех 52 карт (по `cardIndex`) и рубашка. */
export interface CardSprites {
  readonly faces: readonly Sprite[];
  readonly back: Sprite;
  readonly width: number;
  readonly height: number;
}

/** Подсказки с иконками кнопок — разобраны один раз при загрузке. */
export interface Hints {
  readonly select: RichText;
  readonly backToTitle: RichText;
  readonly actions: RichText;
}

export interface Resources {
  readonly table: Bitmap;
  /** Карты на столе и в руке игрока. */
  readonly large: CardSprites;
  /** Карты ботов. */
  readonly small: CardSprites;
  readonly dealerButton: Sprite;
  readonly chip: Sprite;
  readonly hints: Hints;
}

export function cardSprite(sprites: CardSprites, card: Card): Sprite {
  return sprites.faces[cardIndex(card)]!;
}

type SuitSprites = Record<Suit, Sprite>;

function suitSprites(image: Bitmap, size: number): SuitSprites {
  const frames = spriteSheet(image, size, size);
  return Object.fromEntries(SUITS.map((suit, i) => [suit, frames[i]!])) as SuitSprites;
}

/** Как разложить ранг и масти на лице карты одного размера. */
interface FaceLayout {
  /** Ранг: по центру карты или в левом верхнем углу. */
  readonly rankCentered: boolean;
  readonly rankY: number;
  readonly cornerSuit: { readonly x: number; readonly y: number } | null;
  readonly bigSuitY: number | null;
  readonly smallSuitY: number | null;
}

const LARGE_LAYOUT: FaceLayout = { rankCentered: false, rankY: 3, cornerSuit: { x: 3, y: 12 }, bigSuitY: 16, smallSuitY: null };
const SMALL_LAYOUT: FaceLayout = { rankCentered: true, rankY: 3, cornerSuit: null, bigSuitY: null, smallSuitY: 13 };
const RANK_X = 3;

/**
 * Лица 52 карт собираются один раз при загрузке: пустая карта, ранг шрифтом
 * движка и масть. Все лица лежат в одном буфере, спрайты — его части.
 */
function composeFaces(sheet: Bitmap, width: number, height: number, suits: SuitSprites, smallSuits: SuitSprites, layout: FaceLayout): CardSprites {
  const [blank, back] = spriteSheet(sheet, width, height);
  const deck = newDeck();
  const buffer = new FrameBuffer(width * deck.length, height);
  const faces: Sprite[] = [];
  for (const card of deck) {
    const left = cardIndex(card) * width;
    buffer.drawSprite(blank!, left, 0);
    const label = rankLabel(card.rank);
    const color = isRed(card.suit) ? SUIT_RED : SUIT_BLACK;
    const rankX = layout.rankCentered ? Math.floor((width - measureText(label).width) / 2) : RANK_X;
    drawText(buffer, left + rankX, layout.rankY, label, color);
    if (layout.cornerSuit) buffer.drawSprite(smallSuits[card.suit], left + layout.cornerSuit.x, layout.cornerSuit.y);
    const big = suits[card.suit];
    if (layout.bigSuitY !== null) buffer.drawSprite(big, left + Math.floor((width - big.width) / 2) + 2, layout.bigSuitY);
    const small = smallSuits[card.suit];
    if (layout.smallSuitY !== null) buffer.drawSprite(small, left + Math.floor((width - small.width) / 2), layout.smallSuitY);
    faces[cardIndex(card)] = new Sprite(buffer, { x: left, y: 0, width, height });
  }
  return { faces, back: back!, width, height };
}

const LARGE_WIDTH = 26;
const LARGE_HEIGHT = 36;
const SMALL_WIDTH = 15;
const SMALL_HEIGHT = 21;

export async function loadResources(assets: Assets): Promise<Resources> {
  const [table, cardLarge, cardSmall, suitsImage, suitsSmallImage, icons] = await Promise.all([
    assets.loadImage('backgrounds/table.png'),
    // Листы карт: пустое лицо / рубашка.
    assets.loadImage('sprites/cardLarge.png'),
    assets.loadImage('sprites/cardSmall.png'),
    // Масти в порядке SUITS: трефы, бубны, червы, пики.
    assets.loadImage('sprites/suits.png'),
    assets.loadImage('sprites/suitsSmall.png'),
    // Кнопка дилера / фишка.
    assets.loadImage('sprites/icons.png'),
  ]);
  const suits = suitSprites(suitsImage, 9);
  const smallSuits = suitSprites(suitsSmallImage, 5);
  const [dealerButton, chip] = spriteSheet(icons, 9, 9);
  const rich = richText({ icons: buttonIcons({ fill: DIM, letter: ROOM }) });
  return {
    table,
    large: composeFaces(cardLarge, LARGE_WIDTH, LARGE_HEIGHT, suits, smallSuits, LARGE_LAYOUT),
    small: composeFaces(cardSmall, SMALL_WIDTH, SMALL_HEIGHT, suits, smallSuits, SMALL_LAYOUT),
    dealerButton: dealerButton!,
    chip: chip!,
    hints: {
      select: rich('{@a} SELECT'),
      backToTitle: rich('{@a} BACK TO TITLE'),
      actions: rich('{@a} GO   {@vertical} AMOUNT   {@l} MIN   {@r} POT'),
    },
  };
}

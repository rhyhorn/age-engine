import { SmallFont, Sprite, buttonIcons, namedSprites, richText, spriteSheet, type Assets, type Bitmap, type RichText } from 'age';
import type { PortraitName } from './entities/card.ts';
import { DIE_SIDES, type Die, type DieColor } from './entities/dice.ts';
import { HINT_ICON, INK } from './palette.ts';

/** Подсказки с иконками кнопок — разобраны один раз при загрузке. */
export interface Hints {
  readonly roll: RichText;
  readonly endTurn: RichText;
  readonly ability: RichText;
  readonly playAgain: RichText;
}

/** Кубики одного размера; во всех списках первый — единица. */
export interface DiceSprites {
  readonly faces: Readonly<Record<DieColor, readonly Sprite[]>>;
  /** Тусклые точки граней для пустых слотов. */
  readonly ghosts: readonly Sprite[];
}

/** Спрайт кубика; `face` — грань, если показать надо не выпавшую. */
export function dieSprite({ faces }: DiceSprites, { value, color }: Die, face = value): Sprite {
  return faces[color][face - 1]!;
}

export interface Resources {
  readonly background: Bitmap;
  readonly cardFace: Sprite;
  readonly cardBack: Sprite;
  readonly portraits: Readonly<Record<PortraitName, Sprite>>;
  readonly dice: DiceSprites;
  /** Кубики в слотах на картах. */
  readonly smallDice: DiceSprites;
  readonly coin: Sprite;
  readonly healthIcon: Sprite;
  readonly attackIcon: Sprite;
  readonly diceIcon: Sprite;
  /** Стрелки в слотах «не меньше» и «не больше». */
  readonly slotArrows: Readonly<Record<'atLeast' | 'atMost', Sprite>>;
  readonly hints: Hints;
  /** Имена на картах. */
  readonly smallFont: SmallFont<'ink'>;
}

function diceSprites(image: Bitmap, size: number): DiceSprites {
  const frames = spriteSheet(image, size, size);
  const row = (index: number): Sprite[] => frames.slice(index * DIE_SIDES, (index + 1) * DIE_SIDES);
  return { faces: { white: row(0), red: row(2), orange: row(3) }, ghosts: row(1) };
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [background, cards, portraits, dice, smallDice, heart, sword, diceIcon, slotArrows, coin] = await Promise.all([
    assets.loadImage('backgrounds/marsh.png'),
    // Лицо / рубашка.
    assets.loadImage('sprites/cards.png'),
    assets.loadImage('sprites/portraits.png'),
    // Грани от 1 до 6; ниже — их тусклые точки, под ними — красные и оранжевые кубики.
    assets.loadImage('sprites/dice.png'),
    assets.loadImage('sprites/smallDice.png'),
    assets.loadImage('sprites/heart.png'),
    assets.loadImage('sprites/sword.png'),
    assets.loadImage('sprites/diceIcon.png'),
    // Вверх / вниз.
    assets.loadImage('sprites/slotArrows.png'),
    assets.loadImage('sprites/coin.png'),
  ]);
  const [cardFace, cardBack] = spriteSheet(cards, 50, 74);
  const [arrowUp, arrowDown] = spriteSheet(slotArrows, 5, 7);
  const rich = richText({ icons: buttonIcons(HINT_ICON) });
  return {
    background,
    cardFace: cardFace!,
    cardBack: cardBack!,
    portraits: namedSprites(spriteSheet(portraits, 44, 40), ['toad', 'boatman', 'owl', 'crab', 'heron', 'snail']),
    dice: diceSprites(dice, 16),
    smallDice: diceSprites(smallDice, 14),
    coin: new Sprite(coin),
    healthIcon: new Sprite(heart),
    attackIcon: new Sprite(sword),
    diceIcon: new Sprite(diceIcon),
    slotArrows: { atLeast: arrowUp!, atMost: arrowDown! },
    smallFont: new SmallFont({ ink: INK }),
    hints: {
      roll: rich('{@x} ROLL'),
      endTurn: rich('{@x} HOLD: END TURN'),
      ability: rich('{@a} MORE DICE'),
      playAgain: rich('{@a} PLAY AGAIN'),
    },
  };
}

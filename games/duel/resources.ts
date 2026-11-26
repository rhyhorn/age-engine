import { Sprite, spriteSheet, type Assets, type Bitmap } from 'age';
import type { Facing } from './battle/fighter.ts';
import { CARD_ICONS, type CardIcon } from './cards/types.ts';

const FIGHTER_SIZE = 36;

/** Кадры бойца по направлению взгляда. Отражения в движке нет, поэтому обе стороны нарисованы в листе. */
export interface FighterSprites {
  readonly idle: Record<Facing, Sprite>;
  readonly jump: Record<Facing, Sprite>;
}

export interface Resources {
  readonly background: Bitmap;
  readonly tile: Sprite;
  readonly hero: FighterSprites;
  readonly enemy: FighterSprites;
  readonly card: Sprite;
  readonly cardIcons: Record<CardIcon, Sprite>;
  readonly hearts: { readonly full: Sprite; readonly empty: Sprite };
}

const HEART_WIDTH = 7;
const HEART_HEIGHT = 6;

const CARD_ICON_SIZE = 16;

/** Точка опоры бойца в кадре, когда он смотрит вправо: центр ступней. Для взгляда влево — зеркально. */
export const FIGHTER_ANCHOR_X = 12;
export const FIGHTER_ANCHOR_Y = 35;
export const FIGHTER_WIDTH = FIGHTER_SIZE;

// Лист героя: стоит → / прыжок → / стоит ← / прыжок ←. Лист врага: стоит → / стоит ←.
function sliceHero(image: Bitmap): FighterSprites {
  const [idleRight, jumpRight, idleLeft, jumpLeft] = spriteSheet(image, FIGHTER_SIZE, FIGHTER_SIZE);
  return {
    idle: { 1: idleRight!, [-1]: idleLeft! },
    jump: { 1: jumpRight!, [-1]: jumpLeft! },
  };
}

function sliceEnemy(image: Bitmap): FighterSprites {
  const [right, left] = spriteSheet(image, FIGHTER_SIZE, FIGHTER_SIZE);
  return {
    idle: { 1: right!, [-1]: left! },
    jump: { 1: right!, [-1]: left! },
  };
}

function sliceCardIcons(image: Bitmap): Record<CardIcon, Sprite> {
  const frames = spriteSheet(image, CARD_ICON_SIZE, CARD_ICON_SIZE);
  return Object.fromEntries(CARD_ICONS.map((icon, i) => [icon, frames[i]!])) as Record<CardIcon, Sprite>;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [background, tile, hero, enemy, card, cardIcons, hearts] = await Promise.all([
    assets.loadImage('backgrounds/dusk.png'),
    assets.loadImage('sprites/tile.png'),
    assets.loadImage('sprites/hero.png'),
    assets.loadImage('sprites/enemy.png'),
    assets.loadImage('sprites/card.png'),
    assets.loadImage('sprites/card_icons.png'),
    assets.loadImage('sprites/hearts.png'),
  ]);
  const [fullHeart, emptyHeart] = spriteSheet(hearts, HEART_WIDTH, HEART_HEIGHT);
  return {
    background,
    tile: new Sprite(tile),
    hero: sliceHero(hero),
    enemy: sliceEnemy(enemy),
    card: new Sprite(card),
    cardIcons: sliceCardIcons(cardIcons),
    hearts: { full: fullHeart!, empty: emptyHeart! },
  };
}

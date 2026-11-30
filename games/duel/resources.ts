import { Sprite, spriteSheet, type Assets, type Bitmap } from 'age';
import type { Facing } from './battle/fighter.ts';
import { CARD_ICONS, type CardIcon } from './cards/types.ts';

const FIGHTER_SIZE = 36;

/** Кадры бойца по направлению взгляда. Отражения в движке нет, поэтому обе стороны нарисованы в листе. */
export interface FighterSprites {
  readonly idle: Record<Facing, Sprite>;
  readonly jump: Record<Facing, Sprite>;
  /** Замах: меч поднят, удар будет в следующий ход. null — поза не нарисована, боец стоит. */
  readonly windup: Record<Facing, Sprite> | null;
  /** Выпад: меч вытянут вперёд, пока идёт удар. null — поза не нарисована, боец стоит. */
  readonly strike: Record<Facing, Sprite> | null;
}

export interface Resources {
  readonly background: Bitmap;
  readonly tile: Sprite;
  readonly hero: FighterSprites;
  readonly enemy: FighterSprites;
  readonly card: Sprite;
  readonly cardIcons: Record<CardIcon, Sprite>;
  /** Иконки трека волн: череп волны, череп пройденной волны, дверь — выход из комнаты. */
  readonly waveIcons: { readonly skull: Sprite; readonly clearedSkull: Sprite; readonly exit: Sprite };
  readonly hearts: {
    readonly full: Sprite;
    readonly empty: Sprite;
    /** Вытекающее сердечко: [n] — полное без n верхних строк; [0] — целое. */
    readonly draining: readonly Sprite[];
  };
}

const HEART_WIDTH = 7;
const HEART_HEIGHT = 6;

const CARD_ICON_SIZE = 16;

const WAVE_ICON_WIDTH = 11;
const WAVE_ICON_HEIGHT = 10;

/** Точка опоры бойца в кадре, когда он смотрит вправо: центр ступней. Для взгляда влево — зеркально. */
export const FIGHTER_ANCHOR_X = 12;
export const FIGHTER_ANCHOR_Y = 35;
export const FIGHTER_WIDTH = FIGHTER_SIZE;

// Лист героя: стоит → / прыжок → / стоит ← / прыжок ←.
// Лист врага: стоит → / стоит ← / замах → / замах ← / выпад → / выпад ←.
function sliceHero(image: Bitmap): FighterSprites {
  const [idleRight, jumpRight, idleLeft, jumpLeft] = spriteSheet(image, FIGHTER_SIZE, FIGHTER_SIZE);
  return {
    idle: { 1: idleRight!, [-1]: idleLeft! },
    jump: { 1: jumpRight!, [-1]: jumpLeft! },
    windup: null,
    strike: null,
  };
}

function sliceEnemy(image: Bitmap): FighterSprites {
  const [right, left, windupRight, windupLeft, strikeRight, strikeLeft] = spriteSheet(image, FIGHTER_SIZE, FIGHTER_SIZE);
  return {
    idle: { 1: right!, [-1]: left! },
    jump: { 1: right!, [-1]: left! },
    windup: { 1: windupRight!, [-1]: windupLeft! },
    strike: { 1: strikeRight!, [-1]: strikeLeft! },
  };
}

function sliceCardIcons(image: Bitmap): Record<CardIcon, Sprite> {
  const frames = spriteSheet(image, CARD_ICON_SIZE, CARD_ICON_SIZE);
  return Object.fromEntries(CARD_ICONS.map((icon, i) => [icon, frames[i]!])) as Record<CardIcon, Sprite>;
}

// Кадры нарезаются заранее: drawSprite запоминает разбор прозрачности для
// каждого спрайта, а новый спрайт на каждом кадре разбирался бы заново.
function drainingFrames(full: Sprite): Sprite[] {
  const frames: Sprite[] = [];
  for (let drained = 0; drained < full.height; drained++) {
    frames.push(full.crop(0, drained, full.width, full.height - drained));
  }
  return frames;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [background, tile, hero, enemy, card, cardIcons, hearts, waveIcons] = await Promise.all([
    assets.loadImage('backgrounds/dusk.png'),
    assets.loadImage('sprites/tile.png'),
    assets.loadImage('sprites/hero.png'),
    assets.loadImage('sprites/enemy.png'),
    assets.loadImage('sprites/card.png'),
    assets.loadImage('sprites/card_icons.png'),
    assets.loadImage('sprites/hearts.png'),
    assets.loadImage('sprites/wave_icons.png'),
  ]);
  const [fullHeart, emptyHeart] = spriteSheet(hearts, HEART_WIDTH, HEART_HEIGHT);
  // Лист иконок волн: череп / пройденный череп / дверь.
  const [skull, clearedSkull, exit] = spriteSheet(waveIcons, WAVE_ICON_WIDTH, WAVE_ICON_HEIGHT);
  return {
    background,
    tile: new Sprite(tile),
    hero: sliceHero(hero),
    enemy: sliceEnemy(enemy),
    card: new Sprite(card),
    cardIcons: sliceCardIcons(cardIcons),
    waveIcons: { skull: skull!, clearedSkull: clearedSkull!, exit: exit! },
    hearts: { full: fullHeart!, empty: emptyHeart!, draining: drainingFrames(fullHeart!) },
  };
}

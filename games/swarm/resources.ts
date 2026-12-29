import {
  buttonIcons, frameSequence, namedSprites, richText, spriteSheet,
  type Assets, type Bitmap, type ButtonIcons, type RichText, type Sprite, type SpriteAnimation,
} from 'age';
import { ENEMY_KINDS, type EnemyKind } from './entities/enemyTypes.ts';
import type { CardKind } from './entities/card.ts';
import type { BattleResult } from './scenes/battle/result.ts';
import { BUTTON_ICON, BUTTON_ICON_HELD, BUTTON_LETTER, BUTTON_LETTER_HELD } from './palette.ts';

/** Порядок картинок в cards.png — как ключи `ART` в art/generate.mjs. */
const CARD_ART_ORDER = ['move', 'fire', 'split', 'slant', 'damage'] as const satisfies readonly CardKind[];
const CARD_ART_SIZE = 16;
const BOLT_WIDTH = 4;
const BOLT_HEIGHT = 6;
/** Значки кнопок с удержанием: пересброс и конец хода. */
const HOLD_ICON_SIZE = 15;
/** Мех и враги — кадры 16×16. */
const MECH_SIZE = 16;

/** Кадры mech.png по порядку — как `MECH_IDLE` в art/generate.mjs. */
const MECH_IDLE_FRAMES = ['rest', 'breathe', 'vent'] as const;
type MechFrame = (typeof MECH_IDLE_FRAMES)[number];
/** Покой меха: больше стоит, изредка оседает на «выдохе», раз за круг притухает огонь в соплах. */
const MECH_IDLE_SEQUENCE: readonly MechFrame[] = [
  'rest', 'rest', 'rest', 'breathe', 'breathe', 'rest', 'rest', 'rest', 'rest',
  'breathe', 'breathe', 'rest', 'rest', 'vent', 'rest',
];
const MECH_FRAME_TICKS = 8;

/** Кадры покоя врага `<вид>.png` по порядку — как `BUG_IDLE` в art/generate.mjs; у всех видов одинаковые. */
const BUG_IDLE_FRAMES = ['rest', 'legs', 'antennae', 'blink'] as const;
type BugFrame = (typeof BUG_IDLE_FRAMES)[number];
/** Покой врага: суетливее меха — чаще перебирает лапами и шевелит усиками. */
const BUG_IDLE_SEQUENCE: readonly BugFrame[] = [
  'rest', 'rest', 'legs', 'rest', 'rest', 'antennae', 'rest', 'legs', 'rest', 'blink', 'rest', 'rest',
];
const BUG_FRAME_TICKS = 8;
/** Кадры гибели `<вид>Death.png` по порядку — как `BUG_DEATH` в art/generate.mjs: вспышка, трещина, осколки, искры. */
const BUG_DEATH_FRAME_COUNT = 4;
/** Гибель длится 4 × 5 тиков, треть секунды: быстрее хода врагов. */
const BUG_DEATH_FRAME_TICKS = 5;

/** Картинка в двух видах: обычная и тусклая — когда карту не разыграть. */
export interface Toned {
  readonly normal: Sprite;
  readonly dim: Sprite;
}

/** Значок действия: обычный и пока его кнопку держат. */
export interface HoldIcon {
  readonly normal: Sprite;
  readonly held: Sprite;
}

/** Враг одного вида: покой и гибель. */
export interface EnemyArt {
  /** В покое, 16×16. */
  readonly idle: SpriteAnimation;
  /** Исчезает — убит или ушёл, добавив страх. Один раз, без повтора. */
  readonly death: SpriteAnimation;
}

export interface Resources {
  /** Картинка карты вместо названия: обычные и тусклые — когда карту не разыграть. */
  readonly cardArt: { readonly normal: Record<CardKind, Sprite>; readonly dim: Record<CardKind, Sprite> };
  /** Молния стоимости: на карте по одной за очко действия. */
  readonly bolt: Toned;
  /** Мех игрока в покое, 16×16, вид со спины. */
  readonly mechIdle: SpriteAnimation;
  /** Мех на миг вспыхивает белым, когда в него попал стрелок. */
  readonly mechHit: Sprite;
  readonly enemies: Record<EnemyKind, EnemyArt>;
  /** Иконки кнопок консоли: обычные и пока кнопку держат. */
  readonly buttonIcons: { readonly normal: ButtonIcons; readonly held: ButtonIcons };
  /** Подсказки на панели итога боя. */
  readonly resultHints: Record<BattleResult, RichText>;
  /** Стрелки по кругу на кнопке пересброса, внутри — число пересбросов: обычные и пока кнопку держат. */
  readonly redrawIcon: HoldIcon;
  /** Песочные часы на кнопке конца хода: обычные и пока кнопку держат. */
  readonly endTurnIcon: HoldIcon;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [cards, bolt, mech, mechHit, redraw, endTurn] = await Promise.all([
    // Обычные картинки в порядке CARD_ART_ORDER, за ними тусклые в том же порядке.
    assets.loadImage('sprites/cards.png'),
    // Молния / тусклая молния.
    assets.loadImage('sprites/bolt.png'),
    assets.loadImage('sprites/mech.png'),
    assets.loadImage('sprites/mechHit.png'),
    // Значок пересброса / он же, пока кнопку держат.
    assets.loadImage('sprites/redraw.png'),
    // Песочные часы конца хода / они же, пока кнопку держат.
    assets.loadImage('sprites/endTurn.png'),
  ]);
  const [redrawNormal, redrawHeld] = spriteSheet(redraw, HOLD_ICON_SIZE, HOLD_ICON_SIZE);
  const [endTurnNormal, endTurnHeld] = spriteSheet(endTurn, HOLD_ICON_SIZE, HOLD_ICON_SIZE);
  const cardFrames = spriteSheet(cards, CARD_ART_SIZE, CARD_ART_SIZE);
  const [boltNormal, boltDim] = spriteSheet(bolt, BOLT_WIDTH, BOLT_HEIGHT);
  const mechIdle = frameSequence(spriteSheet(mech, MECH_SIZE, MECH_SIZE), MECH_IDLE_FRAMES, MECH_IDLE_SEQUENCE, MECH_FRAME_TICKS);
  const normal = buttonIcons({ fill: BUTTON_ICON, letter: BUTTON_LETTER });
  const rich = richText({ icons: normal });
  return {
    cardArt: {
      normal: namedSprites(cardFrames, CARD_ART_ORDER),
      dim: namedSprites(cardFrames.slice(CARD_ART_ORDER.length), CARD_ART_ORDER),
    },
    bolt: { normal: boltNormal!, dim: boltDim! },
    mechIdle,
    mechHit: spriteSheet(mechHit, MECH_SIZE, MECH_SIZE)[0]!,
    enemies: await loadEnemyArt(assets),
    buttonIcons: { normal, held: buttonIcons({ fill: BUTTON_ICON_HELD, letter: BUTTON_LETTER_HELD }) },
    resultHints: { won: rich('{@a} REWARD'), lost: rich('{@a} RESTART') },
    redrawIcon: { normal: redrawNormal!, held: redrawHeld! },
    endTurnIcon: { normal: endTurnNormal!, held: endTurnHeld! },
  };
}

/** Картинки всех видов врагов (`ENEMY_TYPES`): покой — `sprites/<вид>.png`, гибель — `sprites/<вид>Death.png`. */
async function loadEnemyArt(assets: Assets): Promise<Record<EnemyKind, EnemyArt>> {
  const entries = await Promise.all(
    ENEMY_KINDS.map(async (kind) => {
      const [idle, death] = await Promise.all([assets.loadImage(`sprites/${kind}.png`), assets.loadImage(`sprites/${kind}Death.png`)]);
      return [kind, enemyArt(idle, death, `${kind}Death.png`)] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<EnemyKind, EnemyArt>;
}

/** Покой и гибель врага из листов кадров; у стрелка они устроены так же, как у жука. */
function enemyArt(idle: Bitmap, death: Bitmap, deathFile: string): EnemyArt {
  const deathFrames = spriteSheet(death, MECH_SIZE, MECH_SIZE);
  if (deathFrames.length !== BUG_DEATH_FRAME_COUNT) throw new Error(`${deathFile}: ${deathFrames.length} кадров вместо ${BUG_DEATH_FRAME_COUNT}`);
  return {
    idle: frameSequence(spriteSheet(idle, MECH_SIZE, MECH_SIZE), BUG_IDLE_FRAMES, BUG_IDLE_SEQUENCE, BUG_FRAME_TICKS),
    death: { frames: deathFrames, frameDuration: BUG_DEATH_FRAME_TICKS, loop: false },
  };
}

import { Sprite, spriteSheet, type Assets, type Bitmap, type SpriteAnimation } from 'age';
import type { AttackKind, EnemyType } from './dungeon/enemies.ts';
import type { ItemType } from './items/items.ts';
import type { PickupType } from './dungeon/pickups.ts';
import { HINT_COLORS, type HintColor } from './palette.ts';
import { ALTAR_HEIGHT, ALTAR_WIDTH, DOOR_HEIGHT, DOOR_WIDTH, TILE_HEIGHT, TILE_WIDTH } from './ui/layout.ts';
import { SmallFont } from './ui/smallFont.ts';
import type { TrapType } from './dungeon/traps.ts';

const FIGURE_SIZE = 16;
const ICON_SIZE = 7;

/** Порядок кадров в figures.png и icons.png — как в art/generate.mjs. */
const FIGURE_ORDER = ['rat', 'shifter', 'brute', 'shark', 'lizard', 'apple', 'chest', 'spikes'] as const;
const ICON_ORDER = [
  'attack',
  'magic',
  'heart',
  'brokenHeart',
  'skull',
  'coin',
  'spikes',
  'lock',
  'apple',
  'chest',
] as const;

export type IconName = (typeof ICON_ORDER)[number];

const GIFT_ORDER = ['attack', 'magic'] as const satisfies readonly AttackKind[];

type FigureName = EnemyType | PickupType | TrapType;

/** Фигуры, которые двигаются в покое: враги и шипы. Яблоки и сундуки неподвижны. */
const ANIMATED_FIGURES = ['rat', 'shifter', 'brute', 'shark', 'lizard', 'spikes'] as const satisfies readonly FigureName[];
type AnimatedFigure = (typeof ANIMATED_FIGURES)[number];

/** Кадры `<фигура>Idle.png` по порядку — как в `FIGURE_IDLE` в art/generate.mjs. */
const IDLE_FRAMES: Record<AnimatedFigure, readonly string[]> = {
  rat: ['rest', 'breathe', 'tail', 'blink'],
  shifter: ['rest', 'float', 'wave', 'blink'],
  brute: ['rest', 'breathe', 'blink'],
  shark: ['rest', 'float', 'tail', 'blink'],
  lizard: ['rest', 'breathe', 'tail', 'blink'],
  spikes: ['rest', 'hidden', 'one', 'two'],
};

/**
 * Последовательности кадров в покое. У `SpriteAnimation` одна длительность на кадр, поэтому
 * долгие позы — это повтор кадра. Ритм у каждого свой: крыса больше стоит и дёргает хвостом,
 * громила тяжело и медленно дышит, оборотень почти всё время парит и колышется, акула
 * покачивается, ящер дышит и водит хвостом. Шаг — `IDLE_FRAME_TICKS`.
 */
const IDLE_SEQUENCES: Record<AnimatedFigure, readonly string[]> = {
  rat: [
    'rest', 'rest', 'rest', 'rest', 'breathe', 'breathe', 'rest', 'rest', 'rest',
    'tail', 'tail', 'rest', 'rest', 'breathe', 'breathe', 'rest', 'rest', 'rest', 'blink',
  ],
  shifter: ['rest', 'float', 'float', 'float', 'rest', 'wave', 'wave', 'rest', 'float', 'float', 'rest', 'blink'],
  brute: [
    'rest', 'rest', 'rest', 'rest', 'breathe', 'breathe', 'breathe', 'rest', 'rest', 'rest',
    'rest', 'breathe', 'breathe', 'breathe', 'rest', 'rest', 'blink',
  ],
  shark: ['rest', 'rest', 'float', 'float', 'rest', 'tail', 'tail', 'rest', 'float', 'float', 'rest', 'rest', 'blink'],
  lizard: ['rest', 'rest', 'rest', 'breathe', 'breathe', 'rest', 'rest', 'tail', 'tail', 'rest', 'rest', 'rest', 'blink'],
  // Шипы прячутся разом, по очереди выдвигаются и долго стоят.
  spikes: [
    'hidden', 'hidden', 'one', 'two', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest',
    'rest', 'rest', 'rest', 'rest', 'rest', 'rest',
  ],
};

const IDLE_FRAME_TICKS = 8;

/** Анимация фигуры в покое из её листа кадров. */
function idleAnimation(type: AnimatedFigure, image: Bitmap): SpriteAnimation {
  const frames = spriteSheet(image, FIGURE_SIZE, FIGURE_SIZE);
  const byFrameName = new Map(IDLE_FRAMES[type].map((name, index) => [name, frames[index]!]));
  return {
    frames: IDLE_SEQUENCES[type].map((name) => {
      const frame = byFrameName.get(name);
      if (!frame) throw new Error(`${type}Idle.png: нет кадра ${name}`);
      return frame;
    }),
    frameDuration: IDLE_FRAME_TICKS,
  };
}

const ITEM_ORDER = ['potion', 'spear', 'bomb', 'whirlwind', 'arrow'] as const satisfies readonly ItemType[];

export interface Resources {
  readonly hero: Sprite;
  /** Плитка свободной клетки (и той, где стоит игрок). */
  readonly freeTile: Sprite;
  /** Плитка клетки, где игрок уже побывал. */
  readonly visitedTile: Sprite;
  /** Плитка клетки, где стоит герой: тёплая, с золотистой рамкой. */
  readonly heroTile: Sprite;
  /** Фигуры в клетках 16×16: враги, предметы, ловушки. */
  readonly figures: Record<EnemyType | PickupType | TrapType, Sprite>;
  /** Анимации фигур в покое — у врагов и шипов; яблоки и сундуки неподвижны. */
  readonly figureAnimations: Partial<Record<FigureName, SpriteAnimation>>;
  readonly doorClosed: Sprite;
  readonly doorOpen: Sprite;
  /** Предметы инвентаря 16×16; копьё и стрела смотрят вверх. */
  readonly items: Record<ItemType, Sprite>;
  /** Дары комнаты улучшения 16×16. */
  readonly gifts: Record<AttackKind, Sprite>;
  /** Алтари комнаты улучшения: обычный и светящийся, для каждой атаки. */
  readonly altars: Record<AttackKind, { readonly normal: Sprite; readonly lit: Sprite }>;
  /** Зуб во рту 8×12, коронкой вниз. */
  readonly tooth: Sprite;
  /** Большой зуб 24×32 для комнаты зубов. */
  readonly bigTooth: Sprite;
  /** Мелкий шрифт 3×5 подсказки — в её цветах. */
  readonly hintFont: SmallFont<HintColor>;
  /** Иконки 7×7 для значков и панели. */
  readonly icons: Record<IconName, Sprite>;
}

function byName<const Names extends readonly string[]>(
  names: Names,
  sprites: readonly Sprite[],
): Record<Names[number], Sprite> {
  return Object.fromEntries(names.map((name, index) => [name, sprites[index]!])) as Record<
    Names[number],
    Sprite
  >;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [hero, tiles, figures, icons, doors, items, gifts, altars, tooth, bigTooth] = await Promise.all([
    assets.loadImage('sprites/hero.png'),
    assets.loadImage('sprites/tiles.png'),
    assets.loadImage('sprites/figures.png'),
    assets.loadImage('sprites/icons.png'),
    assets.loadImage('sprites/doors.png'),
    assets.loadImage('sprites/items.png'),
    assets.loadImage('sprites/gifts.png'),
    assets.loadImage('sprites/altars.png'),
    assets.loadImage('sprites/tooth.png'),
    assets.loadImage('sprites/bigTooth.png'),
  ]);
  const idleImages = await Promise.all(ANIMATED_FIGURES.map((type) => assets.loadImage(`sprites/${type}Idle.png`)));
  const [attackAltar, magicAltar, attackAltarLit, magicAltarLit] = spriteSheet(altars, ALTAR_WIDTH, ALTAR_HEIGHT);
  const [doorClosed, doorOpen] = spriteSheet(doors, DOOR_WIDTH, DOOR_HEIGHT);
  const [freeTile, visitedTile, heroTile] = spriteSheet(tiles, TILE_WIDTH, TILE_HEIGHT);
  return {
    hero: new Sprite(hero),
    hintFont: new SmallFont(HINT_COLORS),
    tooth: new Sprite(tooth),
    bigTooth: new Sprite(bigTooth),
    freeTile: freeTile!,
    visitedTile: visitedTile!,
    heroTile: heroTile!,
    doorClosed: doorClosed!,
    doorOpen: doorOpen!,
    figures: byName(FIGURE_ORDER, spriteSheet(figures, FIGURE_SIZE, FIGURE_SIZE)),
    figureAnimations: Object.fromEntries(
      ANIMATED_FIGURES.map((type, index) => [type, idleAnimation(type, idleImages[index]!)]),
    ),
    icons: byName(ICON_ORDER, spriteSheet(icons, ICON_SIZE, ICON_SIZE)),
    items: byName(ITEM_ORDER, spriteSheet(items, FIGURE_SIZE, FIGURE_SIZE)),
    gifts: byName(GIFT_ORDER, spriteSheet(gifts, FIGURE_SIZE, FIGURE_SIZE)),
    altars: {
      attack: { normal: attackAltar!, lit: attackAltarLit! },
      magic: { normal: magicAltar!, lit: magicAltarLit! },
    },
  };
}

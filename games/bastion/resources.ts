import { Sprite, buttonIcons, richText, spriteSheet, type Assets, type Bitmap, type ButtonIcons, type RichText } from 'age';
import { TEXT, UPGRADE_FILL } from './palette.ts';
import type { ItemKind, ResourceKind } from './underground/Inventory.ts';
import { ARTIFACT_SIZE, TILE_SIZE } from './underground/layout.ts';
import type { UpgradeKind, UpgradeStatus } from './upgrades/Upgrades.ts';

// Размеры кадров ближнего вида; у дальнего они умножаются на его масштаб.
const FLASH_SIZE = 12;
const FLYER_SIZE = 24;
const CHARGE_SIZE = 8;
const BURST_SIZE = 24;
const WALKER_SIZE = 24;
const WING_FRAMES = 2;

const PLAYER_SIZE = 16;
const UPGRADE_ICON_SIZE = 24;
/** Сколько яркостей у каждой породы в dirt.png — как `DIRT_LIGHT` в art/generate.mjs. */
const DIRT_LIGHT_LEVELS = 5;
const UPGRADE_LEVELS = 3;

export const FAR_SCALE = 0.5;

/** Кадры наземного монстра; смотрит вправо. */
export interface WalkerSprites {
  readonly walk: readonly Sprite[];
  readonly windup: Sprite;
}

/** Спрайты сцены, нарисованные под один масштаб. */
export interface Sprites {
  /** Пушка стволом вверх. */
  readonly cannon: Sprite;
  /** Кадры вспышки у дула. */
  readonly flash: readonly Sprite[];
  /** Летун: взмах крыльев. */
  readonly flyer: readonly Sprite[];
  /** Те же кадры летуна под лучом. */
  readonly flyerHit: readonly Sprite[];
  readonly walker: WalkerSprites;
  /** То же под лучом. */
  readonly walkerHit: WalkerSprites;
  /** Заряд летуна от малого к полному; полный — он же снаряд. */
  readonly charge: readonly Sprite[];
  readonly burst: readonly Sprite[];
}

/** Иконки ступеней одного улучшения для каждого состояния. */
export type UpgradeIcons = Record<UpgradeStatus, readonly Sprite[]>;

/** Подсказки с иконками кнопок — разобраны один раз при загрузке. */
export interface Hints {
  readonly buy: RichText;
  readonly back: RichText;
  readonly tryAgain: RichText;
  readonly playAgain: RichText;
  /** Что можно сделать за пушкой. */
  readonly cannon: RichText;
}

export interface ArtifactSprites {
  /** Спящий артефакт, разрезанный на кубы по строкам: виден по мере раскопок. */
  readonly dormant: readonly Sprite[];
  /** Раскопанный целиком, с ядром внутри: от тусклого света к яркому. */
  readonly active: readonly Sprite[];
  /** Без ядра. */
  readonly empty: Sprite;
  /** Обломки в нераскопанном кубе, по яркостям. */
  readonly shards: readonly Sprite[];
}

export interface Resources {
  readonly near: Sprites;
  /** Отдельные рисунки, а не уменьшенные: при сжатии пиксель-арт теряет контуры. */
  readonly far: Sprites;
  /** Игрок вне пушки, смотрит вправо; кадры — огонь ранца. Виден только вблизи, поэтому размер один. */
  readonly player: readonly Sprite[];
  readonly buttons: ButtonIcons;
  readonly hints: Hints;
  /** Кубы земли: `dirt[порода][яркость][рисунок]`, яркость 0 — полная. */
  readonly dirt: readonly (readonly (readonly Sprite[])[])[];
  /** Жилы поверх земли: `ores[ресурс][яркость]`. */
  readonly ores: Record<ResourceKind, readonly Sprite[]>;
  /** Блеск жилы поверх куба, от слабого к яркому. */
  readonly oreGlints: Record<ResourceKind, readonly Sprite[]>;
  /** Предмет сам по себе: выпавший, на тросе и значок на панели. */
  readonly itemIcons: Record<ItemKind, Sprite>;
  readonly artifact: ArtifactSprites;
  /** Трещины поверх куба, от первых до последних. */
  readonly cracks: readonly Sprite[];
  readonly heart: Sprite;
  readonly clock: Sprite;
  readonly upgradeIcons: Record<UpgradeKind | 'repair', UpgradeIcons>;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [near, far, player, dirt, goldOre, goldGlint, gold, artifact, shards, core, cracks, heart, clock, cannonSpeed, laserDamage, playerSpeed, digSpeed, repair] = await Promise.all([
    loadSprites(assets, 'near', 1),
    loadSprites(assets, 'far', FAR_SCALE),
    assets.loadImage('sprites/player.png'),
    assets.loadImage('sprites/dirt.png'),
    assets.loadImage('sprites/gold-ore.png'),
    assets.loadImage('sprites/gold-glint.png'),
    assets.loadImage('sprites/gold.png'),
    assets.loadImage('sprites/artifact.png'),
    assets.loadImage('sprites/artifact-shards.png'),
    assets.loadImage('sprites/core.png'),
    assets.loadImage('sprites/cracks.png'),
    assets.loadImage('sprites/ui/heart.png'),
    assets.loadImage('sprites/ui/clock.png'),
    loadUpgradeIcons(assets, 'speed'),
    loadUpgradeIcons(assets, 'damage'),
    loadUpgradeIcons(assets, 'player-speed'),
    loadUpgradeIcons(assets, 'dig-speed'),
    loadUpgradeIcons(assets, 'repair', 1),
  ]);
  const buttons = buttonIcons({ fill: TEXT, letter: UPGRADE_FILL });
  const rich = richText({ icons: buttons });
  return {
    near,
    far,
    player: spriteSheet(player, PLAYER_SIZE, PLAYER_SIZE),
    buttons,
    hints: {
      buy: rich('{@a} BUY'),
      back: rich('{@l} BACK'),
      tryAgain: rich('{@a} TRY AGAIN'),
      playAgain: rich('{@a} PLAY AGAIN'),
      cannon: rich('{@y} ZOOM  {@b} EXIT  {@l} UPGRADES'),
    },
    dirt: spriteSheet(dirt, dirt.width, TILE_SIZE * DIRT_LIGHT_LEVELS).map((rock) =>
      Array.from({ length: DIRT_LIGHT_LEVELS }, (_, level) => cropTiles(rock, level)),
    ),
    ores: { gold: spriteSheet(goldOre, TILE_SIZE, TILE_SIZE) },
    oreGlints: { gold: spriteSheet(goldGlint, TILE_SIZE, TILE_SIZE) },
    itemIcons: { gold: new Sprite(gold), core: new Sprite(core) },
    artifact: cutArtifact(artifact, shards),
    cracks: spriteSheet(cracks, TILE_SIZE, TILE_SIZE),
    heart: new Sprite(heart),
    clock: new Sprite(clock),
    upgradeIcons: { cannonSpeed, laserDamage, playerSpeed, digSpeed, repair },
  };
}

/** Кадры листа: спящий, без ядра, дальше — горящие. */
function cutArtifact(sheet: Bitmap, shards: Bitmap): ArtifactSprites {
  const size = ARTIFACT_SIZE * TILE_SIZE;
  const [dormant, empty, ...active] = spriteSheet(sheet, size, size);
  return {
    dormant: Array.from({ length: ARTIFACT_SIZE }, (_, row) => cropTiles(dormant!, row)).flat(),
    active,
    empty: empty!,
    shards: spriteSheet(shards, TILE_SIZE, TILE_SIZE),
  };
}

/** Строка кубов листа — по одному спрайту на куб. */
function cropTiles(sheet: Sprite, row: number): Sprite[] {
  return Array.from({ length: sheet.width / TILE_SIZE }, (_, column) =>
    sheet.crop(column * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE),
  );
}

async function loadUpgradeIcons(assets: Assets, name: string, levels = UPGRADE_LEVELS): Promise<UpgradeIcons> {
  const image = await assets.loadImage(`sprites/ui/${name}.png`);
  const icons = spriteSheet(image, UPGRADE_ICON_SIZE, UPGRADE_ICON_SIZE);
  return {
    open: icons.slice(0, levels),
    available: icons.slice(levels, levels * 2),
    locked: icons.slice(levels * 2),
  };
}

async function loadSprites(assets: Assets, folder: string, scale: number): Promise<Sprites> {
  const load = (name: string) => assets.loadImage(`sprites/${folder}/${name}.png`);
  const [cannon, flash, flyer, walker, charge, burst] = await Promise.all([
    load('cannon'),
    load('flash'),
    load('flyer'),
    load('walker'),
    load('charge'),
    load('burst'),
  ]);
  const flyerFrames = spriteSheet(flyer, FLYER_SIZE * scale, FLYER_SIZE * scale);
  const [stepA, stepB, windup, stepAHit, stepBHit, windupHit] = spriteSheet(
    walker,
    WALKER_SIZE * scale,
    WALKER_SIZE * scale,
  );
  return {
    cannon: new Sprite(cannon),
    flash: spriteSheet(flash, FLASH_SIZE * scale, FLASH_SIZE * scale),
    flyer: flyerFrames.slice(0, WING_FRAMES),
    flyerHit: flyerFrames.slice(WING_FRAMES),
    walker: { walk: [stepA!, stepB!], windup: windup! },
    walkerHit: { walk: [stepAHit!, stepBHit!], windup: windupHit! },
    charge: spriteSheet(charge, CHARGE_SIZE * scale, CHARGE_SIZE * scale),
    burst: spriteSheet(burst, BURST_SIZE * scale, BURST_SIZE * scale),
  };
}

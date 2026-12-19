import { Sprite, spriteSheet, type Assets } from 'age';

const FLASH_SIZE = 12;
const FLYER_SIZE = 24;
const CHARGE_SIZE = 8;
const BURST_SIZE = 24;
const WING_FRAMES = 2;

export interface Resources {
  /** Пушка стволом вверх. */
  readonly cannon: Sprite;
  /** Кадры вспышки у дула. */
  readonly flash: readonly Sprite[];
  /** Летун: взмах крыльев. */
  readonly flyer: readonly Sprite[];
  /** Те же кадры летуна под лучом. */
  readonly flyerHit: readonly Sprite[];
  /** Заряд летуна от малого к полному; полный — он же снаряд. */
  readonly charge: readonly Sprite[];
  readonly burst: readonly Sprite[];
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [cannon, flash, flyer, charge, burst] = await Promise.all([
    assets.loadImage('sprites/cannon.png'),
    assets.loadImage('sprites/flash.png'),
    assets.loadImage('sprites/flyer.png'),
    assets.loadImage('sprites/charge.png'),
    assets.loadImage('sprites/burst.png'),
  ]);
  const flyerFrames = spriteSheet(flyer, FLYER_SIZE, FLYER_SIZE);
  return {
    cannon: new Sprite(cannon),
    flash: spriteSheet(flash, FLASH_SIZE, FLASH_SIZE),
    flyer: flyerFrames.slice(0, WING_FRAMES),
    flyerHit: flyerFrames.slice(WING_FRAMES),
    charge: spriteSheet(charge, CHARGE_SIZE, CHARGE_SIZE),
    burst: spriteSheet(burst, BURST_SIZE, BURST_SIZE),
  };
}

import { FrameBuffer, type Sprite } from 'age';
import type { Facing, Fighter } from '../../entities/fighters/fighter.ts';
import { SHADOW } from '../../palette.ts';
import { FIGHTER_ANCHOR_X, FIGHTER_ANCHOR_Y, FIGHTER_WIDTH, type FighterSprites, type Resources } from '../../resources.ts';
import type { DeathView, FighterPose } from './EventPlayer.ts';
import { FEET_Y } from './layout.ts';

const SHADOW_WIDTH = 14;
// Падая на спину, боец поворачивается вокруг пятки, а не центра ступней, —
// иначе спина ушла бы под плиту.
const HEEL_OFFSET = 6;
// Порог прозрачности как у спрайтов движка: смешивания цветов нет.
const OPAQUE_ALPHA = 128;
// Упорядоченный дизеринг 4×4: при растворении пиксели исчезают равномерно по всему телу.
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/**
 * Боец с тенью. Тень остаётся на плите и сжимается, пока боец в прыжке.
 * Погибший падает на спину и растворяется. aiming — держит замах перед ударом.
 */
export function drawFighter(screen: FrameBuffer, resources: Resources, fighter: Fighter, pose: FighterPose, aiming: boolean): void {
  const x = Math.round(pose.x);
  const lift = Math.round(pose.lift);
  const sprites = fighter.side === 'hero' ? resources.hero : resources.enemy;
  const anchorX = pose.facing === 1 ? FIGHTER_ANCHOR_X : FIGHTER_WIDTH - 1 - FIGHTER_ANCHOR_X;

  if (pose.death) {
    drawFalling(screen, sprites.idle[pose.facing], anchorX, x, pose.facing, pose.death);
    return;
  }

  const shadowWidth = SHADOW_WIDTH - Math.round(lift / 2);
  screen.fillRect(x - Math.floor(shadowWidth / 2), FEET_Y - 1, shadowWidth, 2, SHADOW);

  screen.drawSprite(stanceFrames(sprites, pose, aiming)[pose.facing], x - anchorX, FEET_Y - lift - FIGHTER_ANCHOR_Y);
}

// Позы без своих кадров (у героя нет замаха и выпада) рисуются стойкой.
function stanceFrames(sprites: FighterSprites, pose: FighterPose, aiming: boolean): Record<Facing, Sprite> {
  if (pose.jumping) return sprites.jump;
  if (pose.striking) return sprites.strike ?? sprites.idle;
  if (aiming) return sprites.windup ?? sprites.idle;
  return sprites.idle;
}

/**
 * Падение на спину: поворот вокруг пятки, голова уходит против взгляда.
 * Растворение — дизеринг: полупрозрачности нет, поэтому на этой фазе боец
 * сначала рисуется во временный буфер, а на экран переносится не весь.
 */
function drawFalling(screen: FrameBuffer, sprite: Sprite, anchorX: number, x: number, facing: Facing, death: DeathView): void {
  const transform = {
    angle: -facing * death.fall * 90,
    pivotX: anchorX - facing * HEEL_OFFSET,
    pivotY: FIGHTER_ANCHOR_Y,
  };
  const heelX = x - facing * HEEL_OFFSET;
  if (death.dissolve === 0) {
    screen.drawSpriteTransformed(sprite, heelX, FEET_Y, transform);
    return;
  }

  // Буфер с запасом на любой угол: пятка в его центре внизу.
  const reach = Math.ceil(Math.hypot(sprite.width, sprite.height));
  const buffer = new FrameBuffer(2 * reach + 1, reach + 1);
  buffer.drawSpriteTransformed(sprite, reach, reach, transform);
  const threshold = death.dissolve * 16;
  const left = heelX - reach;
  const top = FEET_Y - reach;
  for (let by = 0; by < buffer.height; by++) {
    for (let bx = 0; bx < buffer.width; bx++) {
      const color = buffer.pixels[by * buffer.width + bx]!;
      // Старший байт цвета — альфа (раскладка R, G, B, A, см. rgba в движке);
      // пустой буфер — нули, то есть прозрачный.
      if (color >>> 24 < OPAQUE_ALPHA) continue;
      if (BAYER_4X4[mod4(top + by)]![mod4(left + bx)]! < threshold) continue;
      screen.setPixel(left + bx, top + by, color);
    }
  }
}

// Остаток, неотрицательный и для отрицательных координат за краем экрана.
function mod4(n: number): number {
  return ((n % 4) + 4) % 4;
}

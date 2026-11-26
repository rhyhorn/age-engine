import type { FrameBuffer } from 'age';
import type { Fighter } from '../battle/fighter.ts';
import { SHADOW } from '../palette.ts';
import { FIGHTER_ANCHOR_X, FIGHTER_ANCHOR_Y, FIGHTER_WIDTH, type Resources } from '../resources.ts';
import type { FighterPose } from './EventPlayer.ts';
import { FEET_Y } from './layout.ts';

const SHADOW_WIDTH = 14;

/** Боец с тенью. Тень остаётся на плите и сжимается, пока боец в прыжке. */
export function drawFighter(screen: FrameBuffer, resources: Resources, fighter: Fighter, pose: FighterPose): void {
  const x = Math.round(pose.x);
  const lift = Math.round(pose.lift);

  const shadowWidth = SHADOW_WIDTH - Math.round(lift / 2);
  screen.fillRect(x - Math.floor(shadowWidth / 2), FEET_Y - 1, shadowWidth, 2, SHADOW);

  const sprites = fighter.side === 'hero' ? resources.hero : resources.enemy;
  const frames = pose.jumping ? sprites.jump : sprites.idle;
  const anchorX = fighter.facing === 1 ? FIGHTER_ANCHOR_X : FIGHTER_WIDTH - 1 - FIGHTER_ANCHOR_X;
  screen.drawSprite(frames[fighter.facing], x - anchorX, FEET_Y - lift - FIGHTER_ANCHOR_Y);
}

import { drawText, measureText, type CounterEffect, type FrameBuffer } from 'age';
import { COIN_FLASH, COIN_TEXT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { PURSE } from './layout.ts';

const TEXT_X = PURSE.x + 14;
const TEXT_Y = PURSE.y - 3;
const DELTA_GAP = 5;

/** Монеты игрока: число меняется, когда монета долетела, рядом уплывает «+1». */
export function drawPurse(screen: FrameBuffer, counter: CounterEffect, { coin }: Resources): void {
  screen.drawSpriteCentered(coin, PURSE.x, PURSE.y);
  const text = String(counter.shown);
  drawText(screen, TEXT_X, TEXT_Y, text, counter.flash ? COIN_FLASH : COIN_TEXT);
  const delta = counter.deltaLabel;
  if (delta) drawText(screen, TEXT_X + measureText(text).width + DELTA_GAP, TEXT_Y + delta.offsetY, delta.text, COIN_FLASH);
}

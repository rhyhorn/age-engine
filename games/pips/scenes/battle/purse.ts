import { drawCounter, type CounterEffect, type CounterStyle, type FrameBuffer } from 'age';
import { COIN_FLASH, COIN_TEXT } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { PURSE } from './layout.ts';

const TEXT_X = PURSE.x + 14;
const TEXT_Y = PURSE.y - 3;
const COUNTER: CounterStyle = {
  color: COIN_TEXT,
  flash: { gain: COIN_FLASH, loss: COIN_FLASH },
  gap: 5,
  still: true,
};

/** Монеты игрока: число меняется, когда монета долетела, рядом уплывает «+1». */
export function drawPurse(screen: FrameBuffer, counter: CounterEffect, { coin }: Resources): void {
  screen.drawSpriteCentered(coin, PURSE.x, PURSE.y);
  drawCounter(screen, TEXT_X, TEXT_Y, counter, COUNTER);
}

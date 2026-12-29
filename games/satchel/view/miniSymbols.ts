import { FrameBuffer, Sprite } from 'age';
import { SYMBOL_IDS, type SymbolId } from '../machine/symbols.ts';
import type { SymbolSprites } from './symbolSprites.ts';

const SCALE = 2;

/** Символы вдвое мельче — для клеток рюкзака. */
export function shrinkSymbols({ still }: SymbolSprites): Readonly<Record<SymbolId, Sprite>> {
  return Object.fromEntries(SYMBOL_IDS.map((id) => [id, shrink(still[id])])) as Record<SymbolId, Sprite>;
}

/** Пиксель — самый частый цвет своего квадрата 2×2: смешанные цвета выбились бы из палитры. */
function shrink(sprite: Sprite): Sprite {
  const source = new FrameBuffer(sprite.width, sprite.height);
  source.pixels.fill(0);
  source.drawSprite(sprite, 0, 0);
  const result = new FrameBuffer(Math.floor(sprite.width / SCALE), Math.floor(sprite.height / SCALE));
  for (let y = 0; y < result.height; y++) {
    for (let x = 0; x < result.width; x++) {
      const at = (y * source.width + x) * SCALE;
      const block = [at, at + 1, at + source.width, at + source.width + 1].map((index) => source.pixels[index]!);
      result.pixels[y * result.width + x] = mostFrequent(block);
    }
  }
  return new Sprite(result);
}

function mostFrequent(colors: readonly number[]): number {
  const countOf = (color: number): number => colors.filter((other) => other === color).length;
  return colors.reduce((best, color) => (countOf(color) > countOf(best) ? color : best));
}

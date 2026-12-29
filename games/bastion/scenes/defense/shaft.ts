import { FrameBuffer, Sprite, clamp, mixColor, type Color } from 'age';
import { plinthColor } from './domeImage.ts';
import { GROUND_SHADE, PLINTH, ROCK_RIMS, TUNNEL, TUNNEL_SHADE } from '../../palette.ts';
import { TILE_SIZE } from '../../entities/mine/layout.ts';

/** Радиус скругления земли у верха проёма. */
const CORNER = 4;
/** Поля картинки по бокам проёма: скругление и кромка. */
export const SHAFT_MARGIN = CORNER + 1;

/** Нижний край цоколя: на нём купол кончается, всё в проёме — дальше, за ним. */
const LIP_HEIGHT = 2;
/** До какой строки проёма достаёт тень от купола. */
const SHADOW_END = 9;

const RUNG_STEP = 4;
const LADDER_INSET = 4;
/** Доля цвета лестницы в самой тени и вне её. */
const LADDER_DIM = 0.3;
const LADDER_BRIGHT = 0.85;

export interface Shaft {
  readonly back: Sprite;
  /** Край цоколя: рисуется ещё раз поверх игрока и груза, потому что они поднимаются за ним. */
  readonly front: Sprite;
}

/**
 * Проём с лестницей под краем купола: такой же открытый ход, как под ним.
 * Лестница уходит вверх за край цоколя и темнеет в его тени.
 */
export function createShaft(ladder: Color): Shaft {
  const back = new FrameBuffer(TILE_SIZE + SHAFT_MARGIN * 2, TILE_SIZE);
  const front = new FrameBuffer(back.width, LIP_HEIGHT);
  const center = back.width / 2;
  for (let y = 0; y < TILE_SIZE; y++) {
    const halfWidth = TILE_SIZE / 2 + cornerInset(y);
    const rim = mixColor(GROUND_SHADE, ROCK_RIMS[0]!, Math.min(1, y / CORNER));
    // Кромка тянется до края предыдущей строки, иначе на скруглении она рвётся.
    const rimWidth = y === 0 ? 1 : Math.max(1, cornerInset(y - 1) - cornerInset(y));
    back.fillRect(center - halfWidth - rimWidth, y, (halfWidth + rimWidth) * 2, 1, rim);
    for (let x = center - halfWidth; x < center + halfWidth; x++) {
      const dx = x + 0.5 - center;
      back.setPixel(x, y, y < LIP_HEIGHT ? lipColor(dx, y) : insideColor(dx, y, ladder));
      if (y < LIP_HEIGHT) front.setPixel(x, y, lipColor(dx, y));
    }
  }
  return { back: new Sprite(back), front: new Sprite(front) };
}

/** Край светлее стены: на него падает свет. */
function lipColor(dx: number, y: number): Color {
  return mixColor(plinthColor(dx), PLINTH, y === 0 ? 0.25 : 0.6);
}

/** Цвет в глубине проёма в строке `y` на расстоянии `dx` от его середины. */
function insideColor(dx: number, y: number, ladder: Color): Color {
  const light = clamp((y - LIP_HEIGHT) / (SHADOW_END - LIP_HEIGHT), 0, 1);
  const wall = mixColor(TUNNEL_SHADE, TUNNEL, light);
  if (!isLadder(dx, y)) return wall;
  return mixColor(wall, ladder, LADDER_DIM + (LADDER_BRIGHT - LADDER_DIM) * light);
}

/** Две стойки и перекладины между ними. */
function isLadder(dx: number, y: number): boolean {
  const toRail = TILE_SIZE / 2 - LADDER_INSET - Math.abs(dx);
  return toRail > 0 && (toRail < 1 || y % RUNG_STEP === 0);
}

/** Насколько скруглённый угол земли отступает от стены проёма в строке `y`. */
function cornerInset(y: number): number {
  if (y >= CORNER) return 0;
  const toCenter = CORNER - y - 0.5;
  return Math.round(CORNER - Math.sqrt(CORNER * CORNER - toCenter * toCenter));
}

import { clamp } from 'age';
import { PANEL_TOP } from '../defense/hud.ts';
import type { View } from '../defense/View.ts';
import { BEDROCK_SIZE, MINE_LEFT, MINE_ROWS, MINE_TOP, TILE_SIZE } from './layout.ts';

/** Ниже этой строки экрана игрок не опускается: вместо него едет камера. */
const FOLLOW_Y = 150;

/** Вид `view`, опущенный вслед за игроком на глубине `depth` от верха сетки кубов; не ниже камня под ней. */
export function followPlayer(view: View, depth: number): View {
  const mineTop = view.camera.toScreen({ x: MINE_LEFT, y: MINE_TOP }).y;
  const lowest = mineTop + (MINE_ROWS + BEDROCK_SIZE) * TILE_SIZE - PANEL_TOP;
  // Целые пиксели: иначе игрок и кубы округлялись бы по-разному и дрожали.
  return view.scrolledDown(Math.round(clamp(mineTop + depth - FOLLOW_Y, 0, lowest)));
}

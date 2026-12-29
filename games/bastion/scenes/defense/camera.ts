import { SCREEN_WIDTH, clamp, type Point } from 'age';
import { PANEL_TOP } from '../../ui/hud.ts';
import type { View } from '../../entities/View.ts';
import { BEDROCK_SIZE, MINE_COLUMNS, MINE_LEFT, MINE_ROWS, MINE_TOP, TILE_SIZE } from '../../entities/mine/layout.ts';

/** На сколько пикселей камера может уйти вбок от лестницы: до камня по краям. */
export const SIDE_SCROLL = ((MINE_COLUMNS + BEDROCK_SIZE * 2) * TILE_SIZE - SCREEN_WIDTH) / 2;
/** Ниже этой строки экрана игрок не опускается: вместо него едет камера. */
const FOLLOW_Y = 150;

/**
 * Вид `view`, сдвинутый вслед за игроком в точке `player` сетки кубов: вбок
 * игрок всегда посередине экрана. За камень по краям камера не выходит.
 */
export function followPlayer(view: View, player: Point): View {
  const { x: mineLeft, y: mineTop } = view.camera.toScreen({ x: MINE_LEFT, y: MINE_TOP });
  const lowest = mineTop + (MINE_ROWS + BEDROCK_SIZE) * TILE_SIZE - PANEL_TOP;
  // Целые пиксели: иначе игрок и кубы округлялись бы по-разному и дрожали.
  return view.movedBy(
    Math.round(clamp(mineLeft + player.x - SCREEN_WIDTH / 2, -SIDE_SCROLL, SIDE_SCROLL)),
    Math.round(clamp(mineTop + player.y - FOLLOW_Y, 0, lowest)),
  );
}

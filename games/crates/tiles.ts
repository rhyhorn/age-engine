import { spriteSheet, type Bitmap, type Sprite } from 'age';
import { TILE_SIZE } from './grid.ts';

export interface TileSprites {
  readonly background: Sprite;
  readonly wall: Sprite;
  readonly floor: Sprite;
  readonly target: Sprite;
  readonly box: Sprite;
  readonly boxOnTarget: Sprite;
  readonly player: Sprite;
}

// Порядок кадров в assets/sprites/tiles.png слева направо.
export function sliceTiles(image: Bitmap): TileSprites {
  const [background, wall, floor, target, box, boxOnTarget, player] = spriteSheet(image, TILE_SIZE, TILE_SIZE);
  if (!player) throw new Error('tiles.png: ожидается 7 кадров 16×16 в ряд');
  return { background: background!, wall: wall!, floor: floor!, target: target!, box: box!, boxOnTarget: boxOnTarget!, player };
}

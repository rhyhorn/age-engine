import { spriteSheet, type Bitmap, type Sprite } from 'age';
import { TILE_SIZE } from './grid.ts';

export interface TileSprites {
  readonly background: Sprite;
  readonly wall: Sprite;
  readonly floor: Sprite;
  readonly target: Sprite;
  readonly box: Sprite;
  readonly boxOnTarget: Sprite;
}

// Порядок кадров в assets/sprites/tiles.png слева направо. Последний кадр —
// старый статичный игрок, его заменил assets/sprites/player.png.
export function sliceTiles(image: Bitmap): TileSprites {
  const [background, wall, floor, target, box, boxOnTarget] = spriteSheet(image, TILE_SIZE, TILE_SIZE);
  if (!boxOnTarget) throw new Error('tiles.png: ожидается не меньше 6 кадров 16×16 в ряд');
  return { background: background!, wall: wall!, floor: floor!, target: target!, box: box!, boxOnTarget };
}

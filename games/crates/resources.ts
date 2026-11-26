import type { Assets } from 'age';
import { slicePlayer, type PlayerAnimations } from './player.ts';
import { sliceTiles, type TileSprites } from './tiles.ts';

/** Всё, что игра берёт из assets/, — загружено и нарезано один раз при старте. */
export interface Resources {
  readonly tiles: TileSprites;
  readonly player: PlayerAnimations;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [tiles, player] = await Promise.all([
    assets.loadImage('sprites/tiles.png'),
    assets.loadImage('sprites/player.png'),
  ]);
  return { tiles: sliceTiles(tiles), player: slicePlayer(player) };
}

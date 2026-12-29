import { buttonIcons, richText, type Assets, type RichText } from 'age';
import { HUD_LABEL, PANEL_BG } from './palette.ts';
import { slicePlayer, type PlayerAnimations } from './entities/player.ts';
import { sliceTiles, type TileSprites } from './entities/tiles.ts';

/** Подсказки с иконками кнопок — разобраны один раз при загрузке. */
export interface Hints {
  readonly confirm: RichText;
  readonly confirmOrBack: RichText;
}

/** Всё, что игра берёт из assets/, — загружено и нарезано один раз при старте. */
export interface Resources {
  readonly tiles: TileSprites;
  readonly player: PlayerAnimations;
  readonly hints: Hints;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [tiles, player] = await Promise.all([
    assets.loadImage('sprites/tiles.png'),
    assets.loadImage('sprites/player.png'),
  ]);
  const rich = richText({ icons: buttonIcons({ fill: HUD_LABEL, letter: PANEL_BG }) });
  return {
    tiles: sliceTiles(tiles),
    player: slicePlayer(player),
    hints: {
      confirm: rich('{@a}{@start} OK'),
      confirmOrBack: rich('{@a}{@start} OK   {@b} BACK'),
    },
  };
}

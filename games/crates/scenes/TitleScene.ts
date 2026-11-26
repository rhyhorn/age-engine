import {
  Menu,
  SCREEN_HEIGHT,
  drawTextCentered,
  slideLeft,
  type FrameBuffer,
  type Scene,
  type SceneContext,
  type Sprite,
} from 'age';
import { PLAYER_IMAGE, TILES_IMAGE } from '../assetPaths.ts';
import { GRID_COLUMNS, GRID_ROWS, TILE_SIZE } from '../grid.ts';
import { ACCENT, HUD_LABEL, HUD_VALUE, PANEL_BG } from '../palette.ts';
import { slicePlayer } from '../player.ts';
import { sliceTiles, type TileSprites } from '../tiles.ts';
import { LevelScene } from './LevelScene.ts';

const DECOR_ROW = 5;
const DECOR_FIRST_COLUMN = 7;

export class TitleScene implements Scene {
  private tiles!: TileSprites;
  private player!: Sprite;
  private menu!: Menu;

  enter({ assets, scenes }: SceneContext): void {
    this.tiles = sliceTiles(assets.image(TILES_IMAGE));
    this.player = slicePlayer(assets.image(PLAYER_IMAGE)).right.idle.frames[0]!;
    this.menu = new Menu([{ label: 'START', onSelect: () => scenes.switchTo(new LevelScene(0), slideLeft()) }], {
      textColor: HUD_VALUE,
      selectedTextColor: PANEL_BG,
      barColor: ACCENT,
      barWidth: 80,
    });
  }

  update({ input }: SceneContext): void {
    this.menu.update(input);
  }

  draw(screen: FrameBuffer): void {
    const { tiles } = this;

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLUMNS; col++) {
        screen.drawSprite(tiles.background, col * TILE_SIZE, row * TILE_SIZE);
      }
    }

    drawTextCentered(screen, 48, 'C R A T E S', ACCENT);
    drawTextCentered(screen, 62, 'push every crate into place', HUD_LABEL);

    const decor = [this.player, tiles.floor, tiles.box, tiles.target, tiles.floor, tiles.boxOnTarget];
    decor.forEach((sprite, i) => {
      const x = (DECOR_FIRST_COLUMN + i) * TILE_SIZE;
      const y = DECOR_ROW * TILE_SIZE;
      screen.drawSprite(tiles.floor, x, y);
      screen.drawSprite(sprite, x, y);
    });

    this.menu.draw(screen, 140);
    drawTextCentered(screen, SCREEN_HEIGHT - 20, 'A/START - OK', HUD_LABEL);
  }
}

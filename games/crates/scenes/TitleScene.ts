import {
  Menu,
  SCREEN_HEIGHT,
  drawTextCentered,
  slideLeft,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { GRID_COLUMNS, GRID_ROWS, TILE_SIZE } from '../entities/grid.ts';
import { ACCENT, HUD_LABEL, HUD_VALUE, PANEL_BG } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { LevelScene } from './level/LevelScene.ts';

const DECOR_ROW = 5;
const DECOR_FIRST_COLUMN = 7;

export class TitleScene implements Scene {
  private readonly resources: Resources;
  // Пункты меню переключают сцены, а SceneManager доступен только из контекста.
  private menu!: Menu;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  enter({ scenes }: SceneContext): void {
    this.menu = new Menu(
      [{ label: 'START', onSelect: () => scenes.switchTo(new LevelScene(this.resources, 0), slideLeft()) }],
      {
        textColor: HUD_VALUE,
        selectedTextColor: PANEL_BG,
        barColor: ACCENT,
        barWidth: 80,
      },
    );
  }

  update({ input }: SceneContext): void {
    this.menu.update(input);
  }

  draw(screen: FrameBuffer): void {
    const { tiles, player } = this.resources;

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLUMNS; col++) {
        screen.drawSprite(tiles.background, col * TILE_SIZE, row * TILE_SIZE);
      }
    }

    drawTextCentered(screen, 48, 'C R A T E S', ACCENT);
    drawTextCentered(screen, 62, 'push every crate into place', HUD_LABEL);

    const decor = [player.right.idle.frames[0]!, tiles.floor, tiles.box, tiles.target, tiles.floor, tiles.boxOnTarget];
    decor.forEach((sprite, i) => {
      const x = (DECOR_FIRST_COLUMN + i) * TILE_SIZE;
      const y = DECOR_ROW * TILE_SIZE;
      screen.drawSprite(tiles.floor, x, y);
      screen.drawSprite(sprite, x, y);
    });

    this.menu.draw(screen, 140);
    drawTextCentered(screen, SCREEN_HEIGHT - 20, this.resources.hints.confirm, HUD_LABEL);
  }
}

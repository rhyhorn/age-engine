import {
  Menu,
  SCREEN_HEIGHT,
  drawTextCentered,
  slideLeft,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { ACCENT, BG, DIM, FG } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { PlayScene } from './PlayScene.ts';

export class TitleScene implements Scene {
  private readonly resources: Resources;
  // Пункты меню переключают сцены, а SceneManager доступен только из контекста.
  private menu!: Menu;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  enter({ scenes }: SceneContext): void {
    this.menu = new Menu(
      [{ label: 'START', onSelect: () => scenes.switchTo(new PlayScene(this.resources), slideLeft()) }, { label: 'EXIT' }],
      { textColor: FG, selectedTextColor: BG, barColor: ACCENT, barWidth: 80, selectedWave: {} },
    );
  }

  update({ input }: SceneContext): void {
    this.menu.update(input);
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BG);
    drawTextCentered(screen, 70, 'HELLO, AGE!', ACCENT);
    drawTextCentered(screen, 84, 'Another Game Engine', DIM);
    this.menu.draw(screen, 130);
    drawTextCentered(screen, SCREEN_HEIGHT - 20, this.resources.hints.menu, DIM);
  }
}

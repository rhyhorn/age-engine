import {
  Button,
  SCREEN_HEIGHT,
  drawTextCentered,
  slideRight,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { BG, DIM, FG } from './palette.ts';
import { TitleScene } from './TitleScene.ts';

export class PlayScene implements Scene {
  update({ input, scenes }: SceneContext): void {
    if (input.isPressed(Button.B)) scenes.switchTo(new TitleScene(), slideRight());
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BG);
    drawTextCentered(screen, 100, 'GAME SCENE', FG);
    drawTextCentered(screen, 114, 'Nothing here yet', DIM);
    drawTextCentered(screen, SCREEN_HEIGHT - 20, 'X - BACK', DIM);
  }
}

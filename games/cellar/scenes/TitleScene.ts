import { Button, drawTextCentered, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { HUD_BG, TEXT, TEXT_DIM } from '../palette.ts';
import { PlayScene } from './PlayScene.ts';

export class TitleScene implements Scene {
  update({ input, scenes, tick }: SceneContext): void {
    // Зерно — тик нажатия: каждый забег получает свою карту.
    if (input.isPressed(Button.A) || input.isPressed(Button.Start)) scenes.switchTo(new PlayScene(tick));
  }

  draw(screen: FrameBuffer): void {
    screen.clear(HUD_BG);
    drawTextCentered(screen, 90, 'CELLAR', TEXT);
    drawTextCentered(screen, 130, 'ARROWS - MOVE   A B X Y - SHOOT', TEXT_DIM);
    drawTextCentered(screen, 150, 'PRESS A', TEXT);
  }
}

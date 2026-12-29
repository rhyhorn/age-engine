import { Button, drawTextCentered, type FrameBuffer, type Scene, type SceneContext } from 'age';
import type { Hints } from '../ui/hints.ts';
import { HUD_BG, TEXT, TEXT_DIM } from '../palette.ts';
import { PlayScene } from './play/PlayScene.ts';

export class TitleScene implements Scene {
  private readonly hints: Hints;

  constructor(hints: Hints) {
    this.hints = hints;
  }

  update({ input, scenes, tick }: SceneContext): void {
    // Зерно — тик нажатия: каждый забег получает свою карту.
    if (input.isPressed(Button.A) || input.isPressed(Button.Start)) scenes.switchTo(new PlayScene(this.hints, tick));
  }

  draw(screen: FrameBuffer): void {
    screen.clear(HUD_BG);
    drawTextCentered(screen, 90, 'CELLAR', TEXT);
    drawTextCentered(screen, 130, this.hints.controls, TEXT_DIM);
    drawTextCentered(screen, 150, this.hints.start, TEXT);
  }
}

import { Button, drawPanel, drawTextCentered, randomSeed, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { ACCENT, BG, FRAME } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { drawGame } from '../ui/wellView.ts';
import { Well } from '../rules/well.ts';
import { GameOverScene } from './GameOverScene.ts';

const MOVE_REPEAT_DELAY = 10;
const MOVE_REPEAT_INTERVAL = 3;

export class PlayScene implements Scene {
  private readonly well = new Well(randomSeed());
  private paused = false;
  private readonly resources: Resources;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  update({ input, scenes }: SceneContext): void {
    if (input.isPressed(Button.Start)) this.paused = !this.paused;
    if (this.paused) return;

    const well = this.well;
    if (well.isClearing) {
      well.update(false);
      return;
    }
    if (input.isRepeated(Button.Left, MOVE_REPEAT_DELAY, MOVE_REPEAT_INTERVAL)) well.move(-1);
    if (input.isRepeated(Button.Right, MOVE_REPEAT_DELAY, MOVE_REPEAT_INTERVAL)) well.move(1);
    if (input.isPressed(Button.A)) well.rotate(1);
    if (input.isPressed(Button.B)) well.rotate(-1);
    if (input.isPressed(Button.Up)) well.hardDrop();
    else well.update(input.isDown(Button.Down));

    if (well.isOver) scenes.switchTo(new GameOverScene(well, this.resources));
  }

  draw(screen: FrameBuffer): void {
    drawGame(screen, this.well, this.resources.hints);
    if (this.paused) {
      drawPanel(screen, 110, 104, 100, 30, { borders: [FRAME], fill: BG });
      drawTextCentered(screen, 115, 'PAUSED', ACCENT);
    }
  }
}

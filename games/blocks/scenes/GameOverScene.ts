import {
  Button,
  TICKS_PER_SECOND,
  blink,
  drawPanel,
  drawTextCentered,
  type FrameBuffer,
  type RichText,
  type Scene,
  type SceneContext,
} from 'age';
import { ACCENT, BG, DIM, FG, FRAME } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { drawGame } from '../ui/wellView.ts';
import type { Well } from '../rules/well.ts';
import { PlayScene } from './PlayScene.ts';

/** Пауза перед тем, как экран примет нажатие: кнопку, которой роняли фигуру, могут жать по инерции. */
const INPUT_DELAY = TICKS_PER_SECOND / 2;

export class GameOverScene implements Scene {
  private readonly well: Well;
  private readonly resources: Resources;
  private readonly scoreLine: RichText;
  private ticks = 0;

  constructor(well: Well, resources: Resources) {
    this.well = well;
    this.resources = resources;
    this.scoreLine = [{ text: 'SCORE ' }, { text: String(well.score), color: ACCENT }];
  }

  update({ input, scenes }: SceneContext): void {
    this.ticks++;
    if (this.ticks < INPUT_DELAY) return;
    if (input.isPressed(Button.Start) || input.isPressed(Button.A)) scenes.switchTo(new PlayScene(this.resources));
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    drawGame(screen, this.well, this.resources.hints);
    drawPanel(screen, 90, 80, 140, 72, { borders: [FRAME, BG, FRAME], fill: BG });
    drawTextCentered(screen, 92, 'GAME OVER', ACCENT);
    drawTextCentered(screen, 110, this.scoreLine, FG);
    if (this.ticks >= INPUT_DELAY && blink(tick, TICKS_PER_SECOND / 2)) drawTextCentered(screen, 132, this.resources.hints.pressStart, DIM);
  }
}

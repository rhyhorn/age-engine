import {
  blink,
  Button,
  drawPanel,
  drawText,
  drawTextCentered,
  measureText,
  SCREEN_WIDTH,
  slideLeft,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { BACKGROUND, DEATH_TITLE, GOLD_TEXT, TEXT_DIM, TEXT_LIGHT, VICTORY_TITLE } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { SIDEBAR } from '../hud/rightSidebar.ts';
import { FINAL_LEVEL, Run } from '../run/run.ts';
import { createRoomScene } from '../run/rooms.ts';

export type RunResult = 'victory' | 'defeat';

/** Конец забега: победа или поражение, докуда дошёл герой и сколько собрал золота. */
export class EndScene implements Scene {
  private ticks = 0;

  constructor(
    private readonly resources: Resources,
    private readonly run: Run,
    private readonly result: RunResult,
  ) {}

  update({ input, scenes }: SceneContext): void {
    this.ticks++;
    if (input.isPressed(Button.A) || input.isPressed(Button.Start)) {
      scenes.switchTo(createRoomScene(this.resources, new Run()), slideLeft());
    }
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BACKGROUND);
    drawPanel(screen, 70, 36, SCREEN_WIDTH - 140, 168, SIDEBAR);
    const isVictory = this.result === 'victory';
    // Победитель стоит, погибший лежит.
    const { hero } = this.resources;
    const heroX = Math.floor((SCREEN_WIDTH - hero.width) / 2);
    if (isVictory) screen.drawSprite(hero, heroX, 48);
    else screen.drawSpriteTransformed(hero, SCREEN_WIDTH / 2, 60, { angle: -90, pivotX: hero.width / 2, pivotY: hero.height / 2 });
    drawTextCentered(screen, 72, isVictory ? 'YOU WIN' : 'GAME OVER', isVictory ? VICTORY_TITLE : DEATH_TITLE);

    const level = isVictory ? 'ALL LEVELS CLEARED' : `FELL ON LEVEL ${this.run.level}/${FINAL_LEVEL}`;
    drawTextCentered(screen, 100, level, TEXT_LIGHT);

    const { coin } = this.resources.icons;
    const gold = String(this.run.hero.gold);
    const width = coin.width + 3 + measureText(gold).width;
    const x = Math.floor((SCREEN_WIDTH - width) / 2);
    screen.drawSprite(coin, x, 116);
    drawText(screen, x + coin.width + 3, 115, gold, GOLD_TEXT);

    if (blink(this.ticks, 30)) drawTextCentered(screen, 160, 'A - NEW RUN', TEXT_DIM);
  }
}

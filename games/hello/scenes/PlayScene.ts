import {
  Button,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  Sprite,
  drawTextCentered,
  slideRight,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { HERO_IMAGE } from '../assetPaths.ts';
import { BG, DIM } from '../palette.ts';
import { TitleScene } from './TitleScene.ts';

const HERO_SPEED = 2;

export class PlayScene implements Scene {
  private hero!: Sprite;
  private x = 0;
  private y = 0;

  enter({ assets }: SceneContext): void {
    this.hero = new Sprite(assets.image(HERO_IMAGE));
    this.x = Math.floor((SCREEN_WIDTH - this.hero.width) / 2);
    this.y = Math.floor((SCREEN_HEIGHT - this.hero.height) / 2);
  }

  update({ input, scenes }: SceneContext): void {
    if (input.isPressed(Button.B)) {
      scenes.switchTo(new TitleScene(), slideRight());
      return;
    }
    if (input.isDown(Button.Left)) this.x -= HERO_SPEED;
    if (input.isDown(Button.Right)) this.x += HERO_SPEED;
    if (input.isDown(Button.Up)) this.y -= HERO_SPEED;
    if (input.isDown(Button.Down)) this.y += HERO_SPEED;
    this.x = Math.min(Math.max(this.x, 0), SCREEN_WIDTH - this.hero.width);
    this.y = Math.min(Math.max(this.y, 0), SCREEN_HEIGHT - this.hero.height);
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BG);
    screen.drawSprite(this.hero, this.x, this.y);
    drawTextCentered(screen, SCREEN_HEIGHT - 20, 'ARROWS - MOVE, X - BACK', DIM);
  }
}

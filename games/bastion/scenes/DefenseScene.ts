import { drawTextCentered, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { createBackground } from '../defense/background.ts';
import { Cannon } from '../defense/Cannon.ts';
import { Enemies } from '../defense/Enemies.ts';
import { TEXT_DIM } from '../palette.ts';
import type { Resources } from '../resources.ts';

const HINT_Y = 227;

/** Оборона базы: пушка на куполе против летунов. */
export class DefenseScene implements Scene {
  private readonly resources: Resources;
  private readonly background = createBackground();
  private readonly cannon = new Cannon();
  private readonly enemies = new Enemies();

  constructor(resources: Resources) {
    this.resources = resources;
  }

  update({ input }: SceneContext): void {
    this.cannon.update(input);
    this.enemies.update(this.cannon.beam);
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    screen.blit(this.background, 0, 0);
    this.cannon.draw(screen, this.resources, tick);
    this.enemies.draw(screen, this.resources);
    drawTextCentered(screen, HINT_Y, 'LEFT/RIGHT - MOVE   HOLD A - FIRE', TEXT_DIM);
  }
}

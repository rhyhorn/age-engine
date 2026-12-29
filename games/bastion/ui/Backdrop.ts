import { FrameBuffer, type Scene, type SceneContext } from 'age';
import { DARKNESS } from '../palette.ts';

/** Насколько темнеет игра под меню: 0 — как есть, 1 — полная темнота. */
const SHADE = 0.6;

/**
 * Затемнённый кадр остановленной игры — фон для меню. Игра под меню стоит,
 * поэтому кадр готовится один раз: затемнять каждый кадр дорого.
 */
export class Backdrop {
  private readonly game: Scene;
  private image: FrameBuffer | null = null;

  constructor(game: Scene) {
    this.game = game;
  }

  draw(screen: FrameBuffer, ctx: SceneContext): void {
    this.image ??= this.capture(ctx);
    screen.blit(this.image, 0, 0);
  }

  /** В игре что-то изменилось: снять кадр заново. */
  refresh(): void {
    this.image = null;
  }

  private capture(ctx: SceneContext): FrameBuffer {
    const image = new FrameBuffer();
    this.game.draw(image, ctx);
    image.darken(DARKNESS, SHADE);
    return image;
  }
}

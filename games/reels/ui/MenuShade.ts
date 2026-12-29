import { drawTextRight, FrameBuffer } from 'age';
import { HINT, OUTLINE } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { drawFieldFrame } from './cabinet.ts';
import { HINT_RIGHT, HINT_Y } from './layout.ts';

/** Насколько темнеет игра под меню: 0 — как есть, 1 — полная темнота. */
const SHADE = 0.65;

/**
 * Затемнённая игра под инвентарём и меню паузы. Игра под ними стоит, поэтому кадр снимается один
 * раз при открытии: затемнять каждый кадр дорого.
 */
export class MenuShade {
  private image: FrameBuffer | null = null;

  /** `drawGame` рисует то, что останется под меню. Ярким остаётся только то, что относится к самому меню. */
  draw(screen: FrameBuffer, { hints }: Resources, drawGame: (image: FrameBuffer) => void): void {
    if (!this.image) {
      this.image = new FrameBuffer();
      drawGame(this.image);
      this.image.darken(OUTLINE, SHADE);
    }
    screen.blit(this.image, 0, 0);
    drawFieldFrame(screen);
    drawTextRight(screen, HINT_RIGHT, HINT_Y, hints.close, HINT);
  }

  /** Меню закрыто: в следующий раз кадр снимется заново. */
  clear(): void {
    this.image = null;
  }
}

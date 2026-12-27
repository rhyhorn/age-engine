import { Button, ButtonHold, drawTextCentered, SCREEN_WIDTH, type FrameBuffer, type Input } from 'age';
import { GHOST, HINT, REEL_SLOT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { FIELD_HEIGHT, FIELD_Y } from './layout.ts';

/** Ниже самой высокой подсказки о символе. */
const LABEL_Y = FIELD_Y + FIELD_HEIGHT - 20;
const BAR_WIDTH = 72;
const BAR_X = (SCREEN_WIDTH - BAR_WIDTH) / 2;
const BAR_Y = LABEL_Y + 13;
const BAR_HEIGHT = 3;

/** Пропуск выбора: B надо держать, чтобы не потерять символ случайным нажатием. */
export class SkipHold {
  private readonly hold = new ButtonHold(Button.B);

  /** true — кнопку додержали. */
  update(input: Input): boolean {
    return this.hold.update(input);
  }

  draw(screen: FrameBuffer, { hints }: Resources): void {
    drawTextCentered(screen, LABEL_Y, hints.skip, HINT);
    screen.fillRect(BAR_X, BAR_Y, BAR_WIDTH, BAR_HEIGHT, REEL_SLOT);
    screen.fillRect(BAR_X, BAR_Y, Math.round(BAR_WIDTH * this.hold.progress), BAR_HEIGHT, GHOST);
  }
}

import { Button, ButtonHold, drawText, measureText, SCREEN_WIDTH, type FrameBuffer, type Input } from 'age';
import { GHOST, HINT, REEL_SLOT } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { FIELD_HEIGHT, FIELD_Y } from '../../ui/layout.ts';

/** Ниже самой высокой подсказки о символе. */
export const LABEL_Y = FIELD_Y + FIELD_HEIGHT - 20;
const BAR_WIDTH = 72;
const BAR_Y = LABEL_Y + 13;
const BAR_HEIGHT = 3;

/** Пропуск выбора: B надо держать, чтобы не потерять символ случайным нажатием. */
export class SkipHold {
  private readonly hold = new ButtonHold(Button.B);

  /** true — кнопку додержали. */
  update(input: Input): boolean {
    return this.hold.update(input);
  }

  /** `centerX` — середина подсказки: рядом может стоять другая. */
  draw(screen: FrameBuffer, { hints }: Resources, centerX = SCREEN_WIDTH / 2): void {
    const barX = centerX - BAR_WIDTH / 2;
    drawText(screen, centerX - Math.ceil(measureText(hints.skip).width / 2), LABEL_Y, hints.skip, HINT);
    screen.fillRect(barX, BAR_Y, BAR_WIDTH, BAR_HEIGHT, REEL_SLOT);
    screen.fillRect(barX, BAR_Y, Math.round(BAR_WIDTH * this.hold.progress), BAR_HEIGHT, GHOST);
  }
}

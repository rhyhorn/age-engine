import { drawPanel, type ButtonMask, type FrameBuffer, type Input, type Rect } from 'age';
import { GAUGE, GAUGE_FILL } from '../palette.ts';

/** Сколько держать кнопку, чтобы действие сработало: 0,75 секунды. */
const HOLD_TICKS = 45;

/** Действие по удержанию кнопки и шкала, сколько ещё держать. Отпустил раньше — всё сначала. */
export class HoldGauge {
  private readonly button: ButtonMask;
  private ticks = 0;

  constructor(button: ButtonMask) {
    this.button = button;
  }

  get isHolding(): boolean {
    return this.ticks > 0;
  }

  /** true — кнопку додержали до конца. Отсчёт начинается только с нового нажатия. */
  update(input: Input): boolean {
    const isCounting = input.isPressed(this.button) || (this.isHolding && input.isDown(this.button));
    this.ticks = isCounting ? this.ticks + 1 : 0;
    if (this.ticks < HOLD_TICKS) return false;
    this.ticks = 0;
    return true;
  }

  draw(screen: FrameBuffer, { x, y, width, height }: Rect): void {
    drawPanel(screen, x, y, width, height, GAUGE);
    const border = GAUGE.borders.length;
    const filled = Math.round(((width - border * 2) * this.ticks) / HOLD_TICKS);
    screen.fillRect(x + border, y + border, filled, height - border * 2, GAUGE_FILL);
  }
}

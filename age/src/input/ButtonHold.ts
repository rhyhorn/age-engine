import type { ButtonMask, Input } from './InputState.ts';

/** Сколько держать кнопку, если не задано иное: 0,75 секунды. */
export const DEFAULT_HOLD_TICKS = 45;

/**
 * Действие по удержанию кнопки: отпустил раньше срока — всё сначала. Отсчёт начинается только с нового
 * нажатия: кнопка, которую зажали, пока действие было недоступно, или не отпустили после него, не считается.
 */
export class ButtonHold {
  readonly button: ButtonMask;
  readonly duration: number;
  private ticks = 0;

  constructor(button: ButtonMask, duration = DEFAULT_HOLD_TICKS) {
    if (duration < 1) throw new Error(`ButtonHold: длительность ${duration}`);
    this.button = button;
    this.duration = duration;
  }

  get isHolding(): boolean {
    return this.ticks > 0;
  }

  /** Какую долю срока уже держат: от 0 до 1. */
  get progress(): number {
    return this.ticks / this.duration;
  }

  /** true — кнопку додержали. Пока `isAllowed` — false, удержание не идёт, а начатое сбрасывается. */
  update(input: Input, isAllowed = true): boolean {
    const isCounting = input.isPressed(this.button) || (this.isHolding && input.isDown(this.button));
    this.ticks = isAllowed && isCounting ? this.ticks + 1 : 0;
    if (this.ticks < this.duration) return false;
    this.ticks = 0;
    return true;
  }
}

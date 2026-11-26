/** Кнопки контроллера консоли (битовая маска). */
export const Button = {
  Up: 1 << 0,
  Down: 1 << 1,
  Left: 1 << 2,
  Right: 1 << 3,
  A: 1 << 4,
  B: 1 << 5,
  Start: 1 << 6,
  Select: 1 << 7,
} as const;

export type ButtonMask = number;

/** Снимок состояния ввода, который платформа отдаёт раз в шаг. */
export interface InputState {
  /** Нажатые сейчас кнопки. */
  readonly buttons: ButtonMask;
  // Системная клавиша платформы, а не кнопка консоли: игре не видна.
  readonly toggleDebug?: boolean;
}

/** Обёртка для игр: удержание и нажатие в этом шаге. */
export class Input {
  private current: ButtonMask = 0;
  private previous: ButtonMask = 0;

  /** Вызывается движком один раз за шаг логики. */
  update(state: InputState): void {
    this.previous = this.current;
    this.current = state.buttons;
  }

  isDown(button: ButtonMask): boolean {
    return (this.current & button) !== 0;
  }

  isPressed(button: ButtonMask): boolean {
    return (this.current & button) !== 0 && (this.previous & button) === 0;
  }
}

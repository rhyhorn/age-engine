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
  /** Левый плечевой (бампер). */
  L: 1 << 8,
  /** Правый плечевой (бампер). */
  R: 1 << 9,
  /** Левая кнопка ромба (Xbox **X**). */
  X: 1 << 10,
  /** Верхняя кнопка ромба (Xbox **Y**). */
  Y: 1 << 11,
} as const;

export type ButtonMask = number;

export type DpadDirection = 'up' | 'down' | 'left' | 'right';

/** Направление крестовины: кнопка, имя и шаг по сетке (y растёт вниз). */
export interface DpadEntry {
  readonly button: ButtonMask;
  readonly direction: DpadDirection;
  readonly dx: number;
  readonly dy: number;
}

/** Четыре направления крестовины в порядке вверх, вниз, влево, вправо. */
export const DPAD: readonly DpadEntry[] = [
  { button: Button.Up, direction: 'up', dx: 0, dy: -1 },
  { button: Button.Down, direction: 'down', dx: 0, dy: 1 },
  { button: Button.Left, direction: 'left', dx: -1, dy: 0 },
  { button: Button.Right, direction: 'right', dx: 1, dy: 0 },
];

/** Множитель скорости по каждой оси при движении наискосок: 1/√2. */
export const DIAGONAL = Math.SQRT1_2;

/** Снимок состояния ввода, который платформа отдаёт раз в шаг. */
export interface InputState {
  /** Нажатые сейчас кнопки. */
  readonly buttons: ButtonMask;
  // Системная клавиша платформы, а не кнопка консоли: игре не видна.
  readonly toggleDebug?: boolean;
}

export const REPEAT_DELAY = 15;
export const REPEAT_INTERVAL = 6;

const ALL_BUTTONS: readonly ButtonMask[] = Object.values(Button);

/** Обёртка для игр: удержание и нажатие в этом шаге. */
export class Input {
  private current: ButtonMask = 0;
  private previous: ButtonMask = 0;
  private readonly heldCounts = new Map<ButtonMask, number>(ALL_BUTTONS.map((b) => [b, 0]));

  /** Вызывается движком один раз за шаг логики. */
  update(state: InputState): void {
    this.previous = this.current;
    this.current = state.buttons;
    for (const button of ALL_BUTTONS) {
      this.heldCounts.set(button, this.isDown(button) ? this.heldCounts.get(button)! + 1 : 0);
    }
  }

  isRepeated(button: ButtonMask, delay = REPEAT_DELAY, interval = REPEAT_INTERVAL): boolean {
    const held = this.heldCounts.get(button) ?? 0;
    if (held === 1) return true;
    return held > delay && (held - delay - 1) % interval === 0;
  }

  heldTicks(button: ButtonMask): number {
    return this.heldCounts.get(button) ?? 0;
  }

  isDown(button: ButtonMask): boolean {
    return (this.current & button) !== 0;
  }

  /** Направление по паре кнопок: -1, 1 или 0, если не нажата ни одна или нажаты обе. */
  axis(negative: ButtonMask, positive: ButtonMask): number {
    return Number(this.isDown(positive)) - Number(this.isDown(negative));
  }

  isPressed(button: ButtonMask): boolean {
    return (this.current & button) !== 0 && (this.previous & button) === 0;
  }
}

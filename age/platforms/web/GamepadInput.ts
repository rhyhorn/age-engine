import { Button, type ButtonMask } from "age";

// Индексы кнопок в «standard»-раскладке Gamepad API (Xbox/PlayStation-совместимые).
const BUTTON_MAP: readonly (readonly [index: number, button: ButtonMask])[] = [
  [12, Button.Up],
  [13, Button.Down],
  [14, Button.Left],
  [15, Button.Right],
  [0, Button.A],
  [1, Button.B],
  [9, Button.Start],
  [8, Button.Select],
];

// Стик считается наклонённым только дальше половины хода, иначе дребезг у
// центра даёт ложные нажатия.
const STICK_DEADZONE = 0.5;

export function readGamepads(): ButtonMask {
  let buttons: ButtonMask = 0;
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad?.connected) continue;

    for (const [index, button] of BUTTON_MAP) {
      if (pad.buttons[index]?.pressed) buttons |= button;
    }

    const x = pad.axes[0] ?? 0;
    const y = pad.axes[1] ?? 0;
    if (x < -STICK_DEADZONE) buttons |= Button.Left;
    if (x > STICK_DEADZONE) buttons |= Button.Right;
    if (y < -STICK_DEADZONE) buttons |= Button.Up;
    if (y > STICK_DEADZONE) buttons |= Button.Down;
  }
  return buttons;
}

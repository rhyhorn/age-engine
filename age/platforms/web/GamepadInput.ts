import { Button, type ButtonMask } from "age";
import { GAMEPAD_BINDINGS, type ButtonName } from "./bindings.ts";

const BINDINGS = Object.entries(GAMEPAD_BINDINGS) as [ButtonName, readonly number[]][];

// Стик считается наклонённым только дальше половины хода, иначе дребезг у
// центра даёт ложные нажатия.
const STICK_DEADZONE = 0.5;

export function readGamepads(): ButtonMask {
  let buttons: ButtonMask = 0;
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad?.connected) continue;

    for (const [name, indices] of BINDINGS) {
      if (indices.some((index) => pad.buttons[index]?.pressed)) buttons |= Button[name];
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

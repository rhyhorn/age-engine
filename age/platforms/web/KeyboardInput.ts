import { Button, type ButtonMask } from "age";
import { KEYBOARD_BINDINGS, type ButtonName } from "./bindings.ts";

const DEBUG_KEY = "F3";

// Обратная таблица «клавиша → кнопки»: одна клавиша тоже может нажимать несколько кнопок.
const KEY_BUTTONS = new Map<string, ButtonMask>();
for (const [name, codes] of Object.entries(KEYBOARD_BINDINGS) as [ButtonName, readonly string[]][]) {
  for (const code of codes) KEY_BUTTONS.set(code, (KEY_BUTTONS.get(code) ?? 0) | Button[name]);
}

export class KeyboardInput {
  // Удержание хранится по клавишам, а не по кнопкам: если на кнопке две
  // клавиши, отпускание одной не должно отпускать кнопку, пока держат другую.
  private readonly heldKeys = new Set<string>();
  // Короткое нажатие между двумя опросами иначе потерялось бы.
  private pressedSinceRead: ButtonMask = 0;
  private debugToggleRequested = false;

  constructor() {
    window.addEventListener("keydown", (e) => this.onKey(e, true));
    window.addEventListener("keyup", (e) => this.onKey(e, false));
    window.addEventListener("blur", () => {
      this.heldKeys.clear();
      this.pressedSinceRead = 0;
    });
  }

  read(): { buttons: ButtonMask; toggleDebug: boolean } {
    let held: ButtonMask = 0;
    for (const code of this.heldKeys) held |= KEY_BUTTONS.get(code)!;
    const state = { buttons: held | this.pressedSinceRead, toggleDebug: this.debugToggleRequested };
    this.pressedSinceRead = 0;
    this.debugToggleRequested = false;
    return state;
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (e.code === DEBUG_KEY) {
      e.preventDefault();
      if (down && !e.repeat) this.debugToggleRequested = true;
      return;
    }
    const buttons = KEY_BUTTONS.get(e.code);
    if (buttons === undefined) return;
    // Иначе пробел прокручивает страницу, а стрелки двигают её.
    e.preventDefault();
    if (down) {
      this.heldKeys.add(e.code);
      this.pressedSinceRead |= buttons;
    } else {
      this.heldKeys.delete(e.code);
    }
  }
}

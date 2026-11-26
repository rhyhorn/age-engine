import { Button, type ButtonMask } from "age";

const KEY_MAP: Record<string, ButtonMask> = {
  ArrowUp: Button.Up,
  ArrowDown: Button.Down,
  ArrowLeft: Button.Left,
  ArrowRight: Button.Right,
  KeyZ: Button.A,
  KeyX: Button.B,
  Enter: Button.Start,
  ShiftRight: Button.Select,
};

const DEBUG_KEY = "F3";

export class KeyboardInput {
  private held: ButtonMask = 0;
  // Короткое нажатие между двумя опросами иначе потерялось бы.
  private pressedSinceRead: ButtonMask = 0;
  private debugToggleRequested = false;

  constructor() {
    window.addEventListener("keydown", (e) => this.onKey(e, true));
    window.addEventListener("keyup", (e) => this.onKey(e, false));
    window.addEventListener("blur", () => {
      this.held = 0;
      this.pressedSinceRead = 0;
    });
  }

  read(): { buttons: ButtonMask; toggleDebug: boolean } {
    const state = { buttons: this.held | this.pressedSinceRead, toggleDebug: this.debugToggleRequested };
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
    const button = KEY_MAP[e.code];
    if (button === undefined) return;
    e.preventDefault();
    if (down) {
      this.held |= button;
      this.pressedSinceRead |= button;
    } else {
      this.held &= ~button;
    }
  }
}

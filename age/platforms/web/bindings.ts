import { Button } from "age";

export type ButtonName = keyof typeof Button;

/**
 * Раскладка: какие клавиши (KeyboardEvent.code) нажимают каждую кнопку
 * консоли. На одну кнопку можно повесить сколько угодно клавиш; кнопка
 * нажата, пока нажата хотя бы одна из них.
 */
export const KEYBOARD_BINDINGS: Readonly<Record<ButtonName, readonly string[]>> = {
  Up: ["ArrowUp", "KeyW"],
  Down: ["ArrowDown", "KeyS"],
  Left: ["ArrowLeft", "KeyA"],
  Right: ["ArrowRight", "KeyD"],
  A: ["KeyZ", "Space"],
  B: ["KeyX"],
  Start: ["Enter"],
  Select: ["ShiftRight"],
  L: ["KeyQ"],
  R: ["KeyE"],
  X: ["KeyC"],
  Y: ["KeyV", "KeyY"],
};

/** То же для геймпада: индексы кнопок в «standard»-раскладке Gamepad API (Xbox/PlayStation-совместимые). */
export const GAMEPAD_BINDINGS: Readonly<Record<ButtonName, readonly number[]>> = {
  Up: [12],
  Down: [13],
  Left: [14],
  Right: [15],
  A: [0],
  B: [1],
  Start: [9],
  Select: [8],
  L: [4, 6],
  R: [5, 7],
  X: [2],
  Y: [3],
};

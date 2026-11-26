// Публичный API движка AGE. Игры импортируют только отсюда: `import ... from "age"`.
export { runGame, TICKS_PER_SECOND } from "./core/Engine.ts";
export type { Game, GameContext } from "./core/Game.ts";
export { FrameBuffer } from "./graphics/FrameBuffer.ts";
export { rgb, rgba, type Color } from "./graphics/color.ts";
export { SCREEN_WIDTH, SCREEN_HEIGHT } from "./graphics/screen.ts";
export { drawText, measureText } from "./graphics/text.ts";
export { CHAR_ADVANCE, LINE_HEIGHT } from "./graphics/font.ts";
export { Button, Input, type ButtonMask, type InputState } from "./input/InputState.ts";
export type { Platform } from "./platform/Platform.ts";

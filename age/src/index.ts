// Публичный API движка AGE. Игры импортируют только отсюда: `import ... from "age"`.
export { runGame, TICKS_PER_SECOND, type RunOptions } from "./core/Engine.ts";
export type { Game, GameContext, GameFactory } from "./core/Game.ts";
export { SceneManager, type Scene, type SceneContext } from "./core/Scene.ts";
export {
  DEFAULT_TRANSITION_DURATION,
  slideLeft,
  slideRight,
  type Transition,
} from "./core/Transition.ts";
export { Tween, lerp } from "./animation/Tween.ts";
export { blink } from "./animation/blink.ts";
export { SpriteAnimator, type SpriteAnimation } from "./animation/SpriteAnimation.ts";
export {
  CounterEffect,
  DEFAULT_COUNTER_EFFECT_OPTIONS,
  type CounterChange,
  type CounterEffectOptions,
} from "./animation/CounterEffect.ts";
export {
  easeInOutQuad,
  easeInQuad,
  easeOutCubic,
  easeOutQuad,
  linear,
  type Easing,
} from "./animation/easing.ts";
export { Assets } from "./assets/Assets.ts";
export { FrameBuffer } from "./graphics/FrameBuffer.ts";
export type { Bitmap } from "./graphics/Bitmap.ts";
export { Sprite, spriteSheet, type SpriteRegion } from "./graphics/Sprite.ts";
export type { SpriteTransform } from "./graphics/transform.ts";
export { rgb, rgba, type Color } from "./graphics/color.ts";
export { SCREEN_WIDTH, SCREEN_HEIGHT } from "./graphics/screen.ts";
export {
  drawText,
  drawTextCentered,
  measureText,
  wrapText,
  type RichText,
  type TextContent,
  type TextSpan,
} from "./graphics/text.ts";
export { richText, type RichTextNames } from "./graphics/richText.ts";
export { CHAR_ADVANCE, GLYPH_HEIGHT, LINE_HEIGHT } from "./graphics/font.ts";
export {
  Button,
  Input,
  REPEAT_DELAY,
  REPEAT_INTERVAL,
  type ButtonMask,
  type InputState,
} from "./input/InputState.ts";
export type { Platform } from "./platform/Platform.ts";
export type { Rasterizer } from "./graphics/Rasterizer.ts";
export { Menu, DEFAULT_MENU_STYLE, type MenuItem, type MenuStyle } from "./ui/Menu.ts";
export { drawPanel, type PanelStyle } from "./ui/Panel.ts";
export { GridLayout, type GridLayoutOptions } from "./ui/GridLayout.ts";
export { Random } from "./math/Random.ts";
export { clamp } from "./math/clamp.ts";
export type { Point } from "./math/Point.ts";

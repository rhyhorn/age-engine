// Публичный API движка AGE. Игры импортируют только отсюда: `import ... from "age"`.
export { runGame, TICKS_PER_SECOND, type RunOptions } from "./core/Engine.ts";
export type { Game, GameContext, GameFactory } from "./core/Game.ts";
export { DEFAULT_LOADING_STYLE, type LoadingStyle } from "./core/LoadingScreen.ts";
export type { Save } from "./core/Save.ts";
export { SceneManager, type Scene, type SceneContext } from "./core/Scene.ts";
export {
  DEFAULT_TRANSITION_DURATION,
  slideLeft,
  slideRight,
  type Transition,
} from "./core/Transition.ts";
export { Tween, lerp, lerpPoint } from "./animation/Tween.ts";
export { blink, pingPong } from "./animation/blink.ts";
export { animationFrame, frameSequence, SpriteAnimator, type SpriteAnimation } from "./animation/SpriteAnimation.ts";
export { SpriteFlights, type SpriteFlight } from "./animation/SpriteFlights.ts";
export {
  CounterEffect,
  DEFAULT_COUNTER_EFFECT_OPTIONS,
  type CounterChange,
  type CounterEffectOptions,
} from "./animation/CounterEffect.ts";
export {
  arc,
  easeInOutQuad,
  easeInQuad,
  easeOutCubic,
  easeOutQuad,
  linear,
  type Easing,
} from "./animation/easing.ts";
export { MAX_VOICES, type PlayOptions, type SoundPlayer } from "./audio/AudioMixer.ts";
export { SAMPLE_RATE, Sound } from "./audio/Sound.ts";
export { synthesize, type Tone, type Wave } from "./audio/synthesize.ts";
export { stories, type Story, type StorySet } from "./stories/stories.ts";
export { Assets } from "./assets/Assets.ts";
export { FrameBuffer } from "./graphics/FrameBuffer.ts";
export { Camera, type CameraOptions, type WorldRect } from "./graphics/Camera.ts";
export type { Bitmap } from "./graphics/Bitmap.ts";
export { Sprite, namedSprites, spriteSheet, type SpriteRegion } from "./graphics/Sprite.ts";
export type { SpriteTransform } from "./graphics/transform.ts";
export { mixColor, rgb, rgba, type Color } from "./graphics/color.ts";
export { SCREEN_WIDTH, SCREEN_HEIGHT } from "./graphics/screen.ts";
export {
  drawText,
  drawTextCentered,
  drawTextRight,
  measureText,
  wrapText,
  type RichText,
  type TextContent,
  type TextSpan,
} from "./graphics/text.ts";
export { DEFAULT_TEXT_WAVE, drawTextWave, type TextWave } from "./graphics/textWave.ts";
export { richText, type RichTextNames } from "./graphics/richText.ts";
export { CHAR_ADVANCE, GLYPH_HEIGHT, LINE_HEIGHT } from "./graphics/font.ts";
export { SMALL_CHAR_ADVANCE, SMALL_GLYPH_HEIGHT, SMALL_GLYPH_WIDTH, SmallFont } from "./graphics/SmallFont.ts";
export {
  Button,
  DIAGONAL,
  DPAD,
  Input,
  REPEAT_DELAY,
  REPEAT_INTERVAL,
  type ButtonMask,
  type DpadDirection,
  type DpadEntry,
  type InputState,
} from "./input/InputState.ts";
export { ButtonHold, DEFAULT_HOLD_TICKS } from "./input/ButtonHold.ts";
export type { Platform } from "./platform/Platform.ts";
export type { Rasterizer } from "./graphics/Rasterizer.ts";
export { Menu, DEFAULT_MENU_STYLE, type MenuItem, type MenuStyle } from "./ui/Menu.ts";
export { drawCorners, drawPanel, type CornersStyle, type PanelStyle } from "./ui/Panel.ts";
export { drawGauge, type GaugeStyle } from "./ui/Gauge.ts";
export { drawCounter, type CounterStyle } from "./ui/Counter.ts";
export {
  BUTTON_ICON_SIZE,
  buttonIcons,
  type ButtonIconName,
  type ButtonIcons,
  type ButtonIconStyle,
} from "./ui/ButtonIcon.ts";
export { drawScrollBar, type ScrollBarStyle } from "./ui/ScrollBar.ts";
export { ScrollWindow, type ScrollWindowOptions } from "./ui/ScrollWindow.ts";
export { GridLayout, type GridLayoutOptions } from "./ui/GridLayout.ts";
export { Random, randomSeed } from "./math/Random.ts";
export { clamp } from "./math/clamp.ts";
export { wrap } from "./math/wrap.ts";
export type { Point } from "./math/Point.ts";
export { contains, overlaps, type Rect } from "./math/Rect.ts";
export { directionTo, distance } from "./math/vector.ts";

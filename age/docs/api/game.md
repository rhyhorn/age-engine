# Game and game loop

## `GameFactory`

The default export of a game module (`games/<name>/main.ts`) is a **function**
that creates a `Game` object (`type GameFactory = () => Game`). The engine
calls it every time the game is launched.

```ts
import { type Game } from 'age';

export default function createGame(): Game {
  let score = 0;
  return {
    title: 'My Game',
    update() { score++; },
    draw(screen) { /* ... */ },
  };
}
```

All game state is created inside the factory, not at the top level of the
module. Module variables live as long as the module is loaded and would survive
a game restart (for example, the next run in tests). Keep only constants at the
top level.

## `Game`

```ts
interface Game {
  readonly title: string;
  readonly loadingStyle?: LoadingStyle;
  readonly saveVersion?: number;
  init?(ctx: GameContext): void | Promise<void>;
  update(ctx: GameContext): void;
  draw(screen: FrameBuffer, ctx: GameContext): void;
}
```

| Field    | Description |
|----------|-------------|
| `title`  | The game title. In the browser it becomes the tab title; it is also shown on the [loading screen](#loading-screen), so ASCII only. |
| `loadingStyle` | Optional. Colors of the [loading screen](#loading-screen). |
| `saveVersion` | Optional. The [save version](save.md#version), `1` by default. |
| `init`   | Optional. Called once before the first step. May be `async`: the loop starts when it completes. This is where [assets are loaded](assets.md#loading). |
| `update` | Logic. Called exactly `TICKS_PER_SECOND` times per second, regardless of the display refresh rate. |
| `draw`   | Draws a frame into `screen` ([`FrameBuffer`](graphics.md#framebuffer)). Called once per display frame. |

Game state is kept in factory variables or in fields of the `Game` object; the
engine does not touch it.

If the game has several screens (menu, level, Game Over), it is more convenient
to split it into [scenes](scenes.md).

`draw` must not change the game state: on a fast monitor it is called more
often than `update`, on a slow one less often. The buffer is not cleared
automatically between frames, so `draw` usually starts with
`screen.clear(...)`.

### Loading screen

While `init` is running, the engine itself shows the game title and a loading
bar; you do not have to do anything for this. The bar is the share of images
that are ready out of those requested through [`assets`](assets.md), so request
them all at once (`Promise.all` or `loadImages`) rather than one by one.

The screen appears only if loading takes longer than 0.3 s, and is updated when
the next image is ready. Images loaded after `init` do not bring it up.

To set your own colors, use the `loadingStyle` field; to change only some of
them, start from `DEFAULT_LOADING_STYLE`:

```ts
return {
  title: 'My Game',
  loadingStyle: { ...DEFAULT_LOADING_STYLE, background: NIGHT, title: GOLD },
  // ...
};
```

| `LoadingStyle` field | Description |
|----------------------|-------------|
| `background` | Background. |
| `title` | Title color. |
| `gauge` | Look of the bar: a [`GaugeStyle`](ui.md#drawgauge). |

## `GameContext`

Passed to `init`, `update` and `draw`.

| Field   | Type     | Description |
|---------|----------|-------------|
| `input` | [`Input`](input.md#input-1) | Button state at the current step. |
| `tick`  | `number` | Logic step number since the start of the game, from 0. |
| `assets` | [`Assets`](assets.md) | Loading and getting game assets. |
| `save` | [`Save`](save.md) | Keeps game data between launches. |
| `audio` | [`SoundPlayer`](audio.md#ctxaudio) | Game sounds. |

## `TICKS_PER_SECOND`

The logic rate, `60`. To convert seconds to steps:
`seconds * TICKS_PER_SECOND`.

```ts
const blinkOn = Math.floor(tick / (TICKS_PER_SECOND / 2)) % 2 === 0;
```

## How the loop works

The platform runs the loop (in the browser, `requestAnimationFrame`). On every
display frame the engine:

1. Runs as many `update` steps as the accumulated time requires (1/60 s each).
   If it is more than 5 steps behind (for example, the tab was hidden), the
   extra steps are skipped.
2. Updates `input` before each step.
3. Calls `draw` and hands the buffer to the platform.

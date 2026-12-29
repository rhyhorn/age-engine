# AGE documentation

AGE (Another Game Engine) is an engine for a fictional console with a
320×240 screen. Games are written in TypeScript and import the engine as
`'age'`.

## Contents

- [Getting started](getting-started.md) — how to create and run a game.
- [Game structure](game-structure.md) — the layers every game is split into: `scenes`, `ui`, `rules`, `entities`.
- [Debug mode](debug.md) — FPS, frame time and memory on top of the game (F3).
- API reference:
  - [Game and game loop](api/game.md) — `GameFactory`, `Game`, `GameContext`, `TICKS_PER_SECOND`.
  - [Scenes](api/scenes.md) — `Scene`, `SceneManager`, transitions between screens.
  - [Graphics](api/graphics.md) — the screen, colors, `FrameBuffer`, sprites (including rotation and flipping), `Camera`, text, its alignment and the letter wave (`drawTextWave`).
  - [Animation](api/animation.md) — `Tween`, `lerp`, `lerpPoint`, easing functions, `arc`, `SpriteAnimator`, `frameSequence`, `animationFrame`, `blink`, `pingPong`, `SpriteFlights`, `CounterEffect`.
  - [Assets](api/assets.md) — the `assets/` folder, loading images, `Assets`.
  - [Saving](api/save.md) — `ctx.save`, the data version, when to write.
  - [Sound](api/audio.md) — `ctx.audio`, `synthesize`, `Sound`.
  - [Input](api/input.md) — console buttons, `DPAD`, `DIAGONAL`, `Input`, `ButtonHold`.
  - [User interface](api/ui.md) — `Menu`, `drawPanel`, `drawGauge`, `drawCounter`, `drawCorners`, `buttonIcons`, `GridLayout`, `ScrollWindow`, `drawScrollBar`.
  - [Math](api/math.md) — `Random` (seeded PRNG), `clamp`, `wrap`, `Point`, `distance`, `directionTo`, `Rect` and collisions (`overlaps`, `contains`).
  - [Stories](api/stories.md) — `stories`: states of the game shown separately, without playing up to them.
  - [Platform](api/platform.md) — `Platform`, `Rasterizer`: for porting the engine to a new device.

## Conventions

- Everything described here is the public API: it is exported from
  `age/src/index.ts`. The rest is engine internals, which games do not use.
- Coordinates are in console screen pixels; `(0, 0)` is the top-left corner.
- Game logic runs in steps (ticks), 60 steps per second.

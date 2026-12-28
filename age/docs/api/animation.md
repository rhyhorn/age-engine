# Animation

There are two kinds of animation:

- [`Tween`](#tween): a smooth change of a number over time, be it position,
  transparency, scale or anything else.
- [`SpriteAnimator`](#sprite-animation): frame-by-frame switching of sprites,
  such as walking, an explosion, blinking; `frameSequence` and `animationFrame`
  are for idle animations from a sprite sheet.

Rhythms for blinking and pulsing anything: [`blink`](#blink) and
[`pingPong`](#pingpong).

Ready-made effects:

- [`SpriteFlights`](#spriteflights): sprites that fly to their places, such as
  cards from a deck or a purchase into the inventory.
- [`CounterEffect`](#countereffect): a counter (money, health) that shows
  changes with "+N" / "-N", a flash and icons flying to it.

For a wave running through the letters of a text, see
[`drawTextWave`](graphics.md#text-wave-drawtextwave).

All of them count time in logic steps (ticks, 60 per second), so the animation
is deterministic and does not depend on the frame rate.

## `Tween`

A number that goes from `from` to `to` in `duration` ticks.

```ts
import { Tween, easeOutQuad } from 'age';

const slide = new Tween(0, 100, 30, easeOutQuad); // 0 → 100 in half a second

// in update:
slide.update();

// in draw:
screen.drawSprite(sprite, slide.value, 50);
```

### Constructor

```ts
new Tween(from: number, to: number, duration: number, easing?: Easing)
```

| Parameter | Description |
|-----------|-------------|
| `from`, `to` | Start and end values. `to` may be less than `from`. |
| `duration` | Length in ticks. With `0` or less the animation is finished right away, `value === to`. |
| `easing` | [Easing function](#easing). `linear` by default. |

### Members

| Member | Description |
|--------|-------------|
| `update()` | Advance the animation by one tick. Call from the `update` of the game or scene. Does nothing after it has finished. |
| `value` | The current value with easing applied. `from` before the first `update`, exactly `to` after it has finished. |
| `progress` | The share of time elapsed, without easing, from 0 to 1. |
| `isDone` | Whether the animation has finished. |
| `finish()` | Jump straight to the end: `value` becomes `to`. |
| `from`, `to`, `duration`, `easing` | The constructor parameters. |

`value` may be fractional. `FrameBuffer.drawSprite` rounds coordinates down; if
you need symmetry when moving in both directions, round them yourself with
`Math.round`.

### Example: moving on a grid

The logical position changes immediately, and when drawing, the object is shifted
back by the remaining part of the way:

```ts
const remaining = new Tween(1, 0, 6, easeOutQuad); // how much of the cell is left

// in draw:
const x = (cell.x - dx * remaining.value) * TILE_SIZE;
const y = (cell.y - dy * remaining.value) * TILE_SIZE;
```

This is how the game in `games/crates` moves the player and a crate.

## `lerp`

```ts
lerp(from: number, to: number, t: number): number
```

Linear interpolation: `from` at `t = 0`, `to` at `t = 1`. Useful for mixing two
values in a function of your own, based on `progress` or `value`.

### `lerpPoint`

```ts
lerpPoint(from: Point, to: Point, t: number): Point
```

The same for a point: `lerp` on `x` and on `y`. For flying a sprite from one
point to another with a `Tween`. Coordinates are not rounded: round them yourself
where you draw.

```ts
const { x, y } = lerpPoint(from, to, flight.value);
screen.drawSprite(coin, Math.round(x), Math.round(y));
```

## Easing

An `Easing` is a function `(t: number) => number` that takes the share of time
from 0 to 1 and returns the share of the way (0 at the start, 1 at the end). You
can pass your own to `Tween`.

| Function | Character of the motion |
|----------|-------------------------|
| `linear` | Uniform. |
| `easeInQuad` | Accelerates from rest. |
| `easeOutQuad` | Fast start, smooth stop. Good for responses to a press. |
| `easeInOutQuad` | Acceleration and a smooth stop. |
| `easeOutCubic` | Like `easeOutQuad`, but with a softer stop. |

### `arc`

```ts
arc(t: number): number
```

The height of a jump along a parabola: 0 at the start and the end, 1 in the
middle. This is not an `Easing`: the value returns to zero. Multiply it by the
jump height in pixels and subtract from `y`:

```ts
const t = jump.progress;
const { x, y } = lerpPoint(from, to, t);
screen.drawSprite(frog, Math.round(x), Math.round(y - 12 * arc(t)));
```

## Sprite animation

### `SpriteAnimation`

An animation description is a plain object; it is convenient to create it once
while loading assets:

```ts
interface SpriteAnimation {
  frames: readonly Sprite[];  // frames in order, at least one
  frameDuration: number;      // how many ticks to show each frame
  loop?: boolean;             // repeat in a loop; true by default
}
```

Frames are usually sliced from a sprite sheet with
[`spriteSheet`](graphics.md#spritesheetimage-framewidth-frameheight). An
animation of one frame with `frameDuration: 0` is simply a still picture; this is
a handy way to describe a "standing" pose, so that you can switch between it and
walking with the same `play`.

### `frameSequence`

```ts
frameSequence(frames, names, sequence, frameDuration, loop = true): SpriteAnimation
```

An animation from a sprite sheet by frame names. `names[i]` is the name of frame
`frames[i]`, and `sequence` is the order to show them in. A `SpriteAnimation` has
one duration for all frames, so a long pose is a name repeated in a row. A name
that is not in `names` is an error at load time.

```ts
const IDLE_FRAMES = ['rest', 'breathe', 'blink'] as const;

// stands, "inhales" for two steps, blinks; each step is 8 ticks
const idle = frameSequence(
  spriteSheet(image, 16, 16),
  IDLE_FRAMES,
  ['rest', 'rest', 'rest', 'breathe', 'breathe', 'rest', 'rest', 'blink'],
  8,
);
```

### `animationFrame`

```ts
animationFrame(animation: SpriteAnimation, ticks: number): Sprite
```

The animation frame `ticks` ticks after the start, by the same rules as
`SpriteAnimator` but without any state of its own. Handy when there are many
objects and no need for an animator for each: the frame is calculated from the
scene's tick counter. To keep identical figures from moving in sync, add an
offset to the counter:

```ts
screen.drawSprite(animationFrame(idle, ticks + index * 7), x, y);
```

### `SpriteAnimator`

Plays one animation at a time and knows which frame to show now.

```ts
import { SpriteAnimator, spriteSheet, type SpriteAnimation } from 'age';

const frames = spriteSheet(assets.image('sprites/hero.png'), 16, 16);
const idle: SpriteAnimation = { frames: [frames[0]!], frameDuration: 0 };
const walk: SpriteAnimation = { frames: frames.slice(1, 5), frameDuration: 6 };

const hero = new SpriteAnimator(idle);

// in update:
hero.play(isWalking ? walk : idle);
hero.update();

// in draw:
screen.drawSprite(hero.frame, x, y);
```

| Member | Description |
|--------|-------------|
| `new SpriteAnimator(animation, startTick?)` | Create and immediately start playing `animation`. `startTick` is the tick to start from (0 by default): this keeps identical animations of different objects out of sync. |
| `play(animation, restart?)` | Switch to another animation from its first frame. If it is already playing, does nothing, so it can be called every tick. `restart: true` starts over even if it is the same animation. |
| `update()` | Advance by one tick. Call from the `update` of the game or scene. |
| `frame` | The current frame (`Sprite`), to pass to `drawSprite`. |
| `frameIndex` | Index of the current frame in `animation.frames`. |
| `isDone` | Whether an animation with `loop: false` has finished (it stops on the last frame). A looping one never finishes. |
| `animation` | The animation playing now. |

"The same animation" means the same object, so create animation descriptions
once, not in every `update`.

The player in `games/crates` is made this way: each of the four directions has
its own "stand", "walk" and "push" animations (`games/crates/player.ts`).

## `blink`

```ts
blink(ticks: number, period: number): boolean
```

A blinking rhythm: `true` for the first `period` ticks, then `false` for the same
time, and so on in a loop. `true` at `ticks = 0`. Anything can blink: text, a
frame, a sprite; the game itself decides what to draw in each phase.

```ts
import { blink, drawTextCentered, TICKS_PER_SECOND } from 'age';

// "PRESS START" blinks once per second: visible for half a second, hidden for half a second
if (blink(ctx.tick, TICKS_PER_SECOND / 2)) drawTextCentered(screen, 132, 'PRESS START', color);

// the highlight switches between two styles
const style = blink(ticks, 12) ? BRIGHT : DIM;
```

`ticks` is any tick counter: the game's `ctx.tick`, or a scene's own counter if
the blinking must start at a certain moment (then the first phase is always
"on").

## `pingPong`

```ts
pingPong(ticks: number, period: number): number
```

A smooth "there and back" rhythm: a number grows linearly from 0 to 1 by the
middle of `period` and returns to 0, and so on in a loop. 0 at `ticks = 0`. For
pulsing: mix colors with [`mixColor`](graphics.md#mixcolor), walk through palette
steps, sway a sprite. For easing, use any function from the
[section above](#easing).

```ts
import { easeInOutQuad, mixColor, pingPong } from 'age';

// a bar segment smoothly fades and lights up again every 50 ticks
const glow = easeInOutQuad(1 - pingPong(ticks, 50));
screen.fillRect(x, y, 4, 4, mixColor(EMPTY, FULL, glow));

// a frame goes through the palette steps there and back, 5 ticks per step
const last = STEPS.length - 1;
const color = STEPS[Math.round(pingPong(ticks, last * 2 * 5) * last)]!;
```

## `SpriteFlights`

Sprites that each fly to their own place: cards from a deck, a purchase into the
inventory, dice into the reserve. The game model changes immediately, while on
the screen the place stays empty until the sprite reaches it.

```ts
import { SpriteFlights, easeOutQuad } from 'age';

const flights = new SpriteFlights<number>(); // the key is the slot number in the hand

// the card is already in the hand but still flying
hand.cards.forEach((card, slot) => {
  flights.launch({
    key: slot,
    sprite: card.sprite,
    from: DECK_CENTER,
    to: slotCenter(slot),
    ticks: 20,
    easing: easeOutQuad,
    delay: slot * 4, // one after another
  });
});

// in update:
flights.update();
if (flights.isFlying) return; // input waits

// in draw:
hand.cards.forEach((card, slot) => {
  if (!flights.isFlyingTo(slot)) drawCard(screen, card, slot);
});
flights.draw(screen); // on top of everything else
```

### Members

| Member | Description |
|--------|-------------|
| `launch(flight)` | Send a sprite flying. |
| `update()` | Advance all flights by a tick. Those that have arrived are removed. |
| `draw(screen)` | Draw the sprites in flight. Those not launched yet are not visible. |
| `isFlying` | Whether at least one sprite is flying or waiting to launch. |
| `isFlyingTo(key)` | Whether a sprite is flying to this place or still waiting to launch: until then the place is drawn empty. |

### `SpriteFlight`

| Field | Description |
|-------|-------------|
| `key` | The name of the place: a number, a string or a game object. Compared with `===`. |
| `sprite` | What flies. |
| `from`, `to` | Where the sprite's **center** is at the start and at the end. |
| `ticks` | How many ticks the flight takes. |
| `easing` | Optional. [Easing function](#easing), `linear` by default. |
| `delay` | Optional. How many ticks to wait before launch, 0 by default. |

## `CounterEffect`

An on-screen counter with its own displayed number. The game model changes
immediately, and the counter catches up with an animation:

- `change(amount)`: the number changes at once; this is how losses and spending
  are shown;
- `launch(from, amount)`: icons fly out of the point `from` (at most `maxFlying`,
  with the amount split between them) and travel to the counter along an arc;
  each one adds its share on arrival.

Every change highlights the number (`flash`); on a gain the counter hops
(`jumpY`), on a loss it shakes (`shakeX`), and a "+N" or "-N" label (`deltaLabel`)
drifts away next to it: up for a gain, down for a loss. While the label is
visible, changes of the same sign add up in it.

[`drawCounter`](ui.md#drawcounter) draws the number and the label. If you need a
completely different look, draw them yourself from `shown`, `flash` and
`deltaLabel`.

```ts
import { CounterEffect, drawCounter, type CounterStyle, type Point } from 'age';

const GOLD_STYLE: CounterStyle = { color: GOLD, flash: { gain: BRIGHT, loss: RED } };
const GOLD_AT: Point = { x: 290, y: 12 }; // center of the counter: coins fly here
const gold = new CounterEffect(hero.gold, GOLD_AT);

// in update: the model has already changed
const before = hero.gold;
openChest(hero);
gold.launch(chestCenter, hero.gold - before);
// ...
gold.update();

// in draw
drawCounter(screen, 280, 8, gold, GOLD_STYLE);
gold.drawFlying(screen, coinSprite);
```

### Members

| Member | Description |
|--------|-------------|
| `new CounterEffect(initial, target, options?)` | `initial` is the starting number, `target` is the point on the screen the icons fly to (the center of the counter). |
| `shown` | The number to show now. |
| `change(amount)` | Change the displayed number at once. `0` does nothing. |
| `launch(from, amount)` | Release `amount` as icons from the point `from`. `amount` ≤ 0 does nothing. |
| `update()` | Advance by a tick. Call every tick while the counter is on the screen. |
| `drawFlying(screen, sprite)` | Draw the icons in flight: the sprite's center follows the arc. Draw on top of everything else. |
| `flash` | `'gain'`, `'loss'` or `null`: whether the number is highlighted and by what. |
| `shakeX` | Offset on x (−1 or 1) while the counter is highlighted by a loss; otherwise 0. |
| `jumpY` | Offset on y (−1) while the counter is highlighted by a gain; otherwise 0. Use it with `shakeX` so that an icon next to the number moves with it. |
| `deltaLabel` | `{ text, offsetY, kind }`: the "+N" / "-N" label and its y offset, or `null`. |
| `isFlying` | Whether icons are flying to the counter. |
| `landed` | How many icons arrived during the last `update()`: for example, to play a [sound](audio.md) for each. |
| `reset(value)` | Show `value` without animation, removing the icons in flight and the highlight. |

### `CounterEffectOptions`

Passed partially; missing ones come from `DEFAULT_COUNTER_EFFECT_OPTIONS`. Time
is in ticks.

| Field | Default | Description |
|-------|---------|-------------|
| `maxFlying` | `8` | No more icons than this fly out per `launch`. |
| `flightTicks` | `40` | Flight time of one icon. |
| `launchInterval` | `5` | Pause between icon launches. |
| `arcHeight` | `34` | How far the arc rises above the launch point, px. |
| `spread` | `7` | Sideways spread of the icons, px. |
| `gainFlashTicks` | `10` | How long a gain is highlighted. |
| `lossFlashTicks` | `24` | How long a loss is highlighted. |
| `deltaTicks` | `50` | How long the "+N" / "-N" label is visible. |
| `deltaDrift` | `6` | How many pixels the label drifts. |

The health and gold counters in `games/maw` and the player stacks in
`games/poker` are made this way.

# Scenes

A scene is a separate screen of the game with its own logic and drawing: a title
screen, a level, an options screen, Game Over. One scene is active at a time.
`SceneManager` keeps the current scene and switches between scenes.

## Setup

The game creates a `SceneManager` with the first scene and forwards `update` and
`draw` to it. Create the `SceneManager` inside the
[game factory](game.md#gamefactory), not at the top level of the module:

```ts
import { SceneManager, type Game } from 'age';
import { TitleScene } from './TitleScene.ts';

export default function createGame(): Game {
  const scenes = new SceneManager(new TitleScene());
  return {
    title: 'My Game',
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}
```

If the scenes need assets, create the `SceneManager` in `init` after loading and
pass the resources to the first scene's constructor. The section on the
[`Resources` object](assets.md#recommended-a-resources-object) shows how.

## `Scene`

```ts
interface Scene {
  enter?(ctx: SceneContext): void;
  exit?(ctx: SceneContext): void;
  update(ctx: SceneContext): void;
  draw(screen: FrameBuffer, ctx: SceneContext): void;
}
```

| Method | When it is called |
|--------|-------------------|
| `enter` | Optional. When the scene becomes active, before its first `update` and `draw`. Prepare the scene state here. |
| `exit` | Optional. When another scene replaces this one (with an animated transition, after it ends). |
| `update` | Every logic step while the scene is active. Not called during an animated transition. |
| `draw` | Every frame while the scene is active or takes part in a transition. May be called before the first `update`, so the state must be ready right after `enter`. |

It is convenient to make a scene a class. Pass everything the scene needs that
does not depend on the context (resources, level number) to the constructor:
then the fields are ready immediately and can be `readonly`. Only what requires
`SceneContext` is left for `enter`, for example menu items that call
`scenes.switchTo`.

```ts
import { Button, drawTextCentered, rgb, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { TitleScene } from './TitleScene.ts';

export class PlayScene implements Scene {
  update({ input, scenes }: SceneContext): void {
    if (input.isPressed(Button.B)) scenes.switchTo(new TitleScene());
  }

  draw(screen: FrameBuffer): void {
    screen.clear(rgb(0, 0, 0));
    drawTextCentered(screen, 116, 'PLAYING', rgb(255, 255, 255));
  }
}
```

## `SceneContext`

Everything from [`GameContext`](game.md#gamecontext) (`input`, `tick`, `assets`,
`save`, `audio`) plus:

| Field | Description |
|-------|-------------|
| `scenes` | The `SceneManager`, so that a scene can switch to another one. |

## `SceneManager`

| Member | Description |
|--------|-------------|
| `new SceneManager(initial)` | Create with the first scene. Its `enter` is called on the first `update` or `draw`. |
| `switchTo(scene, transition?)` | Request a switch to another scene. Without `transition` it is instant, with it [animated](#animated-transition). Ignored during an animated transition. |
| `current` | The active scene. During a transition, already the new one. |
| `isTransitioning` | Whether an animated transition is in progress. |
| `update(ctx)`, `draw(screen, ctx)` | Call from the game's `update` and `draw`. |

### How a switch happens

`switchTo` does not switch the scene immediately. The switch happens when the
scene's current `update` has finished:

1. `exit` of the old scene;
2. `enter` of the new one;
3. from the next step on, the new scene receives `update` and `draw`.

So the new scene does not see the press that caused the switch: if Start on the
title screen opens a level and Start in the level pauses it, one press will not
do both.

If `switchTo` is called several times in one step, the last call wins.
`switchTo` can also be called from `enter`; then another switch follows
immediately.

### Animated transition

```ts
import { slideLeft, slideRight } from 'age';

scenes.switchTo(new PlayScene(), slideLeft());    // the old one slides out left, the new one slides in from the right
scenes.switchTo(new TitleScene(), slideRight(30)); // the other way round, over 30 steps
```

| Effect | Description |
|--------|-------------|
| `slideLeft(duration?)` | Slide left: the old scene leaves past the left edge, the new one enters from the right. |
| `slideRight(duration?)` | Slide right: the old scene leaves past the right edge, the new one enters from the left. |

`duration` is the length in logic steps, `DEFAULT_TRANSITION_DURATION` by
default (20 steps ≈ 1/3 second). `0` is an instant switch.

The order in an animated transition differs from an instant one, because both
scenes are visible on the screen at once:

1. `enter` of the new scene, right after the `update` in which `switchTo` was
   called;
2. `duration` steps: both scenes are drawn (`draw`), but neither is updated
   (`update` is not called), so the pictures are "frozen";
3. `exit` of the old scene;
4. from the next step on, the new scene receives `update`.

Button presses during a transition go nowhere. Calls to `switchTo` during a
transition (including from the new scene's `enter`) are ignored.

#### Custom effect

An effect is a `Transition` object:

```ts
interface Transition {
  readonly duration: number;
  compose(screen: FrameBuffer, from: FrameBuffer, to: FrameBuffer, progress: number): void;
}
```

`compose` is called on every frame of the transition: `from` and `to` are the
finished frames of the old and new scenes, and `progress` grows from `0` to `1`.
Its job is to build the final frame in `screen` from them, for example with
[`blit`](graphics.md#framebuffer):

```ts
const slideUp = (duration = 20): Transition => ({
  duration,
  compose(screen, from, to, progress) {
    const offset = Math.round(progress * screen.height);
    screen.blit(from, 0, -offset);
    screen.blit(to, 0, screen.height - offset);
  },
});
```

### New scene or the same one

`switchTo` accepts any scene object:

- `switchTo(new PlayScene())`: the scene starts over with a clean state.
- `switchTo(savedScene)`: the same scene with its own state. `enter` is still
  called again, so do not reset in it anything that should be kept.

### Scenes that refer to each other

The title scene opens the play scene, and the play scene returns to the title,
so the files import each other. This works as long as the scenes use each other
only inside methods (`new TitleScene()` in `update`), not at the top level of
the module.

# Assets

Game assets (images, and later maps and fonts; the game builds its
[sounds](audio.md) itself) live in the `assets/` folder inside the game folder.
The game refers to them by path relative to that folder:
`games/my-game/assets/sprites/hero.png` → `'sprites/hero.png'`.

Files do not need to be registered: everything in `assets/` is available to the
game. Assets of other games are not available.

## Loading

Loading is asynchronous, while `update` and `draw` are synchronous. So assets
are loaded in advance, in the game's `init`: the engine waits for `init` to
finish and only then starts the loop. If that takes long, the player sees the
[loading screen](game.md#loading-screen).

### Recommended: a `Resources` object

Load everything in `init` and immediately turn the images into what the game
needs: sprites, sliced sprite sheets, animations. The result is a single typed
object that scenes take in their constructor:

```ts
// games/my-game/resources.ts
import { Sprite, spriteSheet, type Assets } from 'age';

export interface Resources {
  readonly hero: Sprite;
  readonly coins: readonly Sprite[];
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [hero, coins] = await Promise.all([
    assets.loadImage('sprites/hero.png'),
    assets.loadImage('sprites/coins.png'),
  ]);
  return { hero: new Sprite(hero), coins: spriteSheet(coins, 8, 8) };
}
```

```ts
// games/my-game/main.ts
import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { TitleScene } from './scenes/TitleScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;
  return {
    title: 'My Game',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new TitleScene(resources));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}
```

```ts
// games/my-game/scenes/TitleScene.ts
export class TitleScene implements Scene {
  private readonly resources: Resources;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  draw(screen: FrameBuffer): void {
    screen.drawSprite(this.resources.hero, 10, 10);
  }
  // ...
}
```

What this gives you:

- file paths are written in one place, `resources.ts`;
- a typo in a field name is caught by the type check, not by running the game;
- sprite sheets are sliced once, not every time a scene is entered;
- a scene does not need `enter` to get its images, and its fields can be
  `readonly`.

### Access by path

A loaded image can also be taken synchronously, by path: `assets.image(path)`.
This is handy when there are many assets and a field for each would be
inconvenient:

```ts
await assets.loadImages(['sprites/hero.png', 'sprites/enemies.png']);
// later, anywhere:
const hero = new Sprite(assets.image('sprites/hero.png'));
```

## `Assets`

Available as `ctx.assets` in the game's `init`, `update` and `draw`, and in all
scene methods.

| Method | Description |
|--------|-------------|
| `loadImage(path)` | Load a PNG. Returns `Promise<Bitmap>`. Calling it again with the same path does not load the file again. |
| `loadImages(paths)` | Load several images in parallel. |
| `image(path)` | An already loaded image ([`Bitmap`](graphics.md#bitmap)). If it is not loaded, throws an error with the file name. |
| `isLoaded(path)` | Whether the image is loaded. |
| `onProgress` | Reserved by the engine: it uses this during `init` to update the loading screen. |
| `bytesUsed` | How many bytes the loaded images take (4 bytes per pixel). [Debug mode](../debug.md) shows the same value. |

If the file is missing from `assets/` or corrupted, `loadImage` fails and the
game does not start; the message is shown on the page.

## Images

PNG is supported:

- all color types: RGBA, RGB, grayscale (with and without alpha), palette;
- bit depths 1, 2, 4, 8 and 16 (16 bits are rounded to 8);
- transparency through the alpha channel and through `tRNS` (transparent
  palette colors, color key);
- 8-bit RGBA loads the fastest: on a handheld the difference is severalfold;
- interlaced PNG is **not supported**; save without this option.

For how semi-transparent pixels are drawn on the screen, see
[sprites](graphics.md#sprites).

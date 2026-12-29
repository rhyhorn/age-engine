# Game structure

This is the recommended structure for all games. Every game has the same
top-level folders, so that anyone who opens an unfamiliar game knows where to
look. The idea comes from
[Feature-Sliced Design](https://feature-sliced.design): code is split into
layers, and each layer may use only the layers below it.

A small game needs only `scenes/`: see
[Getting started](getting-started.md#game-folder-structure). Add the other
layers when there is something to put in them. A complete example is
[`games/reels`](../../games/reels).

## Layers

| Layer | Question it answers | Examples |
|-------|---------------------|----------|
| `scenes/` | What screens does the game have? | battle, map, shop |
| `ui/` | What do the screens share? | inventory panel, pause menu, layout, text styles |
| `rules/` | How is the game played? | turns, damage, the run, saves, a bot |
| `entities/` | What is the game made of? | enemies, cards, items |

```
games/my-game/
├── main.ts, resources.ts, palette.ts
├── scenes/
│   ├── battle/           — BattleScene.ts and everything only it needs
│   └── map/
├── ui/                   — InventoryPanel.ts, layout.ts
├── rules/                — Battle.ts, Run.ts, savedGame.ts
├── entities/
│   ├── enemies/
│   │   ├── catalog/      — settings, one file per enemy: bat.ts, golem.ts
│   │   ├── definition.ts — what settings an enemy has
│   │   ├── enemies.ts    — the table of all enemies
│   │   └── enemySprites.ts
│   └── cards/
└── assets/
```

Besides the layers, a game may have `audio/` (shared sounds), `stories/`
([stories](api/stories.md)) and `art/` (scripts that draw the assets).

## Imports go down

- A file imports only from its own layer and the layers below it: `scenes/` may
  use everything, `entities/` uses no other layer.
- Folders inside `scenes/` do not import each other, and neither do folders
  inside `entities/`. The only exception is a scene that switches to another
  scene.
- A file directly in a layer, such as `entities/grid.ts` or `scenes/flow.ts`, is
  shared by the whole layer: neighbouring folders may import it.
- `palette.ts` and the `Resources` type are for `scenes/` and `ui/`.

If two entities affect each other, the code that connects them is a rule. For
example, "the shield halves the damage of the bat" belongs to `rules/`, not to
the shield or the bat.

## The check

`npm run check:structure` finds violations; `npm run typecheck` and
`npm run build` run it too. It reports:

- folders and files at the top level of the game that the structure does not
  have;
- imports that go up or between neighbouring folders;
- rules that depend on the screen, even through other files. From `'age'`, rules
  may use only pure calculations: the [math](api/math.md) module, `lerp`,
  `lerpPoint`, easing functions, `DPAD`, `DIAGONAL`, `SCREEN_WIDTH`,
  `SCREEN_HEIGHT` and `TICKS_PER_SECOND`.

Every game is checked automatically. To check a single one, pass its name:
`npm run check:structure swarm`.

## Where to put a file

- **Used by one scene** — next to that scene. **Used by several** — in `ui/`.
- **An entity** is something the player would call by name: a bat, a card, an
  artifact. A hit animation or a turning reel is part of a scene.
- **A setting of one entity** goes to `entities/`, **an interaction** to
  `rules/`.

## Folder or file

A single file does not need a folder: `entities/card.ts`,
`scenes/TitleScene.ts`. Make a folder when a scene or a kind of entity has
several files. When several scenes switch between each other, put the
transitions into one file, such as `scenes/flow.ts`: then scenes do not have to
know about each other.

## One file per instance

A particular enemy, card or symbol is a file, not a folder. It holds everything
that can be tuned, as plain data:

```ts
// entities/enemies/catalog/bat.ts
import type { EnemyDefinition } from '../definition.ts';

export const bat: EnemyDefinition = {
  name: 'BAT',
  health: 2,
  damage: 1,
  idle: { frames: ['rest', 'up', 'down'], frameTicks: 6 },
};
```

Frame names and timings are data too, so they belong here. Loading and slicing
sprites does not: it goes to a separate file, such as `enemySprites.ts`.

## Rules do not know about the screen

`rules/` does not import `FrameBuffer`, sprites, `Input` or scenes, either
directly or through other files. From `entities/` it takes only settings. Then
the rules can run without a screen: a bot can think on a copy of the game, a
save is plain data, and balance can be simulated.

## Real-time games

When objects move and collide every tick, an object may have both `update` and
`draw`, because its position and its look are closely tied. It lives in
`entities/`, and one class in the scene owns the lists of objects and checks
collisions. Such entities may use `palette.ts` and `Resources`.

The engine has no base entity class. Declare an interface with exactly what your
game needs:

```ts
interface Enemy {
  readonly isDead: boolean;
  update(player: Point): void;
  draw(screen: FrameBuffer): void;
}
```

## Scenes

A [scene](api/scenes.md) connects input, rules and drawing. To keep it small:

- `draw` never changes the state of the game.
- A panel or an animation with its own state is a separate class.
- Modes that exclude each other are one field with variants, not several
  nullable fields. Two modes then cannot be active at once:

```ts
type Mode =
  | { readonly kind: 'hand' }
  | { readonly kind: 'aim'; readonly card: Card }
  | { readonly kind: 'inventory'; readonly panel: InventoryPanel };
```

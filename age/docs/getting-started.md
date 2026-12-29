# Getting started

## Create a game

A game is a `games/<name>/` folder with a `main.ts` file. It does not need to
be registered anywhere: the web platform finds every `games/*/main.ts` itself.

```ts
// games/my-game/main.ts
import { drawTextCentered, rgb, type Game } from 'age';

export default function createGame(): Game {
  return {
    title: 'My Game',

    update() {},

    draw(screen) {
      screen.clear(rgb(0, 0, 0));
      drawTextCentered(screen, 116, 'HELLO', rgb(255, 255, 255));
    },
  };
}
```

`main.ts` exports not the game object itself but a function that creates it
([`GameFactory`](api/game.md#gamefactory)): the game state lives inside that
function.

## Game folder structure

Only `main.ts` is required. For a small game with more than one screen, this
structure is enough ([`games/hello`](../../games/hello) follows it):

```
games/my-game/
├── main.ts          — entry point: the Game factory, creates the SceneManager
├── resources.ts     — loads assets into a typed Resources object
├── palette.ts       — game colors
├── scenes/          — scenes, one file per scene: TitleScene.ts, PlayScene.ts
├── screenshot.png   — 320×240 gameplay frame for the game list
└── assets/          — assets, available through ctx.assets
    └── sprites/     — PNG: single sprites and sprite sheets
```

As the game grows, split its code into the layers `scenes/`, `ui/`, `rules/` and
`entities/`: see [Game structure](game-structure.md). `npm run typecheck` checks
that the game follows it. Everything inside `assets/` ends
up in the build as separate files; game code outside `assets/` is bundled into
a single JS "cartridge".

`screenshot.png` is optional: without it the game list shows an empty frame.
Taking one is easy: at the right moment, right-click the game in the browser
and choose "Save image as…".

Over time `assets/` will get other folders by asset type (`tiles/`, `maps/`,
`fonts/`) as the engine adds support for them.

## Run it

```
npm install            # once
npm run play my-game   # dev server, opens the game right away
npm run dev            # dev server with a list of all games
```

The game opens at `http://localhost:5173/?game=my-game`. When you save a file,
the page reloads by itself and the game state is reset.

If the page shows `Failed to fetch dynamically imported module`, there is a
syntax error in the game code. The exact place is shown in the terminal
running `npm run dev`, or by `npm run typecheck`.

## Browser controls

| Console button | Key           |
|----------------|---------------|
| Up/Down/Left/Right | arrow keys or WASD |
| A              | Z or Space    |
| B              | X             |
| Start          | Enter         |
| Select         | right Shift   |
| L              | Q             |
| R              | E             |
| X              | C             |
| Y              | V or Y        |

## Restrictions for games

- Import only `'age'`. Importing code from other games or from platforms is
  not allowed.
- There is no access to browser APIs (`window`, `document`, `fetch`, …): the
  type check reports an error. The engine provides everything you need.

For an example of a complete game, see
[`games/hello`](../../games/hello/main.ts).

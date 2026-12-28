# Saving

`ctx.save` keeps game data between launches. There is one save per game, stored
separately from it: in the browser in `localStorage`, on a handheld as a file on
the card. The game does not see this difference.

## `Save`

```ts
class Save {
  read(): unknown;
  write(data: unknown): void;
  clear(): void;
}
```

| Method | Description |
|--------|-------------|
| `read()` | The saved data. `null` means there is no save, it is corrupted, or it was written with another [version](#version). |
| `write(data)` | Write data in place of the previous data. |
| `clear()` | Erase the save. |

The data goes through JSON: numbers, strings, `boolean`, `null`, arrays and
plain objects. `Map`, `Set` and class instances cannot be saved this way;
convert them to arrays and objects.

`write` does not throw if writing failed (no space, storage forbidden): the game
goes on, and the platform logs a message.

## Reading

Saves are usually read in `init`. `read` returns `unknown` because the file
could have been changed from outside; check the data and start a new game if it
is invalid:

```ts
async init({ assets, save }) {
  const resources = await loadResources(assets);
  scenes = new SceneManager(new PlayScene(resources, parseSavedGame(save.read())));
},
```

```ts
interface SavedGame {
  readonly level: number;
}

function parseSavedGame(data: unknown): SavedGame | null {
  if (typeof data !== 'object' || data === null) return null;
  const { level } = data as Record<string, unknown>;
  return typeof level === 'number' ? { level } : null;
}
```

## When to write

- At checkpoints: a level is completed, a move is made. Not on every step:
  writing to a handheld's card can delay the frame.
- Do not put off writing until exit: the game is not told about exit, it is
  closed immediately.
- Write a random outcome as soon as it is decided, not after the animation.
  Otherwise bad luck can be undone by quitting the game.

## Version

The `saveVersion` field in [`Game`](game.md#game), `1` by default. If a new
version of the game no longer understands the old data, increase it: `read` will
return `null` for earlier saves.

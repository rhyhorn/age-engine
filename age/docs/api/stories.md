# Stories

A story shows one state of the game — a symbol, an enemy, a whole screen —
without playing up to it. Stories live next to the game and are opened in the
browser on the dev server.

## Writing stories

Files go to `games/<name>/stories/` and are named `*.stories.ts`. The viewer
finds them by itself. Each file exports one set as `default`:

```ts
import { stories } from 'age';
import { loadResources } from '../resources.ts';
import { BattleScene } from '../scenes/BattleScene.ts';
import { drawCard } from '../view/card.ts';

export default stories('Battle', loadResources, {
  // Drawing only.
  'card/no energy': (res) => ({
    draw: (screen) => {
      screen.clear(0);
      drawCard(screen, res, { x: 130, y: 80, disabled: true });
    },
  }),
  // A real scene of the game: it can be played right away.
  'one hp left': (res) => new BattleScene(res, { hp: 1 }),
});
```

`stories(title, load, items)`:

| Parameter | Meaning |
|---|---|
| `title` | Section in the list. Files with the same title share one section, in file name order. |
| `load` | Loads the game's resources: `(assets) => Promise<Resources>`. |
| `items` | Stories by name, in display order. Each one gets the resources and returns a `Story`. |

A `Story` is a [`Scene`](scenes.md#scene) in which only `draw` is required. The
state must be created inside the story function, so that every opening starts
from the same place. Use a fixed seed for [`Random`](math.md).

To make a screen easy to show, let its scene take a ready state in the
constructor instead of preparing it itself.

### Grouping

A slash in the name puts stories of one thing into a group: `'moth/look'` and
`'moth/payout'` are both shown under `moth`, even when they come from different
files with the same `title`. A group with one story is shown as a single line.
There is one level of groups. The full name must be unique within the title.

- Differs only in appearance (length, color, level) — show the variants side by
  side in one story.
- Differs in behavior (a payout, a hit, a death) — make a separate story in the
  group.

## Viewing

Run `npm run dev` and open `/?game=<name>&stories`. The address keeps the
selected story, so after a code change the page reloads on the same one.

| Control | Key | Action |
|---|---|---|
| Restart | R | Open the story from the beginning |
| Pause | P | Stop or continue |
| +1 frame | . | Pause and advance by one logic step |
| 1×, 0.5×, 0.25× | | Speed; sound plays only at 1× |

The console buttons work as in the game. Stories do not read or write the
player's save. They are not included in the web build or in cartridges.

`stories` returns a `StorySet`: `title`, `names` and `createGame(name)`, which
creates a `Game` showing one story. Games do not need it; the viewer uses it.

# User interface

## `Menu`

A vertical menu: items are centered on the screen, the selected one is
highlighted with a bar. The ↑/↓ arrows move through the items in a circle (with
[repeat](input.md#repeat-while-held) while held), A or Start chooses an item.

```ts
import { Menu } from 'age';

const menu = new Menu([
  { label: 'START', onSelect: () => startGame() },
  { label: 'OPTIONS', onSelect: () => openOptions() },
  { label: 'EXIT' },
]);

const game: Game = {
  title: 'My Game',
  update({ input }) {
    menu.update(input);
  },
  draw(screen) {
    screen.clear(BG);
    menu.draw(screen, 130);
  },
};
```

### Constructor

```ts
new Menu(items: readonly MenuItem[], style?: Partial<MenuStyle>)
```

At least one item is required, otherwise it is an error. The list of items does
not change after creation; for a different set of items, create a new menu.

### `MenuItem`

| Field | Description |
|-------|-------------|
| `label` | Item text (ASCII). |
| `onSelect` | Optional. Called when A or Start is pressed on this item. |

### Members

| Member | Description |
|--------|-------------|
| `update(input)` | Handle input. Call from the game's `update`. |
| `draw(screen, top)` | Draw the menu. `top` is the y of the first item. |
| `selected` | Index of the selected item. Can be assigned; the value wraps around (`-1` is the last item). |
| `selectedItem` | The selected `MenuItem`. |
| `items` | The menu items. |
| `style` | The resulting style (defaults + the one passed). |

If you need your own drawing, you can call only `update` and draw the menu
yourself from `items` and `selected`.

### `MenuStyle`

Passed partially; missing fields come from `DEFAULT_MENU_STYLE`.

| Field | Default | Description |
|-------|---------|-------------|
| `textColor` | white | Color of unselected items. |
| `selectedTextColor` | black | Text color of the selected item. |
| `barColor` | yellow `rgb(255, 200, 64)` | Color of the selection bar. |
| `itemSpacing` | `16` | Vertical distance between items, px. |
| `barWidth` | `'auto'` | Bar width, px. `'auto'` fits the longest item plus `barPaddingX` on each side. |
| `barPaddingX` | `8` | Horizontal padding between the bar edge and the text (only for `'auto'`). |
| `barPaddingY` | `2` | Padding between the bar edge and the text above and below. |
| `selectedWave` | `null` | A [wave](graphics.md#text-wave-drawtextwave) through the letters of the selected item: `Partial<TextWave>`, `{}` is the default wave. With `null` the text does not move. |

```ts
const menu = new Menu(items, {
  textColor: FG,
  selectedTextColor: BG,
  barColor: ACCENT,
  barWidth: 80,
});
```

Selection without a bar, only with color and a wave:

```ts
const menu = new Menu(items, { selectedTextColor: CYAN, barWidth: 0, selectedWave: {} });
```

## `drawPanel`

```ts
drawPanel(screen: FrameBuffer, x: number, y: number, w: number, h: number, style: PanelStyle): void
```

A panel: several 1 px borders from the outside in, a fill inside and,
optionally, a light line along the top edge of the fill. Good for windows, HUD
plates, inventory cells.

```ts
import { drawPanel, type PanelStyle } from 'age';

const WINDOW: PanelStyle = {
  borders: [DARK, ACCENT],   // the outer border is dark, with a colored one inside it
  fill: BG,
  highlight: BG_LIGHT,
};

drawPanel(screen, 80, 60, 160, 100, WINDOW);
```

### `PanelStyle`

| Field | Description |
|-------|-------------|
| `borders` | Border colors from the outside in, each 1 px thick. For a thicker border, repeat the same color: `[BORDER, BORDER]` is 2 px. An empty list means no border. |
| `fill` | Fill color inside the borders. |
| `highlight` | Optional. Color of a 1 px high line along the top edge of the fill. |

The inner area for the contents starts `borders.length` pixels in from each edge.

## `drawGauge`

```ts
drawGauge(screen: FrameBuffer, x: number, y: number, w: number, h: number, progress: number, style: GaugeStyle): void

interface GaugeStyle extends PanelStyle {
  bar: Color; // the filled part
}
```

A gauge: a [panel](#drawpanel) filled inside its borders from the left by the
share `progress`. For durability, a timer, [holding a button](input.md#buttonhold).

```ts
import { drawGauge, type GaugeStyle } from 'age';

const HEALTH: GaugeStyle = { borders: [LIGHT], fill: DARK, bar: RED };

drawGauge(screen, 6, 6, 64, 8, health / maxHealth, HEALTH);
```

`progress` is from 0 to 1; values outside this range are clamped. The filled part
is rounded up: as long as anything is left, the gauge does not look empty.

## `drawCounter`

```ts
drawCounter(screen: FrameBuffer, x: number, y: number, counter: CounterEffect, style: CounterStyle, text?: TextContent): void
```

The number of a [`CounterEffect`](animation.md#countereffect) and the "+N" / "-N"
label to the right of it. `(x, y)` is the top-left corner of the number. A
highlighted number changes color; on a gain it hops by a pixel, on a loss it
shakes.

```ts
import { drawCounter, type CounterStyle } from 'age';

const HEALTH: CounterStyle = {
  color: LIGHT,
  flash: { gain: GREEN, loss: RED },
};

// the icon moves together with the number
screen.drawSprite(heart, 10 + health.shakeX, 11 + health.jumpY);
drawCounter(screen, 20, 10, health, HEALTH, `${health.shown}/${maxHealth}`);
```

`text` is what to write instead of the number `counter.shown` itself: "5/9",
"$120".

### `CounterStyle`

| Field | Description |
|-------|-------------|
| `color` | Color of the number while the counter is not highlighted. |
| `flash` | `{ gain, loss }`: color of the number when highlighted by a gain or a loss. |
| `delta` | Optional. `{ gain, loss }`: color of the "+N" and "-N" label. Same as `flash` by default. |
| `gap` | Optional. Gap between the number and the label, px. `3` by default. |
| `still` | Optional. `true` keeps the number in place: it does not hop or shake. |

## `drawCorners`

```ts
drawCorners(screen: FrameBuffer, x: number, y: number, w: number, h: number, style: CornersStyle): void
```

Corner marks instead of a frame: in each corner of the rectangle `x, y, w, h`
there is a horizontal and a vertical segment, inside the rectangle. This marks
what is under the cursor (an icon, a board cell) without covering it completely.

```ts
interface CornersStyle {
  color: Color;
  length: number;      // length of each segment, px
  thickness?: number;  // thickness, 1 by default
}
```

```ts
import { drawCorners } from 'age';

// 3 px corners around a 16×16 icon with a 2 px margin
drawCorners(screen, x - 2, y - 2, 20, 20, { color: CURSOR, length: 3 });
```

## `buttonIcons`

```ts
buttonIcons(style: ButtonIconStyle): ButtonIcons

interface ButtonIconStyle {
  fill: Color;    // body of the button
  letter: Color;  // the letter, word or arrows on it
}

type ButtonIcons = Readonly<Record<ButtonIconName, Sprite>>;

const BUTTON_ICON_SIZE = 11;
```

Icons of all console buttons in the game's colors, for on-screen hints.

| Name | Look |
|------|------|
| `a`, `b`, `x`, `y` | a circle with a letter |
| `l`, `r` | a flat button with a letter |
| `start`, `select` | a flat button with a word |
| `dpad` | a D-pad with all directions marked |
| `horizontal`, `vertical` | a D-pad with ←→ or ↑↓ marked |
| `up`, `down`, `left`, `right` | a D-pad with one direction marked |

All icons are 11×11 (`BUTTON_ICON_SIZE`); only `start` and `select` are wider.

The names work in [`richText`](graphics.md#markup-richtextnames) markup, so a
hint is written as a single string:

```ts
import { buttonIcons, drawTextCentered, richText } from 'age';

// while loading assets, once
const rich = richText({ icons: buttonIcons({ fill: DIM, letter: BG }) });
const hint = rich('{@dpad} MOVE   {@a} OK');

// in draw
drawTextCentered(screen, 220, hint, DIM);
```

A line with an icon is 11 pixels high instead of 8, and its letters are 2 pixels
below the `y` you pass. To keep a label where it was, draw it 2 pixels higher.

Create the icons once while loading, not on every frame. For states such as "the
button is held", create a second set with another style.

## `GridLayout`

A layout of equal cells in rows: left to right, top to bottom, with a gap. It
draws nothing itself, only calculates coordinates. Good for life hearts, ammo,
inventory cells, a row of cards.

```ts
import { GridLayout } from 'age';

// Hearts in rows of 5, an incomplete row centered, the whole grid centered on cx
const grid = new GridLayout({
  count: maxHealth,
  cellWidth: heart.width,
  cellHeight: heart.height,
  columns: 5,
  gap: 1,
  align: 'center',
});
const left = cx - Math.floor(grid.width / 2);
for (let i = 0; i < maxHealth; i++) {
  screen.drawSprite(i < health ? heart : emptyHeart, left + grid.x(i), top + grid.y(i));
}
```

### `GridLayoutOptions`

| Field | Default | Description |
|-------|---------|-------------|
| `count` | — | How many cells. `0` is an empty grid of size 0×0. |
| `cellWidth`, `cellHeight` | — | Cell size, px. |
| `columns` | `count` | Cells per row. By default all are in one row; `1` is a column. |
| `gap` | `0` | Horizontal and vertical gap between cells, px. |
| `align` | `'start'` | Where to align an incomplete last row: `'start'` is left, `'center'` is center, `'end'` is right. With an odd remainder the center is rounded to the left. |

### Members

| Member | Description |
|--------|-------------|
| `x(i)`, `y(i)` | Top-left corner of cell `i` relative to the top-left corner of the grid. |
| `width`, `height` | Size of the whole grid, px, by its longest row. |
| `columns`, `rows` | The resulting number of columns and rows. If there are fewer cells than `columns`, `columns` equals the number of cells. |
| `count` | How many cells. |

A grid does not change after creation. If the number of cells changes (a hand of
cards, health), create a new `GridLayout` where you draw.

## `ScrollWindow`

A window into a long list: which rows are visible now. It follows the cursor, and
only when the cursor goes past the edge. It draws nothing and does not read
input: the game moves the cursor. For a grid, a row is a row of the grid.

```ts
import { drawScrollBar, ScrollWindow } from 'age';

const scroll = new ScrollWindow({ count: items.length, visible: 6 });

// in update: the cursor has already moved
scroll.show(selected);

// in draw
for (let i = scroll.first; i < scroll.end; i++) {
  drawItem(screen, items[i]!, LIST_X, LIST_Y + (i - scroll.first) * ROW_HEIGHT, i === selected);
}
if (scroll.isScrollable) drawScrollBar(screen, BAR_X, LIST_Y, 4, 6 * ROW_HEIGHT, scroll, BAR);
```

| Member | Description |
|--------|-------------|
| `new ScrollWindow({ count, visible })` | `count` is the total number of rows (may be 0), `visible` is how many are visible at once (1 or more). The start of the list is visible at first. |
| `show(row)` | Scroll just far enough to make the row visible. |
| `first`, `end` | The first visible row and the row right after the last visible one. |
| `isVisible(row)` | Whether the row is visible. |
| `isScrollable` | Whether the list does not fit completely. |
| `progress` | How far the list is scrolled from start to end: from 0 to 1. |
| `count`, `visible` | The values from the constructor. |

The number of rows does not change: if the list has changed, create a new window
and call `show` with the current row.

## `drawScrollBar`

```ts
drawScrollBar(screen: FrameBuffer, x: number, y: number, w: number, h: number, scroll: ScrollWindow, style: ScrollBarStyle): void

interface ScrollBarStyle extends PanelStyle {
  thumb: Color; // the thumb
}
```

A vertical scroll bar: the track is a [panel](#drawpanel), with a thumb inside its
borders. The thumb's height is the visible share of the list, but at least 6 px.

```ts
const BAR: ScrollBarStyle = { borders: [], fill: DARK, thumb: LIGHT }; // no border
const FRAMED: ScrollBarStyle = { borders: [EDGE], fill: BG, thumb: LIGHT };
```

If the whole list is visible, the thumb takes up the entire track. To hide the
bar in that case, check `scroll.isScrollable`.

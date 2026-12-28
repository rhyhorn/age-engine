# Graphics

A game draws into a 320×240 software frame buffer. The platform shows it on the
screen, scaling it by an integer factor without smoothing.

## Screen size

| Constant        | Value |
|-----------------|-------|
| `SCREEN_WIDTH`  | `320` |
| `SCREEN_HEIGHT` | `240` |

## Colors

```ts
type Color = number;
function rgb(r: number, g: number, b: number): Color;
function rgba(r: number, g: number, b: number, a: number): Color;
```

Components range from 0 to 255. A color is a 32-bit number; you do not need to
know its internal layout: create colors only through `rgb`/`rgba`.

There is no color blending: `fillRect`, `setPixel`, `clear` and `blit` simply
replace pixels, and for sprites alpha works as "draw / do not draw" (see
[sprites](#sprites)).

```ts
const SKY = rgb(16, 24, 48);
```

### `mixColor`

```ts
function mixColor(from: Color, to: Color, t: number): Color;
```

A color between `from` and `to`: `from` at `t = 0`, `to` at `t = 1`, and in
between each component (including alpha) is interpolated linearly, with rounding.
This is how smooth changes (a flash, a fade, a pulse) are made without blending
while drawing: the game itself picks the intermediate color and draws with it as
with any other. `t` outside 0…1 is not clamped; pass a value from that range
(for example, the result of an easing function).

```ts
import { easeInOutQuad, mixColor } from 'age';

// a bar segment smoothly fades to the background color and lights up again
const glow = easeInOutQuad(pulse); // pulse is from 0 to 1
screen.fillRect(x, y, w, h, mixColor(BACKGROUND, FILL, glow));
```

## `FrameBuffer`

The buffer that `draw` receives. All coordinates are rounded down to integers.
Drawing outside the screen is safe: the excess is clipped.

| Member | Description |
|--------|-------------|
| `width`, `height` | Buffer size (320×240). |
| `clear(color)` | Fill the whole buffer with a color. |
| `darken(color, amount)` | [Darken](#darkening) the whole buffer: shift all pixels towards `color`; `amount` is from 0 (unchanged) to 1 (solid `color`). Expensive, not for every frame. |
| `setPixel(x, y, color)` | Set one pixel. |
| `fillRect(x, y, w, h, color)` | Fill a rectangle. `(x, y)` is the top-left corner. |
| `fillCircle(x, y, radius, color)` | A filled circle. `(x, y)` is the center pixel, so the diameter is `radius * 2 + 1`. `radius` is rounded down too. |
| `drawLine(x0, y0, x1, y1, width, color)` | A line segment `width` thick, at any angle. Coordinates may be fractional; the thickness is at least 1 px. The ends are cut horizontally or vertically, not across the segment. Faster than drawing a line point by point. |
| `strokeRect(x, y, w, h, color)` | A 1 px frame along the edge of the same rectangle as `fillRect`; the inside is unchanged. |
| `drawSprite(sprite, x, y)` | Draw a [sprite](#sprites) with its top-left corner at `(x, y)`, with transparency. |
| `drawSpriteCentered(sprite, x, y)` | The same, but the sprite's center goes to `(x, y)`. Coordinates may be fractional: the position is rounded to the nearest pixel. |
| `drawSpriteTransformed(sprite, x, y, transform)` | Draw a sprite with [rotation and flipping](#rotation-and-flipping): the sprite's pivot point goes to `(x, y)`. |
| `blit(src, x, y)` | Copy a [`Bitmap`](#bitmap) (an image or another buffer) so that its top-left corner is at `(x, y)`. Pixels are replaced as is, without transparency. Parts past the edges are clipped. |
| `copyRecolored(src, colors)` | [Copy with color replacement](#color-replacement): `src` is an image of the same size, `colors` is a `Map` "color in the image → new color". |
| `new FrameBuffer(width?, height?)` | Create your own buffer (320×240 by default), for example to draw something in advance and then copy it with `blit`. |
| `pixels` | Raw pixels (`Uint32Array`, row by row). For fast drawing; usually not needed. |

```ts
screen.clear(SKY);
screen.fillRect(10, 200, 300, 40, rgb(40, 120, 40));
```

### Color replacement

`copyRecolored` recolors a finished image: for example, day turns to night, or
an enemy flashes white when hit. This is much cheaper than drawing the image
again. Colors that are not in `colors` stay the same.

```ts
const image = new FrameBuffer(original.width, original.height);
const sprite = new Sprite(image);
image.copyRecolored(original, new Map([[DAY_GRASS, NIGHT_GRASS]]));
```

The same `sprite` can still be drawn after another recoloring if transparent
areas stayed transparent and opaque ones opaque: the sprite's shape is
remembered the first time it is drawn.

### Darkening

`darken` is for dimming the game under a menu. The engine has no semi-transparent
fills, so it recalculates the pixels themselves, which takes much longer than
ordinary drawing. Darken the frame once, when the menu opens, and then copy the
finished picture. This works if the game under the menu is paused.

```ts
if (!this.backdrop) {
  this.backdrop = new FrameBuffer();
  this.drawGame(this.backdrop);
  this.backdrop.darken(rgb(10, 7, 14), 0.6);
}
screen.blit(this.backdrop, 0, 0);
this.menu.draw(screen, 100);
// When the menu closes: this.backdrop = null.
```

## `Bitmap`

Any rectangular image: `width`, `height` and `pixels`. Images from
[`assets.image()`](assets.md) are `Bitmap`s; `FrameBuffer` is a `Bitmap` too, so
it can be used as a source for `blit` and sprites.

## Sprites

A sprite is a rectangular area of an image that can be drawn on the screen. A
sprite does not store a position: the game decides where to draw it.

```ts
const hero = new Sprite(assets.image('sprites/hero.png'));
screen.drawSprite(hero, x, y);
```

### `new Sprite(image, region?)`

| Parameter | Description |
|-----------|-------------|
| `image` | The image (`Bitmap`). |
| `region` | Optional. `{ x, y, width, height }`: a part of the image. The whole image by default. If the area extends past the image, it is an error. |

Sprite fields: `image`, `x`, `y`, `width`, `height`.

### `sprite.crop(x, y, width, height)`

A new sprite that is a part of this one. Coordinates are counted from the
top-left corner of the sprite, not of the image. If the area extends past the
sprite or is empty, it is an error.

Create cropped sprites in advance (in `resources.ts`), not on every frame. The
first drawing of a sprite is slower than the rest: the engine remembers where
its transparent pixels are. For a new sprite this work is done all over again.
If there are few variants, slice them all at once:

```ts
// draining[n] is the heart without its top n rows
const draining = [];
for (let n = 0; n < heart.height; n++) {
  draining.push(heart.crop(0, n, heart.width, heart.height - n));
}
```

### `spriteSheet(image, frameWidth, frameHeight)`

Slices a sheet image into frames of equal size, left to right, top to bottom.
Returns an array of sprites. Incomplete frames at the right and bottom edges are
dropped.

```ts
// enemies.png is 4 frames of 16×16 in a row
const frames = spriteSheet(assets.image('sprites/enemies.png'), 16, 16);
screen.drawSprite(frames[Math.floor(tick / 8) % frames.length]!, x, y);
```

### `namedSprites(frames, names)`

Sprites by name instead of by number: `names[i]` is the name of frame
`frames[i]`. For sheets where every frame is a different picture: icons,
portraits, items. If there are fewer frames than names, it is an error at load
time; extra frames do no harm.

```ts
// icons.png is a heart, a coin, a key
const icons = namedSprites(spriteSheet(assets.image('sprites/icons.png'), 7, 7), ['heart', 'coin', 'key']);
screen.drawSprite(icons.coin, x, y);
```

For animation by frame names, see [`frameSequence`](animation.md#framesequence).

### Transparency

There is no color blending, so sprite transparency is binary:

- a pixel with alpha **128 or more** is drawn fully opaque;
- a pixel with alpha **less than 128** is not drawn.

The engine remembers which pixels of a sprite are transparent the first time it
draws that sprite; this lets `drawSprite` copy opaque runs whole and work fast.
So do not change a sprite's image after it was first drawn: if you draw into your
own `FrameBuffer` and then show it as a sprite, create a new `Sprite` after
changing the buffer (or output the buffer with `blit` if you do not need
transparency).

Semi-transparent edges that graphics editors add when anti-aliasing become hard
edges. For pixel art it is better to draw without anti-aliasing and with a fully
transparent background.

### Rotation and flipping

```ts
// For each axis, set one of the two: pivot or anchor.
interface SpriteTransform {
  angle?: number;   // degrees clockwise, 0 by default
  pivotX?: number;  // pivot point in sprite pixels, (0, 0) by default
  pivotY?: number;
  anchorX?: number; // or as a fraction of its size: 0.5 is the middle, 1 the edge
  anchorY?: number;
  flipX?: boolean;  // flip horizontally
}
screen.drawSpriteTransformed(sprite, x, y, transform);
```

- **The pivot point** is the sprite pixel the rotation goes around; on the
  screen it goes to `(x, y)`. For each axis it is set in one of two ways; using
  both at once is a compile error. A fractional result is rounded down.
  - `pivotX`, `pivotY`: in pixels, for a specific point of the drawing.
  - `anchorX`, `anchorY`: in fractions of the width and height. `(0, 0)` is the
    top-left corner, `(0.5, 0.5)` the center, `(0.5, 1)` the middle of the
    bottom edge. Values outside 0–1 are allowed too: the point is then past the
    edge of the sprite.
- **The angle** is in degrees clockwise and is rounded to an integer; it can be
  negative or greater than 360. Pixels are sampled without smoothing, like all
  pixel art: at 90°, 180° and 270° the picture is rotated exactly, at other
  angles the edges become jagged.
- **`flipX`** flips the sprite inside its rectangle, then the rotation is
  applied. The pivot point is given in the coordinates of the already flipped
  sprite.
- Transparency is the same as for `drawSprite`: alpha 128 and more is drawn.
- Without rotation and flipping the call is equivalent to
  `drawSprite(sprite, x - pivotX, y - pivotY)`; with `anchor` instead of
  `pivot`, the pixel calculated from it is used.

The picture is pixel-for-pixel identical on all platforms: angles are calculated
in integers from a table, without `Math.sin`.

```ts
// A fighter falls on their back: a 90° rotation around the heel (12, 35).
screen.drawSpriteTransformed(fighter, heelX, groundY, { angle: -90, pivotX: 12, pivotY: 35 });

// A coin swings around its center.
screen.drawSpriteTransformed(coin, x, y, { angle, anchorX: 0.5, anchorY: 0.5 });

// One frame for both facing directions: flipping instead of a second frame in the sheet.
screen.drawSpriteTransformed(walk, x, y, { flipX: facing < 0 });
```

## `Camera`

For a game whose world is larger than the screen or shown at a different scale.
The logic works in world coordinates, and the camera converts them to screen
pixels when drawing. A single-screen game does not need a camera.

A camera does not change: `movedBy` returns a new one.

| Member | Description |
|--------|-------------|
| `new Camera({ x?, y?, scale? })` | `(x, y)` is the world point at the top-left corner of the screen, `(0, 0)` by default. `scale` is how many screen pixels are in a world unit, 1 by default; `0.5` shows twice as much of the world. The scale must be greater than zero, otherwise it is an error. |
| `x`, `y`, `scale` | The same as in the constructor. |
| `toScreen(point)` | Where a world point is on the screen. The result may be fractional. |
| `visible` | The visible part of the world: `left`, `right`, `top`, `bottom` (`WorldRect`). |
| `movedBy(dx, dy)` | A new camera moved by that many **screen pixels**. When the camera moves right and down, the picture moves left and up. |
| `fillRect(screen, rect, color)` | Fill a world rectangle (`WorldRect`). |

```ts
// The camera follows the player vertically and stays within the level.
const y = clamp(player.y - SCREEN_HEIGHT / 2, 0, LEVEL_HEIGHT - SCREEN_HEIGHT);
const camera = new Camera({ y: Math.round(y) });

const { x: heroX, y: heroY } = camera.toScreen(player);
screen.drawSpriteCentered(hero, heroX, heroY);

// An enemy appears just past the right edge of the screen.
enemy.x = camera.visible.right + 16;
```

- Move the camera by whole screen pixels. With a fractional offset, objects with
  different coordinates round differently and jitter relative to each other.
- The camera converts only coordinates: it does not shrink sprites. A different
  scale needs separately drawn sprites.
- The engine has no player following: it depends on the game and is written as
  in the example.

## Text

The built-in bitmap font: a glyph is 5×8 pixels, ASCII only. Characters outside
ASCII (including Cyrillic) are drawn as `?`.

```ts
type TextContent = string | RichText;

function drawText(screen: FrameBuffer, x: number, y: number, text: TextContent, color: Color): void;
function drawTextCentered(screen: FrameBuffer, y: number, text: TextContent, color: Color, x = 0, width = screen.width): void;
function drawTextRight(screen: FrameBuffer, right: number, y: number, text: TextContent, color: Color): void;
function measureText(text: TextContent): { width: number; height: number };
```

| Function | Description |
|----------|-------------|
| `drawText` | Text with its top-left corner at `(x, y)`. `\n` starts a new line. |
| `drawTextCentered` | Text centered horizontally in the strip `x … x + width` (without them, centered on the screen). If the remainder is odd, the extra pixel is to the right of the text. Multi-line text is centered as a block by its longest line. |
| `drawTextRight` | Text aligned with its right edge to `right`: the last column of the text is `right - 1`. Multi-line text is aligned as a block by its longest line. |
| `measureText` | The size of the text in pixels, for your own alignment. |

All these functions accept both a string and `RichText` (see below).

| Constant | Value | Description |
|----------|-------|-------------|
| `GLYPH_HEIGHT` | `8` | Glyph height (including the descenders of `g`, `p`, `y`). |
| `CHAR_ADVANCE` | `6` | Step between characters. |
| `LINE_HEIGHT`  | `9` | Step between lines. |

```ts
drawText(screen, 2, 2, `SCORE ${score}`, rgb(255, 255, 255));

drawTextRight(screen, SCREEN_WIDTH - 2, 2, 'RIGHT', rgb(255, 255, 255));
// Centered on a button 60 wide with its left edge at 100.
drawTextCentered(screen, 50, 'OK', rgb(255, 255, 255), 100, 60);
```

### Text wave (`drawTextWave`)

```ts
function drawTextWave(
  screen: FrameBuffer, x: number, y: number, text: TextContent, color: Color,
  ticks: number, wave?: Partial<TextWave>,
): void;
```

Like `drawText`, but a wave runs through the letters from left to right: each one
smoothly moves up and down. Use it to highlight a selected item or an important
label. Sprites in `RichText` sway together with the letters.

`ticks` is any tick counter: the game's `ctx.tick` or a scene's own counter.

`TextWave` is passed partially; missing fields come from `DEFAULT_TEXT_WAVE`:

| Field | Default | Description |
|-------|---------|-------------|
| `amplitude` | `1` | How many pixels a letter moves up and down from the line. |
| `period` | `64` | How many ticks a letter takes to go up, down and back. Greater than 0; smaller is faster. |
| `length` | `120` | Distance between neighboring crests, px (120 is 20 letters). Greater than 0; the smaller it is, the steeper the wave, with several crests visible in a word. |

```ts
// a calm sway in the center of the screen
const x = Math.floor((SCREEN_WIDTH - measureText('CONTINUE').width) / 2);
drawTextWave(screen, x, 100, 'CONTINUE', CYAN, ctx.tick);

// a cheerful steep wave
drawTextWave(screen, 40, 60, 'YOU WIN!', GOLD, ctx.tick, { amplitude: 3, length: 48 });
```

Leave `amplitude` of spare room above and below the text: `measureText` does not
account for the wave. In [`Menu`](ui.md#menustyle) the wave is turned on with the
`selectedWave` field.

### Small font (`SmallFont`)

A 3×5 font for places where the built-in one does not fit: one and a half times
as many characters fit into the same width. Uppercase letters only (lowercase
ones are drawn as uppercase), digits and `+ - % . , ! ? : /`; any other
character is a space. `\n` and `RichText` are not supported.

```ts
class SmallFont<ColorName extends string> {
  constructor(colors: Record<ColorName, Color>);
  measure(text: string): number;
  draw(screen: FrameBuffer, x: number, y: number, text: string, color: ColorName): void;
}
```

| Method | Description |
|--------|-------------|
| `constructor` | Colors are set up front, by name. Glyphs are drawn once at creation, so create the font while loading assets, not on every frame. |
| `measure` | Width of a string in pixels. |
| `draw` | A string with its top-left corner at `(x, y)` in the color named `color`. |

| Constant | Value | Description |
|----------|-------|-------------|
| `SMALL_GLYPH_WIDTH` | `3` | Glyph width. |
| `SMALL_GLYPH_HEIGHT` | `5` | Glyph height. |
| `SMALL_CHAR_ADVANCE` | `4` | Step between characters. |

```ts
const font = new SmallFont({ normal: rgb(255, 255, 255), alert: rgb(232, 104, 92) });
font.draw(screen, 2, 2, 'LOW HP', 'alert');
```

### Word wrap (`wrapText`)

```ts
function wrapText(text: string, maxChars: number): string[];
```

Splits text into lines of at most `maxChars` characters, breaking at spaces. A
word longer than a line is not cut: it stays whole on its own line. The line
width in pixels is `maxChars * CHAR_ADVANCE`, so `maxChars` for a block `w` wide
is `Math.floor((w + 1) / CHAR_ADVANCE)`.

```ts
const lines = wrapText('SHOOT STRAIGHT UP AT THE FIRST ENEMY', 12);
// ['SHOOT', 'STRAIGHT UP', 'AT THE FIRST', 'ENEMY']
lines.forEach((line, i) => drawText(screen, x, y + i * LINE_HEIGHT, line, color));
```

### Colored spans and icons in text (`RichText`)

`RichText` is an array of spans. A span is either text (with or without its own
color) or a sprite that sits in the line like a character:

```ts
type TextSpan = { text: string; color?: Color } | { sprite: Sprite };
type RichText = readonly TextSpan[];
```

- A span without `color` gets the color passed to `drawText`. So the same text
  can be drawn in different main colors (a normal and a selected item) while the
  tinted parts keep their own color.
- A span boundary can fall in the middle of a word:
  `[{ text: 'Z', color: KEY }, { text: 'oom' }]`.
- `\n` inside spans starts a new line, as in a plain string.
- A sprite takes its own width plus a 1-pixel gap, like a character, and is
  drawn in its own colors; `color` does not affect it.
- The line height is the glyph height (8) or that of the tallest sprite in the
  line. A sprite up to 8 pixels tall does not change the line; a taller one
  expands it, and the glyphs and other sprites are centered on its height (an odd
  remainder goes above the glyph). `measureText` accounts for this.

#### Markup: `richText(names)`

Building the array by hand is verbose, so there is a string parser. `richText`
takes tables of names and returns a parsing function:

```ts
interface RichTextNames {
  colors?: Record<string, Color>;
  icons?: Record<string, Sprite>;
}
function richText(names: RichTextNames): (source: string) => RichText;
```

| Markup | Meaning |
|--------|---------|
| `{name:text}` | `text` in the color `colors[name]` |
| `{@name}` | the sprite `icons[name]` |
| `{{` | the character `{` |

An unknown name, a `{` without `}`, or a tag without `:` throws an exception: a
typo is visible immediately instead of turning into text of the wrong color.

```ts
// resources.ts, after slicing the sprites
const rich = richText({
  colors: { key: KEY_COLOR, dmg: DAMAGE },
  icons: buttonIcons({ fill: DIM, letter: BG }), // ready-made button icons, see ui.md
});
const hint = rich('{@a} attack, {@start} pause');
const desc = rich('Deal {dmg:3} damage');

// in draw
drawText(screen, 4, 220, hint, DIM);
```

Parse static labels once, while loading assets or in the scene constructor, not
on every frame. For changing text (a score) it is easier to build the array of
spans directly:

```ts
drawTextCentered(screen, 110, [{ text: 'SCORE ' }, { text: String(score), color: ACCENT }], FG);
```

Draw button icons as console buttons (A, B, Start…), not as keyboard keys: the
game does not know what the player is actually using.

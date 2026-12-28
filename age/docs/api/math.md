# Math

## `Random`

A seeded pseudorandom number generator. The same seed always gives the same
sequence, so a game that uses `Random` can be reproduced: replay a battle or a
level, or check a frame in a test. Use it for game logic instead of
`Math.random()`.

```ts
import { Random } from 'age';

const random = new Random(seed);
const damage = random.int(1, 3);       // 1, 2 or 3
const cell = random.pick(freeCells);   // a random list item
const loot = random.pickWeighted(LOOT, ({ weight }) => weight); // the larger the weight, the more often
random.shuffle(deck);                  // shuffle the deck in place
if (random.next() < 0.25) spawnBonus(); // with a 25% chance
```

| Member | Description |
|--------|-------------|
| `new Random(seed)` | Create a generator. `seed` is an integer; its low 32 bits are used. |
| `next()` | A number in `[0, 1)`. |
| `int(min, max)` | An integer in `[min, max]`, both bounds inclusive. |
| `pick(items)` | A random list item. An empty list is an error. |
| `pickWeighted(items, weightOf)` | A list item chosen by weight: `weightOf(item)` is the weight, 0 or more; twice the weight means twice as often. The weights may add up to anything. An empty list is an error. |
| `shuffle(items)` | Shuffle the list in place; all orders are equally likely. Returns the same list. If you need a copy, use `random.shuffle([...items])`. |

Every call advances the sequence. To keep the result independent of rendering,
call `Random` only from `update`, not from `draw`.

### `randomSeed`

```ts
randomSeed(): number
```

A random seed. If every playthrough should be different, make only the seed
random: everything else can still be reproduced from it.

```ts
const random = new Random(randomSeed());
```

## `clamp`

```ts
clamp(value: number, min: number, max: number): number
```

Limit `value` to the range `[min, max]`. If `min > max`, the result is `max`.

```ts
x = clamp(x, 0, SCREEN_WIDTH - hero.width);
```

## `wrap`

```ts
wrap(index: number, count: number): number
```

A circular index into a list of `count` items: after the last comes item zero,
before item zero comes the last. `count` must be greater than zero.

```ts
if (input.isRepeated(Button.Right)) selected = wrap(selected + 1, cards.length);
if (input.isRepeated(Button.Left)) selected = wrap(selected - 1, cards.length);
```

## `Point`

```ts
interface Point {
  readonly x: number;
  readonly y: number;
}
```

A point: coordinates on the screen or anywhere else. The type for parameters
such as "where it flies from" and "where it flies to" (see
[`CounterEffect`](animation.md#countereffect)).

## `distance` and `directionTo`

```ts
distance(from: Point, to: Point): number
directionTo(from: Point, to: Point): Point
```

`distance` is the distance between the points. `directionTo` is a vector of
length 1 from `from` to `to`: multiply it by the speed, and a projectile flies
to its target equally fast at any angle.

```ts
const direction = directionTo(enemy.center, player.center);
bullet.vx = direction.x * BULLET_SPEED;
bullet.vy = direction.y * BULLET_SPEED;
```

If the points coincide, there is no direction and `directionTo` returns
`(0, 0)`. A projectile with that velocity stays in place, so check this case
separately if it can happen.

## `Rect`, `overlaps`, `contains`

```ts
interface Rect {
  readonly x: number;      // top-left corner
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

overlaps(a: Rect, b: Rect): boolean
contains(outer: Rect, inner: Rect): boolean
```

A rectangle and collision checks. Coordinates may be fractional.

- `overlaps`: whether the rectangles intersect. Touching edges do not count as
  an intersection.
- `contains`: whether `inner` lies entirely inside `outer`. The edges may
  coincide.

```ts
if (overlaps(bullet.bounds, player.bounds)) player.hit();
if (!contains(ROOM, bullet.bounds)) bullet.alive = false; // flew past the wall
```

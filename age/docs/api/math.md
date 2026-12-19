# Математика

## `Random`

Генератор псевдослучайных чисел с зерном. Одно и то же зерно всегда даёт
одну и ту же последовательность, поэтому игру с `Random` можно
воспроизвести: повторить бой, уровень или проверить кадр в тесте. Для
логики игры используйте его, а не `Math.random()`.

```ts
import { Random } from 'age';

const random = new Random(seed);
const damage = random.int(1, 3);       // 1, 2 или 3
const cell = random.pick(freeCells);   // случайный элемент списка
random.shuffle(deck);                  // перемешать колоду на месте
if (random.next() < 0.25) spawnBonus(); // с вероятностью 25 %
```

| Член | Описание |
|------|----------|
| `new Random(seed)` | Создать генератор. `seed` — целое число; берутся его младшие 32 бита. |
| `next()` | Число в `[0, 1)`. |
| `int(min, max)` | Целое в `[min, max]`, обе границы включительно. |
| `pick(items)` | Случайный элемент списка. Пустой список — ошибка. |
| `shuffle(items)` | Перемешать список на месте, все порядки равновероятны. Возвращает тот же список. Нужна копия — `random.shuffle([...items])`. |

Каждый вызов сдвигает последовательность. Чтобы результат не зависел от
отрисовки, вызывайте `Random` только из `update`, не из `draw`.

### `randomSeed`

```ts
randomSeed(): number
```

Случайное зерно. Если каждая партия должна быть другой, случайным делайте
только его: всё остальное по-прежнему воспроизводится по этому зерну.

```ts
const random = new Random(randomSeed());
```

## `clamp`

```ts
clamp(value: number, min: number, max: number): number
```

Ограничить `value` диапазоном `[min, max]`. Если `min > max`, результат
равен `max`.

```ts
x = clamp(x, 0, SCREEN_WIDTH - hero.width);
```

## `wrap`

```ts
wrap(index: number, count: number): number
```

Индекс по кругу в списке из `count` элементов: за последним идёт нулевой,
перед нулевым — последний. `count` должен быть больше нуля.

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

Точка: координаты на экране или где угодно ещё. Тип для параметров вроде
«откуда вылетает» и «куда летит» (см. [`CounterEffect`](animation.md#countereffect)).

## `distance` и `directionTo`

```ts
distance(from: Point, to: Point): number
directionTo(from: Point, to: Point): Point
```

`distance` — расстояние между точками. `directionTo` — вектор длины 1 от
`from` к `to`: умножьте его на скорость, и снаряд полетит к цели одинаково
быстро под любым углом.

```ts
const direction = directionTo(enemy.center, player.center);
bullet.vx = direction.x * BULLET_SPEED;
bullet.vy = direction.y * BULLET_SPEED;
```

Если точки совпадают, направления нет и `directionTo` возвращает `(0, 0)`.
Снаряд с такой скоростью останется на месте, поэтому этот случай
проверяйте отдельно, если он возможен.

## `Rect`, `overlaps`, `contains`

```ts
interface Rect {
  readonly x: number;      // левый верхний угол
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

overlaps(a: Rect, b: Rect): boolean
contains(outer: Rect, inner: Rect): boolean
```

Прямоугольник и проверки столкновений. Координаты могут быть дробными.

- `overlaps` — пересекаются ли прямоугольники. Касание краями
  пересечением не считается.
- `contains` — лежит ли `inner` целиком внутри `outer`. Края могут совпадать.

```ts
if (overlaps(bullet.bounds, player.bounds)) player.hit();
if (!contains(ROOM, bullet.bounds)) bullet.alive = false; // вылетел за стену
```

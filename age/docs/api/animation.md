# Анимация

Два вида анимации:

- [`Tween`](#tween) — плавное изменение числа во времени: позиции,
  прозрачности, масштаба — чего угодно.
- [`SpriteAnimator`](#спрайтовая-анимация) — покадровая смена спрайтов:
  ходьба, взрыв, мигание; `frameSequence` и `animationFrame` — для анимаций
  покоя из листа кадров.

Ритмы для мигания и пульсации чего угодно — [`blink`](#blink) и
[`pingPong`](#pingpong).

Готовые эффекты:

- [`SpriteFlights`](#spriteflights) — спрайты, которые летят на свои места:
  карты из колоды, покупка в инвентарь.
- [`CounterEffect`](#countereffect) — счётчик (деньги, здоровье), который
  показывает изменения: «+N» / «-N», вспышку и иконки, летящие к нему.

Волна, бегущая по буквам текста, — [`drawTextWave`](graphics.md#волна-по-тексту-drawtextwave).

Все они считают время в шагах логики (тиках, 60 в секунду), поэтому
анимация детерминирована и не зависит от частоты кадров.

## `Tween`

Число, которое за `duration` тиков проходит путь от `from` до `to`.

```ts
import { Tween, easeOutQuad } from 'age';

const slide = new Tween(0, 100, 30, easeOutQuad); // 0 → 100 за полсекунды

// в update:
slide.update();

// в draw:
screen.drawSprite(sprite, slide.value, 50);
```

### Конструктор

```ts
new Tween(from: number, to: number, duration: number, easing?: Easing)
```

| Параметр | Описание |
|----------|----------|
| `from`, `to` | Начальное и конечное значение. `to` может быть меньше `from`. |
| `duration` | Длительность в тиках. `0` или меньше — анимация сразу завершена, `value === to`. |
| `easing` | [Функция сглаживания](#сглаживание). По умолчанию `linear`. |

### Члены

| Член | Описание |
|------|----------|
| `update()` | Продвинуть анимацию на один тик. Вызывать из `update` игры или сцены. После завершения ничего не делает. |
| `value` | Текущее значение с учётом сглаживания. До первого `update` — `from`, после завершения — ровно `to`. |
| `progress` | Доля пройденного времени без сглаживания, от 0 до 1. |
| `isDone` | Закончилась ли анимация. |
| `finish()` | Сразу перейти в конец: `value` станет `to`. |
| `from`, `to`, `duration`, `easing` | Параметры из конструктора. |

`value` может быть дробным. `FrameBuffer.drawSprite` округляет координаты
вниз; если нужна симметрия при движении в обе стороны, округляйте сами через
`Math.round`.

### Пример: движение по сетке

Логическая позиция меняется сразу, а при рисовании объект сдвигается назад на
оставшуюся часть пути:

```ts
const remaining = new Tween(1, 0, 6, easeOutQuad); // сколько клетки осталось

// в draw:
const x = (cell.x - dx * remaining.value) * TILE_SIZE;
const y = (cell.y - dy * remaining.value) * TILE_SIZE;
```

Так игра в `games/crates` двигает игрока и ящик.

## `lerp`

```ts
lerp(from: number, to: number, t: number): number
```

Линейная интерполяция: при `t = 0` — `from`, при `t = 1` — `to`. Пригодится,
чтобы своей функцией смешать два значения по `progress` или `value`.

### `lerpPoint`

```ts
lerpPoint(from: Point, to: Point, t: number): Point
```

То же для точки: `lerp` по `x` и по `y`. Для полёта спрайта из точки в
точку по `Tween`. Координаты не округляются: округлите их сами, где
рисуете.

```ts
const { x, y } = lerpPoint(from, to, flight.value);
screen.drawSprite(coin, Math.round(x), Math.round(y));
```

## Сглаживание

`Easing` — функция `(t: number) => number`, которая принимает долю времени от
0 до 1 и возвращает долю пути (0 в начале, 1 в конце). Можно передать в
`Tween` свою.

| Функция | Характер движения |
|---------|-------------------|
| `linear` | Равномерно. |
| `easeInQuad` | Разгон с места. |
| `easeOutQuad` | Быстрый старт, плавная остановка. Хорошо для откликов на нажатие. |
| `easeInOutQuad` | Разгон и плавная остановка. |
| `easeOutCubic` | Как `easeOutQuad`, но остановка мягче. |

### `arc`

```ts
arc(t: number): number
```

Высота прыжка по параболе: 0 в начале и в конце, 1 в середине. Это не
`Easing`: значение возвращается к нулю. Умножьте на высоту прыжка в пикселях
и вычтите из `y`:

```ts
const t = jump.progress;
const { x, y } = lerpPoint(from, to, t);
screen.drawSprite(frog, Math.round(x), Math.round(y - 12 * arc(t)));
```

## Спрайтовая анимация

### `SpriteAnimation`

Описание анимации — обычный объект, его удобно создать один раз при загрузке
ресурсов:

```ts
interface SpriteAnimation {
  frames: readonly Sprite[];  // кадры по порядку, хотя бы один
  frameDuration: number;      // сколько тиков показывать каждый кадр
  loop?: boolean;             // повторять по кругу; по умолчанию true
}
```

Кадры обычно нарезают из листа спрайтов через
[`spriteSheet`](graphics.md). Анимация из одного кадра с `frameDuration: 0` —
просто неподвижная картинка; так удобно описать позу «стоит», чтобы
переключаться между ней и ходьбой одним и тем же `play`.

### `frameSequence`

```ts
frameSequence(frames, names, sequence, frameDuration, loop = true): SpriteAnimation
```

Анимация из листа кадров по именам. `names[i]` — имя кадра `frames[i]`,
`sequence` — в каком порядке их показывать. У `SpriteAnimation` одна
длительность на кадр, поэтому долгая поза — повтор имени подряд. Имя,
которого нет в `names`, — ошибка при загрузке.

```ts
const IDLE_FRAMES = ['rest', 'breathe', 'blink'] as const;

// стоит, дважды «вдыхает», моргает; каждый шаг — 8 тиков
const idle = frameSequence(
  spriteSheet(image, 16, 16),
  IDLE_FRAMES,
  ['rest', 'rest', 'rest', 'breathe', 'breathe', 'rest', 'rest', 'blink'],
  8,
);
```

### `animationFrame`

```ts
animationFrame(animation: SpriteAnimation, ticks: number): Sprite
```

Кадр анимации через `ticks` тиков от начала — по тем же правилам, что у
`SpriteAnimator`, но без своего состояния. Удобно, когда объектов много и
заводить каждому аниматор незачем: кадр считается по счётчику тиков сцены.
Чтобы одинаковые фигуры двигались не в такт, к счётчику прибавляют сдвиг:

```ts
screen.drawSprite(animationFrame(idle, ticks + index * 7), x, y);
```

### `SpriteAnimator`

Проигрывает одну анимацию за раз и знает, какой кадр показывать сейчас.

```ts
import { SpriteAnimator, spriteSheet, type SpriteAnimation } from 'age';

const frames = spriteSheet(assets.image('sprites/hero.png'), 16, 16);
const idle: SpriteAnimation = { frames: [frames[0]!], frameDuration: 0 };
const walk: SpriteAnimation = { frames: frames.slice(1, 5), frameDuration: 6 };

const hero = new SpriteAnimator(idle);

// в update:
hero.play(isWalking ? walk : idle);
hero.update();

// в draw:
screen.drawSprite(hero.frame, x, y);
```

| Член | Описание |
|------|----------|
| `new SpriteAnimator(animation, startTick?)` | Создать и сразу начать проигрывать `animation`. `startTick` — с какого тика начать (по умолчанию 0): так одинаковые анимации разных объектов идут не в такт. |
| `play(animation, restart?)` | Переключиться на другую анимацию с первого кадра. Если она уже играет, ничего не делает — её можно вызывать каждый тик. `restart: true` — начать заново, даже если это та же анимация. |
| `update()` | Продвинуть на один тик. Вызывать из `update` игры или сцены. |
| `frame` | Текущий кадр (`Sprite`) — передать в `drawSprite`. |
| `frameIndex` | Номер текущего кадра в `animation.frames`. |
| `isDone` | Закончилась ли анимация с `loop: false` (останавливается на последнем кадре). Зацикленная не заканчивается никогда. |
| `animation` | Анимация, которая играет сейчас. |

«Та же анимация» — тот же объект, поэтому описания анимаций создавайте один
раз, а не в каждом `update`.

В `games/crates` так сделан игрок: у каждого из четырёх направлений свои
анимации «стоит», «идёт» и «толкает» (`games/crates/player.ts`).

## `blink`

```ts
blink(ticks: number, period: number): boolean
```

Ритм мигания: `true` первые `period` тиков, затем `false` столько же, и так
по кругу. При `ticks = 0` — `true`. Мигать может что угодно — текст, рамка,
спрайт: игра сама решает, что рисовать в каждой фазе.

```ts
import { blink, drawTextCentered, TICKS_PER_SECOND } from 'age';

// «PRESS START» мигает раз в секунду: полсекунды виден, полсекунды нет
if (blink(ctx.tick, TICKS_PER_SECOND / 2)) drawTextCentered(screen, 132, 'PRESS START', color);

// подсветка переключается между двумя стилями
const style = blink(ticks, 12) ? BRIGHT : DIM;
```

`ticks` — любой счётчик тиков: `ctx.tick` игры или свой счётчик сцены, если
мигание должно начинаться с определённого момента (тогда первая фаза всегда
«вкл»).

## `pingPong`

```ts
pingPong(ticks: number, period: number): number
```

Плавный ритм «туда и обратно»: число от 0 линейно растёт до 1 к середине
`period` и возвращается к 0, и так по кругу. При `ticks = 0` — 0. Для
пульсации: смешать цвета через [`mixColor`](graphics.md#mixcolor), пройти
по ступеням палитры, покачать спрайт. Сглаживание — любой функцией из
[раздела выше](#сглаживание).

```ts
import { easeInOutQuad, mixColor, pingPong } from 'age';

// деление полосы плавно гаснет и разгорается раз в 50 тиков
const glow = easeInOutQuad(1 - pingPong(ticks, 50));
screen.fillRect(x, y, 4, 4, mixColor(EMPTY, FULL, glow));

// рамка проходит по ступеням палитры туда и обратно, по 5 тиков на ступень
const last = STEPS.length - 1;
const color = STEPS[Math.round(pingPong(ticks, last * 2 * 5) * last)]!;
```

## `SpriteFlights`

Спрайты, которые летят каждый на своё место: карты из колоды, покупка в
инвентарь, кубики в запас. Модель игры меняется сразу, а на экране место
остаётся пустым, пока спрайт до него не долетит.

```ts
import { SpriteFlights, easeOutQuad } from 'age';

const flights = new SpriteFlights<number>(); // ключ — номер места в руке

// карта уже в руке, но ещё летит
hand.cards.forEach((card, slot) => {
  flights.launch({
    key: slot,
    sprite: card.sprite,
    from: DECK_CENTER,
    to: slotCenter(slot),
    ticks: 20,
    easing: easeOutQuad,
    delay: slot * 4, // друг за другом
  });
});

// в update:
flights.update();
if (flights.isFlying) return; // ввод ждёт

// в draw:
hand.cards.forEach((card, slot) => {
  if (!flights.isFlyingTo(slot)) drawCard(screen, card, slot);
});
flights.draw(screen); // поверх остального
```

### Члены

| Член | Описание |
|------|----------|
| `launch(flight)` | Отправить спрайт в полёт. |
| `update()` | Продвинуть все полёты на тик. Долетевшие убираются. |
| `draw(screen)` | Нарисовать спрайты в полёте. Ещё не вылетевшие не видны. |
| `isFlying` | Летит ли или ждёт вылета хоть один спрайт. |
| `isFlyingTo(key)` | Летит ли спрайт к этому месту или ещё ждёт вылета: место пока рисуют пустым. |

### `SpriteFlight`

| Поле | Описание |
|------|----------|
| `key` | Имя места: число, строка или объект игры. Сравнивается через `===`. |
| `sprite` | Что летит. |
| `from`, `to` | Где **центр** спрайта в начале и в конце. |
| `ticks` | Сколько тиков длится полёт. |
| `easing` | Необязательно. [Функция сглаживания](#сглаживание), по умолчанию `linear`. |
| `delay` | Необязательно. Сколько тиков ждать вылета, по умолчанию 0. |

## `CounterEffect`

Счётчик на экране со своим показанным числом. Модель игры меняется сразу, а
счётчик догоняет её с анимацией:

- `change(amount)` — число меняется сразу; так показывают потери и
  траты;
- `launch(from, amount)` — из точки `from` вылетают иконки (не больше
  `maxFlying`, сумма делится между ними) и по дуге летят к счётчику;
  каждая, долетев, прибавляет свою долю.

Каждое изменение подсвечивает число (`flash`), при прибавке счётчик
подпрыгивает (`jumpY`), при потере дрожит (`shakeX`), а рядом уплывает
надпись «+N» или «-N» (`deltaLabel`): прибавка вверх, потеря вниз. Пока
надпись видна, изменения того же знака складываются в ней.

Число и надпись рисует [`drawCounter`](ui.md#drawcounter). Если нужен совсем
другой вид, рисуйте их сами по `shown`, `flash` и `deltaLabel`.

```ts
import { CounterEffect, drawCounter, type CounterStyle, type Point } from 'age';

const GOLD_STYLE: CounterStyle = { color: GOLD, flash: { gain: BRIGHT, loss: RED } };
const GOLD_AT: Point = { x: 290, y: 12 }; // центр счётчика: сюда летят монеты
const gold = new CounterEffect(hero.gold, GOLD_AT);

// в update: модель уже изменилась
const before = hero.gold;
openChest(hero);
gold.launch(chestCenter, hero.gold - before);
// ...
gold.update();

// в draw
drawCounter(screen, 280, 8, gold, GOLD_STYLE);
gold.drawFlying(screen, coinSprite);
```

### Члены

| Член | Описание |
|------|----------|
| `new CounterEffect(initial, target, options?)` | `initial` — начальное число, `target` — точка на экране, куда летят иконки (центр счётчика). |
| `shown` | Число, которое сейчас показывать. |
| `change(amount)` | Изменить показанное число сразу. `0` ничего не делает. |
| `launch(from, amount)` | Выпустить `amount` иконками из точки `from`. `amount` ≤ 0 ничего не делает. |
| `update()` | Продвинуть на тик. Вызывать каждый тик, пока счётчик на экране. |
| `drawFlying(screen, sprite)` | Нарисовать иконки в полёте: центр спрайта идёт по дуге. Рисовать поверх остального. |
| `flash` | `'gain'`, `'loss'` или `null` — подсвечено ли число и чем. |
| `shakeX` | Сдвиг по x (−1 или 1), пока счётчик подсвечен потерей; иначе 0. |
| `jumpY` | Сдвиг по y (−1), пока счётчик подсвечен прибавкой; иначе 0. Вместе с `shakeX` — чтобы иконка рядом двигалась с числом. |
| `deltaLabel` | `{ text, offsetY, kind }` — надпись «+N» / «-N» и её смещение по y, или `null`. |
| `isFlying` | Летят ли к счётчику иконки. |
| `reset(value)` | Без анимации показать `value`, убрать иконки в полёте и подсветку. |

### `CounterEffectOptions`

Передаются частично, недостающие — из `DEFAULT_COUNTER_EFFECT_OPTIONS`.
Время — в тиках.

| Поле | По умолчанию | Описание |
|------|--------------|----------|
| `maxFlying` | `8` | Больше иконок за один `launch` не вылетает. |
| `flightTicks` | `40` | Время полёта одной иконки. |
| `launchInterval` | `5` | Пауза между вылетами иконок. |
| `arcHeight` | `34` | Насколько дуга поднимается над точкой вылета, px. |
| `spread` | `7` | Разлёт иконок в стороны, px. |
| `gainFlashTicks` | `10` | Сколько подсвечена прибавка. |
| `lossFlashTicks` | `24` | Сколько подсвечена потеря. |
| `deltaTicks` | `50` | Сколько видна надпись «+N» / «-N». |
| `deltaDrift` | `6` | На сколько пикселей надпись уплывает. |

Так сделаны счётчики здоровья и золота в `games/maw` и стеки игроков в
`games/poker`.

# Анимация

Два вида анимации:

- [`Tween`](#tween) — плавное изменение числа во времени: позиции,
  прозрачности, масштаба — чего угодно.
- [`SpriteAnimator`](#спрайтовая-анимация) — покадровая смена спрайтов:
  ходьба, взрыв, мигание.

И ритм вкл/выкл для мигания чего угодно — [`blink`](#blink).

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
| `new SpriteAnimator(animation)` | Создать и сразу начать проигрывать `animation`. |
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

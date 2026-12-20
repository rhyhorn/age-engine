# Сцены

Сцена — отдельный экран игры со своей логикой и отрисовкой: титульный
экран, уровень, экран настроек, Game Over. В каждый момент активна одна
сцена. `SceneManager` хранит текущую сцену и переключает их.

## Подключение

Игра создаёт `SceneManager` с первой сценой и передаёт ему `update` и `draw`.
`SceneManager` создают внутри [фабрики игры](game.md#gamefactory), а не на
верхнем уровне модуля:

```ts
import { SceneManager, type Game } from 'age';
import { TitleScene } from './TitleScene.ts';

export default function createGame(): Game {
  const scenes = new SceneManager(new TitleScene());
  return {
    title: 'My Game',
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}
```

Если сценам нужны ресурсы, создайте `SceneManager` в `init` после загрузки и
передайте ресурсы первой сцене в конструкторе. Как это сделать — в разделе
[объект `Resources`](assets.md#рекомендуемый-способ-объект-resources).

## `Scene`

```ts
interface Scene {
  enter?(ctx: SceneContext): void;
  exit?(ctx: SceneContext): void;
  update(ctx: SceneContext): void;
  draw(screen: FrameBuffer, ctx: SceneContext): void;
}
```

| Метод | Когда вызывается |
|-------|------------------|
| `enter` | Необязательно. Когда сцена становится активной — до её первых `update` и `draw`. Здесь готовят состояние сцены. |
| `exit` | Необязательно. Когда сцену сменяет другая (при анимированном переходе — после его окончания). |
| `update` | Каждый шаг логики, пока сцена активна. Во время анимированного перехода не вызывается. |
| `draw` | Каждый кадр, пока сцена активна или участвует в переходе. Может быть вызван раньше первого `update` — состояние должно быть готово уже после `enter`. |

Сцену удобно делать классом. Всё, что сцене нужно и что не зависит от
контекста (ресурсы, номер уровня), передавайте в конструктор: тогда поля
готовы сразу и могут быть `readonly`. В `enter` остаётся только то, что
требует `SceneContext`, например пункты меню, которые вызывают
`scenes.switchTo`.

```ts
import { Button, drawTextCentered, rgb, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { TitleScene } from './TitleScene.ts';

export class PlayScene implements Scene {
  update({ input, scenes }: SceneContext): void {
    if (input.isPressed(Button.B)) scenes.switchTo(new TitleScene());
  }

  draw(screen: FrameBuffer): void {
    screen.clear(rgb(0, 0, 0));
    drawTextCentered(screen, 116, 'PLAYING', rgb(255, 255, 255));
  }
}
```

## `SceneContext`

Всё из [`GameContext`](game.md#gamecontext) (`input`, `tick`, `assets`, `save`) плюс:

| Поле | Описание |
|------|----------|
| `scenes` | `SceneManager` — чтобы сцена могла переключиться на другую. |

## `SceneManager`

| Член | Описание |
|------|----------|
| `new SceneManager(initial)` | Создать с первой сценой. Её `enter` вызовется при первом `update` или `draw`. |
| `switchTo(scene, transition?)` | Запросить переход на другую сцену. Без `transition` — мгновенно, с ним — [анимированно](#анимированный-переход). Во время анимированного перехода вызов игнорируется. |
| `current` | Активная сцена. Во время перехода — уже новая. |
| `isTransitioning` | Идёт ли сейчас анимированный переход. |
| `update(ctx)`, `draw(screen, ctx)` | Вызывать из `update` и `draw` игры. |

### Как происходит переход

`switchTo` не переключает сцену сразу. Переход выполняется, когда текущий
`update` сцены закончился:

1. `exit` старой сцены;
2. `enter` новой;
3. со следующего шага `update` и `draw` получает новая сцена.

Поэтому новая сцена не видит нажатие, которое вызвало переход: если Start
на титульном экране открывает уровень, а Start на уровне ставит паузу,
одно нажатие не сделает и то, и другое.

Если `switchTo` вызвали несколько раз за шаг, побеждает последний вызов.
`switchTo` можно вызвать и из `enter` — тогда сразу последует ещё один
переход.

### Анимированный переход

```ts
import { slideLeft, slideRight } from 'age';

scenes.switchTo(new PlayScene(), slideLeft());    // старая уезжает влево, новая въезжает справа
scenes.switchTo(new TitleScene(), slideRight(30)); // наоборот, за 30 шагов
```

| Эффект | Описание |
|--------|----------|
| `slideLeft(duration?)` | Сдвиг влево: старая сцена уходит за левый край, новая въезжает справа. |
| `slideRight(duration?)` | Сдвиг вправо: старая уходит за правый край, новая въезжает слева. |

`duration` — длительность в шагах логики, по умолчанию
`DEFAULT_TRANSITION_DURATION` (20 шагов ≈ 1/3 секунды). `0` — мгновенный
переход.

Порядок при анимированном переходе отличается от мгновенного, потому что на
экране видны обе сцены сразу:

1. `enter` новой сцены — сразу после `update`, в котором вызвали `switchTo`;
2. `duration` шагов: обе сцены рисуются (`draw`), но ни одна не обновляется
   (`update` не вызывается) — картинки «заморожены»;
3. `exit` старой сцены;
4. со следующего шага `update` получает новая сцена.

Нажатия кнопок во время перехода никуда не попадают. Вызовы `switchTo` во
время перехода (в том числе из `enter` новой сцены) игнорируются.

#### Свой эффект

Эффект — объект `Transition`:

```ts
interface Transition {
  readonly duration: number;
  compose(screen: FrameBuffer, from: FrameBuffer, to: FrameBuffer, progress: number): void;
}
```

`compose` вызывается каждый кадр перехода: `from` и `to` — готовые кадры
старой и новой сцены, `progress` растёт от `0` до `1`. Задача — собрать из
них итоговый кадр в `screen`, например через
[`blit`](graphics.md#framebuffer):

```ts
const slideUp = (duration = 20): Transition => ({
  duration,
  compose(screen, from, to, progress) {
    const offset = Math.round(progress * screen.height);
    screen.blit(from, 0, -offset);
    screen.blit(to, 0, screen.height - offset);
  },
});
```

### Новая сцена или та же

`switchTo` принимает любой объект сцены:

- `switchTo(new PlayScene())` — сцена начинается заново, состояние чистое.
- `switchTo(savedScene)` — та же сцена со своим состоянием. `enter` всё
  равно вызовется снова — не сбрасывайте в нём то, что должно сохраниться.

### Сцены, ссылающиеся друг на друга

Титульная сцена открывает игровую, игровая возвращает на титульную — файлы
импортируют друг друга. Это работает, пока сцены используют друг друга
только внутри методов (`new TitleScene()` в `update`), а не на верхнем
уровне модуля.

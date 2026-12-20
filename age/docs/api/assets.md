# Ресурсы

Ресурсы игры (картинки, а позже звуки, карты, шрифты) лежат в папке
`assets/` внутри папки игры. Игра обращается к ним по пути относительно
этой папки: `games/my-game/assets/sprites/hero.png` → `'sprites/hero.png'`.

Регистрировать файлы не нужно: всё, что лежит в `assets/`, доступно игре.
Ресурсы других игр недоступны.

## Загрузка

Загрузка асинхронная, а `update` и `draw` синхронные. Поэтому ресурсы
загружают заранее — в `init` игры: движок дождётся окончания `init` и только
потом запустит цикл. Если это долго, игрок видит
[экран загрузки](game.md#экран-загрузки).

### Рекомендуемый способ: объект `Resources`

Загрузите всё в `init` и сразу превратите картинки в то, что нужно игре:
спрайты, нарезанные листы кадров, анимации. Получится один типизированный
объект, который сцены принимают в конструкторе:

```ts
// games/my-game/resources.ts
import { Sprite, spriteSheet, type Assets } from 'age';

export interface Resources {
  readonly hero: Sprite;
  readonly coins: readonly Sprite[];
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [hero, coins] = await Promise.all([
    assets.loadImage('sprites/hero.png'),
    assets.loadImage('sprites/coins.png'),
  ]);
  return { hero: new Sprite(hero), coins: spriteSheet(coins, 8, 8) };
}
```

```ts
// games/my-game/main.ts
import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { TitleScene } from './scenes/TitleScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;
  return {
    title: 'My Game',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new TitleScene(resources));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}
```

```ts
// games/my-game/scenes/TitleScene.ts
export class TitleScene implements Scene {
  private readonly resources: Resources;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  draw(screen: FrameBuffer): void {
    screen.drawSprite(this.resources.hero, 10, 10);
  }
  // ...
}
```

Что это даёт:

- пути к файлам записаны в одном месте — в `resources.ts`;
- опечатку в имени поля находит проверка типов, а не запуск игры;
- листы кадров нарезаются один раз, а не при каждом входе в сцену;
- сцене не нужен `enter`, чтобы достать картинки, и её поля могут быть
  `readonly`.

### Доступ по пути

Загруженную картинку можно взять и синхронно, по пути: `assets.image(path)`.
Это удобно, если ресурсов много и заводить поле под каждый неудобно:

```ts
await assets.loadImages(['sprites/hero.png', 'sprites/enemies.png']);
// позже, где угодно:
const hero = new Sprite(assets.image('sprites/hero.png'));
```

## `Assets`

Доступен как `ctx.assets` в `init`, `update`, `draw` игры и во всех методах
сцен.

| Метод | Описание |
|-------|----------|
| `loadImage(path)` | Загрузить PNG. Возвращает `Promise<Bitmap>`. Повторный вызов с тем же путём не загружает файл заново. |
| `loadImages(paths)` | Загрузить несколько картинок параллельно. |
| `image(path)` | Уже загруженная картинка ([`Bitmap`](graphics.md#bitmap)). Если она не загружена — ошибка с именем файла. |
| `isLoaded(path)` | Загружена ли картинка. |
| `onProgress` | Занято движком: через него во время `init` обновляется экран загрузки. |
| `bytesUsed` | Сколько байт занимают загруженные картинки (4 байта на пиксель). Это же значение показывает [режим отладки](../debug.md). |

Если файла нет в `assets/` или он повреждён, `loadImage` завершается
ошибкой, и игра не запустится — сообщение видно на странице.

## Картинки

Поддерживается PNG:

- все типы цвета: RGBA, RGB, оттенки серого (с альфой и без), палитра;
- глубина 1, 2, 4, 8 и 16 бит (16 бит округляется до 8);
- прозрачность через альфа-канал и через `tRNS` (прозрачные цвета палитры,
  цветовой ключ);
- быстрее всего загружается RGBA с глубиной 8 бит: на приставке разница в
  несколько раз;
- **не поддерживается** interlaced PNG (чересстрочный) — сохраняйте без
  этой опции.

Как пиксели с полупрозрачностью рисуются на экране — см.
[спрайты](graphics.md#спрайты).

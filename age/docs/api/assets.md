# Ресурсы

Ресурсы игры (картинки, а позже звуки, карты, шрифты) лежат в папке
`assets/` внутри папки игры. Игра обращается к ним по пути относительно
этой папки: `games/my-game/assets/sprites/hero.png` → `'sprites/hero.png'`.

Регистрировать файлы не нужно: всё, что лежит в `assets/`, доступно игре.
Ресурсы других игр недоступны.

## Загрузка

Загрузка асинхронная, а `update` и `draw` синхронные. Поэтому ресурсы
загружают заранее — в `init` игры: движок дождётся окончания `init` и только
потом запустит цикл.

```ts
import { SceneManager, type Game } from 'age';

const scenes = new SceneManager(new TitleScene());

const game: Game = {
  title: 'My Game',
  init: ({ assets }) => assets.loadImages(['sprites/hero.png', 'sprites/enemies.png']),
  update: (ctx) => scenes.update(ctx),
  draw: (screen, ctx) => scenes.draw(screen, ctx),
};
```

После загрузки картинка берётся синхронно, где угодно:

```ts
enter({ assets }: SceneContext): void {
  this.hero = new Sprite(assets.image('sprites/hero.png'));
}
```

Пути удобно держать константами в одном файле игры, чтобы не опечататься
и видеть полный список для `loadImages`:

```ts
// games/my-game/assetPaths.ts
export const HERO_IMAGE = 'sprites/hero.png';
export const IMAGES = [HERO_IMAGE];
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
| `bytesUsed` | Сколько байт занимают загруженные картинки (4 байта на пиксель). Это же значение показывает [режим отладки](../debug.md). |

Если файла нет в `assets/` или он повреждён, `loadImage` завершается
ошибкой, и игра не запустится — сообщение видно на странице.

## Картинки

Поддерживается PNG:

- все типы цвета: RGBA, RGB, оттенки серого (с альфой и без), палитра;
- глубина 1, 2, 4, 8 и 16 бит (16 бит округляется до 8);
- прозрачность через альфа-канал и через `tRNS` (прозрачные цвета палитры,
  цветовой ключ);
- **не поддерживается** interlaced PNG (чересстрочный) — сохраняйте без
  этой опции.

Как пиксели с полупрозрачностью рисуются на экране — см.
[спрайты](graphics.md#спрайты).

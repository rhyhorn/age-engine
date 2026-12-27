# Документация AGE

AGE (Another Game Engine) — движок для вымышленной консоли с экраном
320×240. Игры пишутся на TypeScript и импортируют движок как `'age'`.

## Содержание

- [Быстрый старт](getting-started.md) — как создать и запустить игру.
- [Режим отладки](debug.md) — FPS, время кадра и память поверх игры (F3).
- Справочник API:
  - [Игра и игровой цикл](api/game.md) — `GameFactory`, `Game`, `GameContext`, `TICKS_PER_SECOND`.
  - [Сцены](api/scenes.md) — `Scene`, `SceneManager`, переходы между экранами.
  - [Графика](api/graphics.md) — экран, цвета, `FrameBuffer`, спрайты (в том числе с поворотом и отражением), `Camera`, текст, его выравнивание и волна по буквам (`drawTextWave`).
  - [Анимация](api/animation.md) — `Tween`, `lerp`, `lerpPoint`, функции сглаживания, `arc`, `SpriteAnimator`, `frameSequence`, `animationFrame`, `blink`, `pingPong`, `SpriteFlights`, `CounterEffect`.
  - [Ресурсы](api/assets.md) — папка `assets/`, загрузка картинок, `Assets`.
  - [Сохранение](api/save.md) — `ctx.save`, версия данных, когда записывать.
  - [Ввод](api/input.md) — кнопки консоли, `DPAD`, `DIAGONAL`, `Input`, `ButtonHold`.
  - [Интерфейс](api/ui.md) — `Menu`, `drawPanel`, `drawGauge`, `drawCounter`, `drawCorners`, `buttonIcons`, `GridLayout`.
  - [Математика](api/math.md) — `Random` (ГПСЧ с зерном), `clamp`, `wrap`, `Point`, `distance`, `directionTo`, `Rect` и столкновения (`overlaps`, `contains`).
  - [Платформа](api/platform.md) — `Platform`, `Rasterizer`: для переноса движка на новое устройство.

## Соглашения

- Всё, что описано здесь, — публичный API: экспортируется из
  `age/src/index.ts`. Остальное — внутренности движка, игры их не используют.
- Координаты — в пикселях экрана консоли, `(0, 0)` — левый верхний угол.
- Логика игры работает в шагах (тиках), 60 шагов в секунду.

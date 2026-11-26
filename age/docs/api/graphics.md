# Графика

Игра рисует в программный кадровый буфер 320×240. Платформа выводит его на
экран и масштабирует целым множителем без сглаживания.

## Размер экрана

| Константа       | Значение |
|-----------------|----------|
| `SCREEN_WIDTH`  | `320`    |
| `SCREEN_HEIGHT` | `240`    |

## Цвета

```ts
type Color = number;
function rgb(r: number, g: number, b: number): Color;
function rgba(r: number, g: number, b: number, a: number): Color;
```

Компоненты — от 0 до 255. Цвет — 32-битное число, внутреннюю раскладку
знать не нужно: создавайте цвета только через `rgb`/`rgba`.

Альфа-канал пока не смешивается: пиксель просто заменяется.

```ts
const SKY = rgb(16, 24, 48);
```

## `FrameBuffer`

Буфер, который получает `draw`. Все координаты округляются вниз до целых.
Рисование за пределами экрана безопасно — лишнее обрезается.

| Член | Описание |
|------|----------|
| `width`, `height` | Размер буфера (320×240). |
| `clear(color)` | Залить весь буфер цветом. |
| `setPixel(x, y, color)` | Закрасить один пиксель. |
| `fillRect(x, y, w, h, color)` | Залить прямоугольник. `(x, y)` — левый верхний угол. |
| `pixels` | Сырые пиксели (`Uint32Array`, построчно). Для быстрого рисования; обычно не нужен. |

```ts
screen.clear(SKY);
screen.fillRect(10, 200, 300, 40, rgb(40, 120, 40));
```

## Текст

Встроенный растровый шрифт: глиф 5×8 пикселей, только ASCII. Символы вне
ASCII (в том числе кириллица) рисуются как `?`.

```ts
function drawText(screen: FrameBuffer, x: number, y: number, text: string, color: Color): void;
function drawTextCentered(screen: FrameBuffer, y: number, text: string, color: Color): void;
function measureText(text: string): { width: number; height: number };
```

| Функция | Описание |
|---------|----------|
| `drawText` | Текст с левым верхним углом в `(x, y)`. `\n` переводит строку. |
| `drawTextCentered` | Текст, выровненный по центру экрана по горизонтали. Многострочный текст центрируется как блок по самой длинной строке. |
| `measureText` | Размер текста в пикселях — для своего выравнивания. |

| Константа | Значение | Описание |
|-----------|----------|----------|
| `GLYPH_HEIGHT` | `8` | Высота глифа (включая нижние выносные элементы `g`, `p`, `y`). |
| `CHAR_ADVANCE` | `6` | Шаг между символами. |
| `LINE_HEIGHT`  | `9` | Шаг между строками. |

```ts
drawText(screen, 2, 2, `SCORE ${score}`, rgb(255, 255, 255));

const { width } = measureText('RIGHT');
drawText(screen, SCREEN_WIDTH - width - 2, 2, 'RIGHT', rgb(255, 255, 255));
```

# Интерфейс

## `Menu`

Вертикальное меню: пункты по центру экрана, выбранный подсвечен полосой.
Стрелки ↑/↓ переключают пункты по кругу (при удержании — с
[повтором](input.md#повтор-при-удержании)), A или Start выбирают пункт.

```ts
import { Menu } from 'age';

const menu = new Menu([
  { label: 'START', onSelect: () => startGame() },
  { label: 'OPTIONS', onSelect: () => openOptions() },
  { label: 'EXIT' },
]);

const game: Game = {
  title: 'My Game',
  update({ input }) {
    menu.update(input);
  },
  draw(screen) {
    screen.clear(BG);
    menu.draw(screen, 130);
  },
};
```

### Конструктор

```ts
new Menu(items: readonly MenuItem[], style?: Partial<MenuStyle>)
```

Нужен хотя бы один пункт, иначе будет ошибка. Список пунктов после создания
не меняется — для другого набора пунктов создайте новое меню.

### `MenuItem`

| Поле | Описание |
|------|----------|
| `label` | Текст пункта (ASCII). |
| `onSelect` | Необязательно. Вызывается при нажатии A или Start на этом пункте. |

### Члены

| Член | Описание |
|------|----------|
| `update(input)` | Обработать ввод. Вызывать из `update` игры. |
| `draw(screen, top)` | Нарисовать меню. `top` — y первого пункта. |
| `selected` | Индекс выбранного пункта. Можно присвоить; значение заворачивается по кругу (`-1` — последний пункт). |
| `selectedItem` | Выбранный `MenuItem`. |
| `items` | Пункты меню. |
| `style` | Итоговый стиль (по умолчанию + переданный). |

Если нужна своя отрисовка, можно вызывать только `update`, а рисовать
самостоятельно по `items` и `selected`.

### `MenuStyle`

Передаётся частично — недостающие поля берутся из `DEFAULT_MENU_STYLE`.

| Поле | По умолчанию | Описание |
|------|--------------|----------|
| `textColor` | белый | Цвет невыбранных пунктов. |
| `selectedTextColor` | чёрный | Цвет текста выбранного пункта. |
| `barColor` | жёлтый `rgb(255, 200, 64)` | Цвет полосы выделения. |
| `itemSpacing` | `16` | Расстояние между пунктами по вертикали, px. |
| `barWidth` | `'auto'` | Ширина полосы, px. `'auto'` — по самому длинному пункту плюс `barPaddingX` с каждой стороны. |
| `barPaddingX` | `8` | Отступ полосы от текста по горизонтали (только для `'auto'`). |
| `barPaddingY` | `2` | Отступ полосы от текста сверху и снизу. |

```ts
const menu = new Menu(items, {
  textColor: FG,
  selectedTextColor: BG,
  barColor: ACCENT,
  barWidth: 80,
});
```

## `drawPanel`

```ts
drawPanel(screen: FrameBuffer, x: number, y: number, w: number, h: number, style: PanelStyle): void
```

Панель: несколько рамок по 1 px снаружи внутрь, заливка внутри и, по
желанию, светлая строка вдоль верхнего края заливки. Подходит для окон,
плашек HUD, ячеек инвентаря.

```ts
import { drawPanel, type PanelStyle } from 'age';

const WINDOW: PanelStyle = {
  borders: [DARK, ACCENT],   // внешняя рамка тёмная, под ней — цветная
  fill: BG,
  highlight: BG_LIGHT,
};

drawPanel(screen, 80, 60, 160, 100, WINDOW);
```

### `PanelStyle`

| Поле | Описание |
|------|----------|
| `borders` | Цвета рамок снаружи внутрь, каждая толщиной 1 px. Рамка толще — тот же цвет несколько раз: `[BORDER, BORDER]` — 2 px. Пустой список — без рамки. |
| `fill` | Цвет заливки внутри рамок. |
| `highlight` | Необязательно. Цвет строки высотой 1 px по верхнему краю заливки. |

Внутренняя область, куда рисовать содержимое, начинается на
`borders.length` пикселей внутрь от каждого края.

## `drawCorners`

```ts
drawCorners(screen: FrameBuffer, x: number, y: number, w: number, h: number, style: CornersStyle): void
```

Уголки вместо рамки: в каждом углу прямоугольника `x, y, w, h` — отрезок по
горизонтали и по вертикали, внутри прямоугольника. Так отмечают то, что под
курсором, не перекрывая его целиком: иконку, клетку поля.

```ts
interface CornersStyle {
  color: Color;
  length: number;      // длина каждого отрезка, px
  thickness?: number;  // толщина, по умолчанию 1
}
```

```ts
import { drawCorners } from 'age';

// уголки 3 px вокруг иконки 16×16 с отступом 2 px
drawCorners(screen, x - 2, y - 2, 20, 20, { color: CURSOR, length: 3 });
```

## `buttonIcon`

```ts
buttonIcon(letter: string, style: ButtonIconStyle): Sprite

interface ButtonIconStyle {
  fill: Color;    // круг
  letter: Color;  // буква
}

const BUTTON_ICON_SIZE = 11;
```

Круглая иконка кнопки консоли с буквой, 11×11 (`BUTTON_ICON_SIZE`), — для
подсказок на экране: «B CLOSE», «Y END». Буква одна, заглавная; иначе
ошибка. Возвращает готовый спрайт: создавайте иконки один раз при загрузке
ресурсов, а не на каждом кадре. Состояния вроде «кнопку держат» — отдельные
иконки другим стилем.

```ts
import { BUTTON_ICON_SIZE, buttonIcon, drawText } from 'age';

// при загрузке
const close = buttonIcon('B', { fill: ICON_FILL, letter: ICON_LETTER });

// в draw: иконка и подпись на одной линии с буквой
screen.drawSprite(close, x, y);
drawText(screen, x + BUTTON_ICON_SIZE + 3, y + 2, 'CLOSE', TEXT);
```

## `GridLayout`

Раскладка одинаковых ячеек рядами: слева направо, сверху вниз, с
зазором. Сама ничего не рисует — только считает координаты. Подходит для
сердечек жизней, патронов, ячеек инвентаря, ряда карт.

```ts
import { GridLayout } from 'age';

// Сердечки рядами по 5, неполный ряд — по центру, вся сетка — по центру cx
const grid = new GridLayout({
  count: maxHealth,
  cellWidth: heart.width,
  cellHeight: heart.height,
  columns: 5,
  gap: 1,
  align: 'center',
});
const left = cx - Math.floor(grid.width / 2);
for (let i = 0; i < maxHealth; i++) {
  screen.drawSprite(i < health ? heart : emptyHeart, left + grid.x(i), top + grid.y(i));
}
```

### `GridLayoutOptions`

| Поле | По умолчанию | Описание |
|------|--------------|----------|
| `count` | — | Сколько ячеек. `0` — пустая сетка размером 0×0. |
| `cellWidth`, `cellHeight` | — | Размер ячейки, px. |
| `columns` | `count` | Ячеек в ряду. По умолчанию все в один ряд; `1` — столбик. |
| `gap` | `0` | Зазор между ячейками по горизонтали и вертикали, px. |
| `align` | `'start'` | Куда прижать неполный последний ряд: `'start'` — влево, `'center'` — по центру, `'end'` — вправо. При нечётном остатке центр округляется влево. |

### Члены

| Член | Описание |
|------|----------|
| `x(i)`, `y(i)` | Левый верхний угол ячейки `i` относительно левого верхнего угла сетки. |
| `width`, `height` | Размер всей сетки, px: по самому длинному ряду. |
| `columns`, `rows` | Сколько столбцов и рядов получилось. Если ячеек меньше, чем `columns`, `columns` равно числу ячеек. |
| `count` | Сколько ячеек. |

Сетка не меняется после создания. Если число ячеек меняется (рука карт,
здоровье), создавайте новую `GridLayout` там, где рисуете.

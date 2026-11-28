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

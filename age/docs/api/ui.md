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
| `selectedWave` | `null` | [Волна](graphics.md#волна-по-тексту-drawtextwave) по буквам выбранного пункта: `Partial<TextWave>`, `{}` — волна по умолчанию. `null` — текст неподвижен. |

```ts
const menu = new Menu(items, {
  textColor: FG,
  selectedTextColor: BG,
  barColor: ACCENT,
  barWidth: 80,
});
```

Выделение без полосы — только цветом и волной:

```ts
const menu = new Menu(items, { selectedTextColor: CYAN, barWidth: 0, selectedWave: {} });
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

## `drawGauge`

```ts
drawGauge(screen: FrameBuffer, x: number, y: number, w: number, h: number, progress: number, style: GaugeStyle): void

interface GaugeStyle extends PanelStyle {
  bar: Color; // заполненная часть
}
```

Шкала: [панель](#drawpanel), внутри рамок залитая слева на долю `progress`.
Для прочности, таймера, [удержания кнопки](input.md#buttonhold).

```ts
import { drawGauge, type GaugeStyle } from 'age';

const HEALTH: GaugeStyle = { borders: [LIGHT], fill: DARK, bar: RED };

drawGauge(screen, 6, 6, 64, 8, health / maxHealth, HEALTH);
```

`progress` — от 0 до 1, значения за этими пределами обрезаются. Заполненная
часть округляется вверх: пока осталось хоть что-то, шкала не выглядит
пустой.

## `drawCounter`

```ts
drawCounter(screen: FrameBuffer, x: number, y: number, counter: CounterEffect, style: CounterStyle, text?: TextContent): void
```

Число [`CounterEffect`](animation.md#countereffect) и надпись «+N» / «-N»
справа от него. `(x, y)` — левый верхний угол числа. Подсвеченное число
меняет цвет, при прибавке подпрыгивает на пиксель, при потере дрожит.

```ts
import { drawCounter, type CounterStyle } from 'age';

const HEALTH: CounterStyle = {
  color: LIGHT,
  flash: { gain: GREEN, loss: RED },
};

// иконка двигается вместе с числом
screen.drawSprite(heart, 10 + health.shakeX, 11 + health.jumpY);
drawCounter(screen, 20, 10, health, HEALTH, `${health.shown}/${maxHealth}`);
```

`text` — что написать вместо самого числа `counter.shown`: «5/9», «$120».

### `CounterStyle`

| Поле | Описание |
|------|----------|
| `color` | Цвет числа, пока счётчик не подсвечен. |
| `flash` | `{ gain, loss }` — цвет числа, подсвеченного прибавкой или потерей. |
| `delta` | Необязательно. `{ gain, loss }` — цвет надписи «+N» и «-N». По умолчанию — как `flash`. |
| `gap` | Необязательно. Промежуток между числом и надписью, px. По умолчанию `3`. |
| `still` | Необязательно. `true` — число стоит на месте: не подпрыгивает и не дрожит. |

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

## `buttonIcons`

```ts
buttonIcons(style: ButtonIconStyle): ButtonIcons

interface ButtonIconStyle {
  fill: Color;    // тело кнопки
  letter: Color;  // буква, слово или стрелки на ней
}

type ButtonIcons = Readonly<Record<ButtonIconName, Sprite>>;

const BUTTON_ICON_SIZE = 11;
```

Иконки всех кнопок консоли в цветах игры — для подсказок на экране.

| Имя | Вид |
|-----|-----|
| `a`, `b`, `x`, `y` | круг с буквой |
| `l`, `r` | плоская кнопка с буквой |
| `start`, `select` | плоская кнопка со словом |
| `dpad` | крестовина, отмечены все направления |
| `horizontal`, `vertical` | крестовина, отмечены ←→ или ↑↓ |
| `up`, `down`, `left`, `right` | крестовина, отмечено одно направление |

Все иконки — 11×11 (`BUTTON_ICON_SIZE`), только `start` и `select` шире.

Имена подходят для разметки [`richText`](graphics.md#разметка-richtextnames),
поэтому подсказка пишется одной строкой:

```ts
import { buttonIcons, drawTextCentered, richText } from 'age';

// при загрузке ресурсов, один раз
const rich = richText({ icons: buttonIcons({ fill: DIM, letter: BG }) });
const hint = rich('{@dpad} MOVE   {@a} OK');

// в draw
drawTextCentered(screen, 220, hint, DIM);
```

Строка с иконкой — 11 пикселей в высоту вместо 8, буквы в ней на 2 пикселя
ниже переданного `y`. Чтобы подпись осталась на прежнем месте, рисуйте её
на 2 пикселя выше.

Создавайте иконки один раз при загрузке, а не на каждом кадре. Состояния
вроде «кнопку держат» — второй набор другим стилем.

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

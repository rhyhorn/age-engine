import {
  drawPanel,
  drawText,
  measureText,
  SCREEN_HEIGHT,
  type FrameBuffer,
  type PanelStyle,
  type Sprite,
} from 'age';
import { SIDEBAR_WIDTH } from '../ui/layout.ts';
import { formatModifier, type Modifier, type Modifiers } from '../teeth/modifiers.ts';
import {
  BOOK_COVER,
  BOOK_PAGE,
  BOOK_PAGE_SHADE,
  BOOK_TEXT,
  BOOK_TEXT_ZERO,
  SIDEBAR_EDGE,
} from '../palette.ts';
import type { IconName, Resources } from '../resources.ts';

/** Рамка левой панели — 3 px: книга занимает всю ширину внутри неё. */
const SIDEBAR_BORDER = 3;
const BOOK: PanelStyle = { borders: [BOOK_COVER], fill: BOOK_PAGE };
const COVER = 1;
const SPINE_WIDTH = 2;
const BOOK_X = SIDEBAR_BORDER;
const BOOK_WIDTH = SIDEBAR_WIDTH - SIDEBAR_BORDER * 2;
/** Страница вмещает самое широкое значение, `+100`. */
const PAGE_WIDTH = (BOOK_WIDTH - COVER * 2 - SPINE_WIDTH) / 2;

const ICON_SIZE = 7;
const TEXT_HEIGHT = 8;
/** Ячейка: иконка, под ней число. */
const CELL_HEIGHT = ICON_SIZE + 2 + TEXT_HEIGHT;
const CELL_GAP = 3;
const PADDING_TOP = 4;
const PADDING_BOTTOM = 3;
const ROWS = 3;
const BOOK_HEIGHT =
  COVER * 2 + PADDING_TOP + ROWS * CELL_HEIGHT + (ROWS - 1) * CELL_GAP + PADDING_BOTTOM;
const BOOK_Y = SCREEN_HEIGHT - SIDEBAR_BORDER - BOOK_HEIGHT - 3;

const GOLD_MULTIPLIER = 'goldMultiplier';
type Cell = Modifier | typeof GOLD_MULTIPLIER;

/** Страницы разворота слева направо, на каждой ячейки сверху вниз — как в прототипе. */
const PAGES: readonly (readonly Cell[])[] = [
  ['attackChance', 'appleChance', GOLD_MULTIPLIER],
  ['magicChance', 'chestChance', 'spikesChance'],
];

/** Иконка каждого модификатора — в книге и в описании зуба. */
export const MODIFIER_ICONS: Record<Modifier, IconName> = {
  attackChance: 'attack',
  magicChance: 'magic',
  appleChance: 'apple',
  chestChance: 'chest',
  spikesChance: 'spikes',
};

const CELL_ICON: Record<Cell, IconName> = { ...MODIFIER_ICONS, goldMultiplier: 'coin' };

function drawCell(
  screen: FrameBuffer,
  pageX: number,
  y: number,
  icon: Sprite,
  value: string,
  isNeutral: boolean,
): void {
  screen.drawSprite(icon, pageX + Math.floor((PAGE_WIDTH - icon.width) / 2), y);
  const textX = pageX + Math.floor((PAGE_WIDTH - measureText(value).width) / 2);
  drawText(screen, textX, y + ICON_SIZE + 2, value, isNeutral ? BOOK_TEXT_ZERO : BOOK_TEXT);
}

/**
 * Книга модификаторов в левом нижнем углу — разворот из двух страниц. В ячейке иконка и под ней
 * процент без знака `%` (с ним `+100%` не помещается на страницу): насколько чаще или реже игрок
 * попадает на такие клетки. Нулевые значения бледнее.
 */
export function drawModifierBook(
  screen: FrameBuffer,
  modifiers: Modifiers,
  goldMultiplier: number,
  { icons }: Resources,
): void {
  screen.fillRect(BOOK_X, BOOK_Y - 1, BOOK_WIDTH, 1, SIDEBAR_EDGE);
  drawPanel(screen, BOOK_X, BOOK_Y, BOOK_WIDTH, BOOK_HEIGHT, BOOK);

  const spineX = BOOK_X + COVER + PAGE_WIDTH;
  const innerY = BOOK_Y + COVER;
  const innerHeight = BOOK_HEIGHT - COVER * 2;
  screen.fillRect(spineX - 1, innerY, 1, innerHeight, BOOK_PAGE_SHADE);
  screen.fillRect(spineX, innerY, SPINE_WIDTH, innerHeight, BOOK_COVER);
  screen.fillRect(spineX + SPINE_WIDTH, innerY, 1, innerHeight, BOOK_PAGE_SHADE);

  PAGES.forEach((page, pageIndex) => {
    const pageX = BOOK_X + COVER + pageIndex * (PAGE_WIDTH + SPINE_WIDTH);
    page.forEach((cell, row) => {
      const y = innerY + PADDING_TOP + row * (CELL_HEIGHT + CELL_GAP);
      const icon = icons[CELL_ICON[cell]];
      if (cell === GOLD_MULTIPLIER) {
        drawCell(screen, pageX, y, icon, `x${goldMultiplier}`, goldMultiplier === 1);
      } else {
        drawCell(screen, pageX, y, icon, formatModifier(modifiers[cell]), modifiers[cell] === 0);
      }
    });
  });
}

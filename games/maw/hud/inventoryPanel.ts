import { drawPanel, drawText, measureText, type FrameBuffer, type PanelStyle } from 'age';
import type { Point } from 'age';
import type { Hero } from '../hero/hero.ts';
import { ITEMS, MAX_INVENTORY_SIZE } from '../items/items.ts';
import { SIDEBAR_WIDTH } from '../ui/layout.ts';
import {
  AIM_BRIGHT,
  AIM_DIM,
  ROW_CURSOR,
  ROW_CURSOR_SHADOW,
  SIDEBAR_EDGE,
  SLOT_DISABLED,
  SLOT_FILL,
  SLOT_LOCKED,
  TEXT_DIM,
  TEXT_LIGHT,
} from '../palette.ts';
import type { Resources } from '../resources.ts';

export const INVENTORY_COLUMNS = 2;
const SLOT_WIDTH = 26;
const SLOT_HEIGHT = 22;
const GAP = 2;
const ROWS = MAX_INVENTORY_SIZE / INVENTORY_COLUMNS;
const GRID_WIDTH = INVENTORY_COLUMNS * SLOT_WIDTH + (INVENTORY_COLUMNS - 1) * GAP;
const GRID_X = Math.floor((SIDEBAR_WIDTH - GRID_WIDTH) / 2);
/** Сетка — над книгой модификаторов, под ней строка с названием предмета. */
const GRID_Y = 84;
const LABEL_Y = GRID_Y + ROWS * SLOT_HEIGHT + (ROWS - 1) * GAP + 4;
const ITEM_SIZE = 16;

const SLOT_LOCKED_STYLE: PanelStyle = { borders: [SIDEBAR_EDGE], fill: SLOT_LOCKED };
/** Предметом из этого слота сейчас целятся. */
const SLOT_AIMING: PanelStyle = { borders: [AIM_DIM, AIM_BRIGHT], fill: SLOT_FILL };

/**
 * Обычный слот и под курсором. Если предмет сейчас нельзя использовать, фон слота тёмно-красный,
 * а сам предмет рисуется как есть.
 */
const SLOT_STYLES = {
  usable: {
    normal: { borders: [SIDEBAR_EDGE], fill: SLOT_FILL },
    focused: { borders: [ROW_CURSOR_SHADOW, ROW_CURSOR], fill: SLOT_FILL },
  },
  disabled: {
    normal: { borders: [SIDEBAR_EDGE], fill: SLOT_DISABLED },
    focused: { borders: [ROW_CURSOR_SHADOW, ROW_CURSOR], fill: SLOT_DISABLED },
  },
} as const satisfies Record<string, Record<string, PanelStyle>>;

function slotX(slot: number): number {
  return GRID_X + (slot % INVENTORY_COLUMNS) * (SLOT_WIDTH + GAP);
}

function slotY(slot: number): number {
  return GRID_Y + Math.floor(slot / INVENTORY_COLUMNS) * (SLOT_HEIGHT + GAP);
}

/** Центр слота: отсюда предмет вылетает на поле. */
export function slotCenter(slot: number): Point {
  return { x: slotX(slot) + SLOT_WIDTH / 2, y: slotY(slot) + SLOT_HEIGHT / 2 };
}

export interface InventoryView {
  readonly hero: Hero;
  /** Слот под курсором инвентаря, или null, если курсор не здесь. */
  readonly focusedSlot: number | null;
  /** Слот, предметом из которого игрок сейчас целится. */
  readonly aimingSlot: number | null;
  /**
   * Слоты, которые выглядят пустыми: предмет из них летит на поле или, купленный, ещё летит в них.
   */
  readonly hiddenSlots: ReadonlySet<number>;
  /** Можно ли сейчас использовать предмет: у бесполезного фон слота тёмно-красный. */
  readonly canUse: (slot: number) => boolean;
}

/**
 * Инвентарь: сетка 2×3. Доступные слоты — с предметами или пустые, остальные — тёмные. Под
 * сеткой — название предмета под курсором.
 */
export function drawInventory(screen: FrameBuffer, view: InventoryView, { items }: Resources): void {
  for (let slot = 0; slot < MAX_INVENTORY_SIZE; slot++) {
    const x = slotX(slot);
    const y = slotY(slot);
    const item = view.hero.itemAt(slot);
    const isFlying = view.hiddenSlots.has(slot);
    const variant = item === null || isFlying || view.canUse(slot) ? 'usable' : 'disabled';
    let style: PanelStyle = SLOT_STYLES[variant][slot === view.focusedSlot ? 'focused' : 'normal'];
    if (slot >= view.hero.inventorySize) style = SLOT_LOCKED_STYLE;
    else if (slot === view.aimingSlot) style = SLOT_AIMING;
    drawPanel(screen, x, y, SLOT_WIDTH, SLOT_HEIGHT, style);

    if (item === null || isFlying) continue;
    screen.drawSprite(items[item], x + (SLOT_WIDTH - ITEM_SIZE) / 2, y + (SLOT_HEIGHT - ITEM_SIZE) / 2);
  }

  const slot = view.aimingSlot ?? view.focusedSlot;
  const item = slot === null ? null : view.hero.itemAt(slot);
  if (slot === null || item === null) return;
  const { name } = ITEMS[item];
  const x = Math.floor((SIDEBAR_WIDTH - measureText(name).width) / 2);
  drawText(screen, x, LABEL_Y, name, view.canUse(slot) ? TEXT_LIGHT : TEXT_DIM);
}

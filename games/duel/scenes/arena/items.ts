import { GridLayout, SCREEN_HEIGHT, drawPanel, type FrameBuffer } from 'age';
import { CARD_SELECTION, ITEMS_FOCUS } from '../../palette.ts';
import { EMPTY_SLOT, SLOT_GAP, SLOT_SIZE } from './slot.ts';

/** Сколько расходуемых предметов (зелий и т.п.) может держать герой. */
export const ITEM_SLOT_COUNT = 3;

const LEFT = 6;
// Низ столбика — вровень с низом панели руки.
const BOTTOM_MARGIN = 6;
// Рамка фокуса отстоит от ячеек на 3 px: между ней и рамкой выбранной ячейки остаётся зазор.
const FOCUS_PADDING = 3;

const SLOTS = new GridLayout({
  count: ITEM_SLOT_COUNT,
  cellWidth: SLOT_SIZE,
  cellHeight: SLOT_SIZE,
  columns: 1,
  gap: SLOT_GAP,
});

/**
 * Панель предметов слева внизу: ячейки столбиком, сверху вниз. Предметов
 * пока нет — все ячейки пустые. selected — выбранная ячейка, когда фокус на
 * панели (столбик в рамке); null — фокус на поле.
 */
export function drawItemPanel(screen: FrameBuffer, selected: number | null): void {
  const top = SCREEN_HEIGHT - BOTTOM_MARGIN - SLOTS.height;
  for (let i = 0; i < ITEM_SLOT_COUNT; i++) {
    drawPanel(screen, LEFT, top + SLOTS.y(i), SLOT_SIZE, SLOT_SIZE, EMPTY_SLOT);
  }
  if (selected === null) return;

  const frame = FOCUS_PADDING * 2;
  screen.strokeRect(LEFT - FOCUS_PADDING, top - FOCUS_PADDING, SLOT_SIZE + frame, SLOTS.height + frame, ITEMS_FOCUS);
  const slotTop = top + SLOTS.y(selected);
  screen.strokeRect(LEFT - 1, slotTop - 1, SLOT_SIZE + 2, SLOT_SIZE + 2, CARD_SELECTION);
}

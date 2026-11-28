import { SCREEN_HEIGHT, drawPanel, type FrameBuffer } from 'age';
import { EMPTY_SLOT, SLOT_GAP, SLOT_SIZE } from './slot.ts';

/** Сколько расходуемых предметов (зелий и т.п.) может держать герой. */
export const ITEM_SLOT_COUNT = 3;

const LEFT = 6;
// Низ столбика — вровень с низом панели руки.
const BOTTOM_MARGIN = 6;

/** Панель предметов слева внизу: ячейки столбиком. Предметов пока нет — все ячейки пустые. */
export function drawItemPanel(screen: FrameBuffer): void {
  const height = ITEM_SLOT_COUNT * SLOT_SIZE + (ITEM_SLOT_COUNT - 1) * SLOT_GAP;
  const top = SCREEN_HEIGHT - BOTTOM_MARGIN - height;
  for (let i = 0; i < ITEM_SLOT_COUNT; i++) {
    drawPanel(screen, LEFT, top + i * (SLOT_SIZE + SLOT_GAP), SLOT_SIZE, SLOT_SIZE, EMPTY_SLOT);
  }
}

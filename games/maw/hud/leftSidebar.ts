import { drawPanel, SCREEN_HEIGHT, type FrameBuffer } from 'age';
import { drawModifierBook } from './book.ts';
import { drawHint, itemHint, toothHint, type HintLine } from './hintPanel.ts';
import { drawInventory, type InventoryView } from './inventoryPanel.ts';
import { SIDEBAR_WIDTH } from '../ui/layout.ts';
import { drawMouth, type MouthView } from './mouthPanel.ts';
import type { Resources } from '../resources.ts';
import type { Run } from '../run/run.ts';
import { SIDEBAR } from './rightSidebar.ts';
import { getTeethGoldMultiplier, getTeethModifiers } from '../teeth/teeth.ts';

/**
 * Левая панель любой комнаты: рот с зубами, подсказка, инвентарь и книга модификаторов. Книга
 * считается по зубам, которые показывает рот: пока новый зуб летит, она ещё прежняя. Подсказка
 * описывает то, что под курсором: зуб во рту, предмет — в прицеле или в инвентаре — или клетку.
 */
function hintFor(
  run: Run,
  inventory: Omit<InventoryView, 'hero'>,
  mouth: MouthView,
  boardHint: HintLine[] | null,
): HintLine[] | null {
  const toothSlot = mouth.focusedSlot ?? null;
  if (toothSlot !== null) return toothHint(mouth.slots[toothSlot] ?? null);
  const itemSlot = inventory.aimingSlot ?? inventory.focusedSlot;
  const item = itemSlot === null ? null : run.hero.itemAt(itemSlot);
  return item === null ? boardHint : itemHint(item);
}

export function drawLeftSidebar(
  screen: FrameBuffer,
  run: Run,
  inventory: Omit<InventoryView, 'hero'>,
  resources: Resources,
  mouth: MouthView = { slots: run.mouth, glow: null },
  /** Подсказка для того, что под курсором в самой комнате (клетка поля). */
  boardHint: HintLine[] | null = null,
): void {
  drawPanel(screen, 0, 0, SIDEBAR_WIDTH, SCREEN_HEIGHT, SIDEBAR);
  drawMouth(screen, mouth, resources);
  drawHint(screen, hintFor(run, inventory, mouth, boardHint), resources.hintFont);
  drawInventory(screen, { hero: run.hero, ...inventory }, resources);
  const goldMultiplier = run.hero.goldMultiplier + getTeethGoldMultiplier(mouth.slots);
  drawModifierBook(screen, getTeethModifiers(mouth.slots), goldMultiplier, resources);
}

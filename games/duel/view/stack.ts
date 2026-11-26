import { SCREEN_WIDTH, type FrameBuffer } from 'age';
import { ATTACK_STACK_SIZE } from '../cards/deck.ts';
import type { CardInstance } from '../cards/types.ts';
import { PANEL_BORDER, PANEL_FILL, PANEL_TRIM, STACK_EMPTY } from '../palette.ts';
import type { Resources } from '../resources.ts';

const SLOT_SIZE = 20;
const SLOT_GAP = 2;
// Зазор между нижним краем ячеек и макушкой героя.
const ABOVE_HEAD = 38;

/** Стек ударов над героем: ATTACK_STACK_SIZE ячеек слева направо в порядке добавления. */
export function drawAttackStack(
  screen: FrameBuffer,
  resources: Resources,
  stack: readonly CardInstance[],
  heroX: number,
  heroFeetY: number,
): void {
  const width = ATTACK_STACK_SIZE * SLOT_SIZE + (ATTACK_STACK_SIZE - 1) * SLOT_GAP;
  const left = Math.min(Math.max(heroX - Math.floor(width / 2), 0), SCREEN_WIDTH - width);
  const top = heroFeetY - ABOVE_HEAD - SLOT_SIZE;

  for (let i = 0; i < ATTACK_STACK_SIZE; i++) {
    const x = left + i * (SLOT_SIZE + SLOT_GAP);
    const card = stack[i];
    screen.fillRect(x, top, SLOT_SIZE, SLOT_SIZE, PANEL_BORDER);
    screen.fillRect(x + 1, top + 1, SLOT_SIZE - 2, SLOT_SIZE - 2, card ? PANEL_TRIM : STACK_EMPTY);
    screen.fillRect(x + 2, top + 2, SLOT_SIZE - 4, SLOT_SIZE - 4, PANEL_FILL);
    if (card) {
      const icon = resources.cardIcons[card.def.icon];
      screen.drawSprite(icon, x + (SLOT_SIZE - icon.width) / 2, top + (SLOT_SIZE - icon.height) / 2);
    }
  }
}

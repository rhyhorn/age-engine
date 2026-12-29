import { blink, drawPanel, type FrameBuffer, type PanelStyle } from 'age';
import type { CardInstance } from '../../entities/cards/types.ts';
import { AIM_BRIGHT, AIM_DIM, PANEL_BORDER, PANEL_FILL } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { EMPTY_SLOT, FILLED_SLOT, SLOT_GAP, SLOT_SIZE } from './slot.ts';

// Зазор между нижним краем ячеек и ступнями бойца (высота бойца плюс отступ).
const ABOVE_HEAD = 38;

// Свечение заполненной ячейки: кромка и ореол вокруг неё мерцают, меняясь цветами.
const GLOW_BRIGHT: PanelStyle = { borders: [PANEL_BORDER, AIM_BRIGHT], fill: PANEL_FILL };
const GLOW_DIM: PanelStyle = { borders: [PANEL_BORDER, AIM_DIM], fill: PANEL_FILL };
// Полпериода мерцания, тиков.
const GLOW_PULSE_TICKS = 12;

/**
 * Стек ударов над бойцом: size ячеек столбиком. Первая карта — нижняя, у
 * головы: она разыгрывается первой, новые ложатся сверху. glowTicks — тики
 * для мерцания, если карты стека светятся (враг прицелился); null — не светятся.
 */
export function drawAttackStack(
  screen: FrameBuffer,
  resources: Resources,
  stack: readonly CardInstance[],
  size: number,
  fighterX: number,
  fighterFeetY: number,
  glowTicks: number | null,
): void {
  const bright = glowTicks !== null && blink(glowTicks, GLOW_PULSE_TICKS);
  const left = fighterX - Math.floor(SLOT_SIZE / 2);
  const bottomSlotTop = fighterFeetY - ABOVE_HEAD - SLOT_SIZE;

  for (let i = 0; i < size; i++) {
    const y = bottomSlotTop - i * (SLOT_SIZE + SLOT_GAP);
    const card = stack[i];
    if (card && glowTicks !== null) {
      drawPanel(screen, left, y, SLOT_SIZE, SLOT_SIZE, bright ? GLOW_BRIGHT : GLOW_DIM);
      screen.strokeRect(left - 1, y - 1, SLOT_SIZE + 2, SLOT_SIZE + 2, bright ? AIM_DIM : AIM_BRIGHT);
    } else {
      drawPanel(screen, left, y, SLOT_SIZE, SLOT_SIZE, card ? FILLED_SLOT : EMPTY_SLOT);
    }
    if (card) {
      const icon = resources.cardIcons[card.def.icon];
      screen.drawSprite(icon, left + (SLOT_SIZE - icon.width) / 2, y + (SLOT_SIZE - icon.height) / 2);
    }
  }
}

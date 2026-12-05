import { blink, drawPanel, type FrameBuffer, type PanelStyle } from 'age';
import type { Point } from 'age';
import { GUM_DARK, GUM_FILL, ROW_CURSOR, ROW_CURSOR_SHADOW, SIDEBAR_EDGE } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { TOOTH_SLOT_COUNT, type ToothSlot } from '../teeth/teeth.ts';

/** Слотов в челюсти: верхняя — слоты 0..5, нижняя — 6..11. */
export const PER_JAW = TOOTH_SLOT_COUNT / 2;
const SLOT_WIDTH = 8;
const SLOT_HEIGHT = 12;
const JAW_GAP = 3;
const PANEL_X = 5;
const PANEL_Y = 46;
const BORDER = 2;
const PADDING = 2;
const PANEL_WIDTH = 54;
const PANEL_HEIGHT = BORDER * 2 + PADDING * 2 + SLOT_HEIGHT * 2 + JAW_GAP;
const TEETH_X = PANEL_X + (PANEL_WIDTH - PER_JAW * SLOT_WIDTH) / 2;
const TEETH_Y = PANEL_Y + BORDER + PADDING;
const GLOW_PERIOD = 3;

const GUMS: PanelStyle = { borders: [SIDEBAR_EDGE, GUM_DARK], fill: GUM_FILL };

function slotX(slot: number): number {
  return TEETH_X + (slot % PER_JAW) * SLOT_WIDTH;
}

function slotY(slot: number): number {
  return TEETH_Y + (slot < PER_JAW ? 0 : SLOT_HEIGHT + JAW_GAP);
}

/** Центр слота рта: сюда прилетает зуб из комнаты зубов. */
export function mouthSlotCenter(slot: number): Point {
  return { x: slotX(slot) + SLOT_WIDTH / 2, y: slotY(slot) + SLOT_HEIGHT / 2 };
}

export interface MouthView {
  /** Что показывать в слотах: пока зуб летит, в его слоте — то, что там было раньше. */
  readonly slots: readonly ToothSlot[];
  /** Слот, куда только что сел зуб, и сколько тиков ему ещё светиться. */
  readonly glow: { readonly slot: number; readonly ticks: number } | null;
  /** Слот под курсором — в золотой рамке, или null, если курсор не здесь. */
  readonly focusedSlot?: number | null;
}

/**
 * Рот: две челюсти по шесть слотов на дёснах. Зуб — костяной, пустой слот — тёмная лунка. Зубы
 * нижней челюсти — тот же спрайт, повёрнутый на 180°. Слот, куда сел зуб, мигает золотой рамкой.
 */
export function drawMouth(screen: FrameBuffer, view: MouthView, { tooth }: Resources): void {
  drawPanel(screen, PANEL_X, PANEL_Y, PANEL_WIDTH, PANEL_HEIGHT, GUMS);
  view.slots.forEach((slot, index) => {
    const x = slotX(index);
    const y = slotY(index);
    if (slot === null) {
      screen.fillRect(x + 1, y + 1, SLOT_WIDTH - 2, SLOT_HEIGHT - 2, GUM_DARK);
    } else {
      const { x: centerX, y: centerY } = mouthSlotCenter(index);
      screen.drawSpriteTransformed(tooth, centerX, centerY, {
        angle: index < PER_JAW ? 0 : 180,
        pivotX: tooth.width / 2,
        pivotY: tooth.height / 2,
      });
    }
  });

  if (view.focusedSlot !== undefined && view.focusedSlot !== null) {
    const slot = view.focusedSlot;
    screen.strokeRect(slotX(slot) - 1, slotY(slot) - 1, SLOT_WIDTH + 2, SLOT_HEIGHT + 2, ROW_CURSOR_SHADOW);
    screen.strokeRect(slotX(slot), slotY(slot), SLOT_WIDTH, SLOT_HEIGHT, ROW_CURSOR);
  }

  const { glow } = view;
  if (glow && glow.ticks > 0 && blink(glow.ticks, GLOW_PERIOD)) {
    screen.strokeRect(slotX(glow.slot) - 1, slotY(glow.slot) - 1, SLOT_WIDTH + 2, SLOT_HEIGHT + 2, ROW_CURSOR);
  }
}

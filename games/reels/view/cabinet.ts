import { drawPanel, measureText, SCREEN_HEIGHT, SCREEN_WIDTH, drawText, type FrameBuffer, type PanelStyle, type RichText } from 'age';
import { REEL_COUNT } from '../machine/SlotMachine.ts';
import {
  BUTTON,
  BUTTON_LIGHT,
  BUTTON_OFF,
  BUTTON_OFF_LIGHT,
  BUTTON_OFF_TEXT,
  BUTTON_SHADOW,
  BUTTON_TEXT,
  CABINET,
  CABINET_LIGHT,
  OUTLINE,
  REEL,
  REEL_BORDER,
} from '../palette.ts';
import {
  BUTTON_HEIGHT,
  BUTTON_WIDTH,
  BUTTON_X,
  BUTTON_Y,
  CELL_WIDTH,
  FIELD_HEIGHT,
  FIELD_WIDTH,
  FIELD_X,
  FIELD_Y,
  reelX,
} from './layout.ts';

const BUTTON_READY: PanelStyle = { borders: [OUTLINE], fill: BUTTON, highlight: BUTTON_LIGHT };
const BUTTON_PRESSED: PanelStyle = { borders: [OUTLINE], fill: BUTTON_OFF, highlight: BUTTON_OFF_LIGHT };
const BUTTON_TRAVEL = 3;

export function drawReelBackgrounds(screen: FrameBuffer): void {
  screen.clear(CABINET);
  for (let reel = 0; reel < REEL_COUNT; reel++) {
    screen.fillRect(reelX(reel), FIELD_Y, CELL_WIDTH, FIELD_HEIGHT, REEL);
  }
}

/** Корпус над и под полем — поверх барабанов: закрывает клетки, выехавшие за поле. */
export function drawCabinet(screen: FrameBuffer): void {
  const fieldBottom = FIELD_Y + FIELD_HEIGHT;
  screen.fillRect(0, 0, SCREEN_WIDTH, FIELD_Y, CABINET);
  screen.fillRect(0, fieldBottom, SCREEN_WIDTH, SCREEN_HEIGHT - fieldBottom, CABINET);
  screen.fillRect(0, 0, SCREEN_WIDTH, 1, CABINET_LIGHT);
  [OUTLINE, REEL_BORDER, OUTLINE].forEach((color, index) => {
    const margin = index + 1;
    screen.strokeRect(FIELD_X - margin, FIELD_Y - margin, FIELD_WIDTH + margin * 2, FIELD_HEIGHT + margin * 2, color);
  });
}

/** Кнопка автомата под полем; ненажимаемая — утоплена и погашена. */
export function drawMachineButton(screen: FrameBuffer, label: RichText, ready: boolean): void {
  const top = ready ? BUTTON_Y : BUTTON_Y + BUTTON_TRAVEL;
  if (ready) {
    screen.fillRect(BUTTON_X, BUTTON_Y + BUTTON_TRAVEL, BUTTON_WIDTH, BUTTON_HEIGHT, OUTLINE);
    screen.fillRect(BUTTON_X + 1, BUTTON_Y + BUTTON_HEIGHT, BUTTON_WIDTH - 2, BUTTON_TRAVEL - 1, BUTTON_SHADOW);
  }
  drawPanel(screen, BUTTON_X, top, BUTTON_WIDTH, BUTTON_HEIGHT, ready ? BUTTON_READY : BUTTON_PRESSED);

  const { width, height } = measureText(label);
  const textX = BUTTON_X + Math.floor((BUTTON_WIDTH - width) / 2);
  const textY = top + Math.floor((BUTTON_HEIGHT - height) / 2);
  drawText(screen, textX, textY, label, ready ? BUTTON_TEXT : BUTTON_OFF_TEXT);
}

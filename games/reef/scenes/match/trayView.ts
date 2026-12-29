import { SCREEN_WIDTH, drawCorners, drawTextCentered, type FrameBuffer } from 'age';
import { ACCENT, PANEL_BG, PANEL_BORDER, PANEL_LIGHT, TEXT, TEXT_DIM } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import type { Board } from '../../rules/Board.ts';
import { KINDS, LIGHT, type Kind, type Side } from '../../entities/piece.ts';
import { HEX_WIDTH, TOP_BAR_HEIGHT, TRAY_HEIGHT, TRAY_WIDTH } from '../../ui/layout.ts';

const SLOT_PITCH = Math.floor(TRAY_HEIGHT / KINDS.length);
const TILE_TOP = 2;
const COUNT_TOP = 29;

export interface TrayState {
  /** Ход этой стороны: полоса подсвечена. */
  readonly isActive: boolean;
  /** Вид под курсором, если игрок сейчас выбирает из запаса. */
  readonly selected: Kind | null;
}

/** Запас стороны: светлые слева, тёмные справа. */
export function drawTray(
  screen: FrameBuffer,
  { tiles, markers }: Resources,
  board: Board,
  side: Side,
  { isActive, selected }: TrayState,
): void {
  const left = side === LIGHT ? 0 : SCREEN_WIDTH - TRAY_WIDTH;
  const innerEdge = side === LIGHT ? left + TRAY_WIDTH - 1 : left;
  screen.fillRect(left, TOP_BAR_HEIGHT, TRAY_WIDTH, TRAY_HEIGHT, isActive ? PANEL_LIGHT : PANEL_BG);
  screen.fillRect(innerEdge, TOP_BAR_HEIGHT, 1, TRAY_HEIGHT, isActive ? ACCENT : PANEL_BORDER);

  KINDS.forEach((kind, i) => {
    const top = TOP_BAR_HEIGHT + i * SLOT_PITCH;
    const count = board.reserve(side, kind);
    const sprite = count > 0 ? tiles[side][kind] : markers.emptySlot;
    screen.drawSprite(sprite, left + (TRAY_WIDTH - HEX_WIDTH) / 2, top + TILE_TOP);
    drawTextCentered(screen, top + COUNT_TOP, String(count), count > 0 ? TEXT : TEXT_DIM, left, TRAY_WIDTH);
    if (kind === selected) {
      drawCorners(screen, left + 1, top, TRAY_WIDTH - 2, SLOT_PITCH - 1, { color: ACCENT, length: 6, thickness: 2 });
    }
  });
}

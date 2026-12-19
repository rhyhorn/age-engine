import { DPAD, type DpadDirection, type FrameBuffer } from 'age';
import { DOOR_BARS, DOORWAY, FLOOR, FLOOR_ALT, WALL, WALL_EDGE } from '../palette.ts';
import { doorGap, INNER, ROOM } from './geometry.ts';

const TILE = 16;

/** Стены, пол в клетку и двери: открытые — проём, закрытые — решётка. */
export function drawRoom(
  screen: FrameBuffer,
  doors: readonly DpadDirection[],
  locked: boolean,
): void {
  screen.fillRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h, WALL);
  screen.strokeRect(INNER.x - 1, INNER.y - 1, INNER.w + 2, INNER.h + 2, WALL_EDGE);
  for (let ty = 0; ty * TILE < INNER.h; ty++) {
    for (let tx = 0; tx * TILE < INNER.w; tx++) {
      const color = (tx + ty) % 2 === 0 ? FLOOR : FLOOR_ALT;
      const w = Math.min(TILE, INNER.w - tx * TILE);
      const h = Math.min(TILE, INNER.h - ty * TILE);
      screen.fillRect(INNER.x + tx * TILE, INNER.y + ty * TILE, w, h, color);
    }
  }

  for (const { direction } of DPAD) {
    if (!doors.includes(direction)) continue;
    const gap = doorGap(direction);
    screen.fillRect(gap.x, gap.y, gap.w, gap.h, DOORWAY);
    if (locked) drawBars(screen, gap.x, gap.y, gap.w, gap.h);
  }
}

function drawBars(screen: FrameBuffer, x: number, y: number, w: number, h: number): void {
  const vertical = w > h;
  const length = vertical ? w : h;
  for (let i = 2; i < length; i += 5) {
    if (vertical) screen.fillRect(x + i, y, 2, h, DOOR_BARS);
    else screen.fillRect(x, y + i, w, 2, DOOR_BARS);
  }
  screen.strokeRect(x, y, w, h, DOOR_BARS);
}

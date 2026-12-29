import { DPAD, type DpadDirection, type FrameBuffer } from 'age';
import { DOOR_BARS, DOORWAY, FLOOR, FLOOR_ALT, WALL, WALL_EDGE } from '../../palette.ts';
import { doorGap, INNER, ROOM } from '../../entities/geometry.ts';

const TILE = 16;

/** Стены, пол в клетку и двери: открытые — проём, закрытые — решётка. */
export function drawRoom(
  screen: FrameBuffer,
  doors: readonly DpadDirection[],
  locked: boolean,
): void {
  screen.fillRect(ROOM.x, ROOM.y, ROOM.width, ROOM.height, WALL);
  screen.strokeRect(INNER.x - 1, INNER.y - 1, INNER.width + 2, INNER.height + 2, WALL_EDGE);
  for (let ty = 0; ty * TILE < INNER.height; ty++) {
    for (let tx = 0; tx * TILE < INNER.width; tx++) {
      const color = (tx + ty) % 2 === 0 ? FLOOR : FLOOR_ALT;
      const w = Math.min(TILE, INNER.width - tx * TILE);
      const h = Math.min(TILE, INNER.height - ty * TILE);
      screen.fillRect(INNER.x + tx * TILE, INNER.y + ty * TILE, w, h, color);
    }
  }

  for (const { direction } of DPAD) {
    if (!doors.includes(direction)) continue;
    const gap = doorGap(direction);
    screen.fillRect(gap.x, gap.y, gap.width, gap.height, DOORWAY);
    if (locked) drawBars(screen, gap.x, gap.y, gap.width, gap.height);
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

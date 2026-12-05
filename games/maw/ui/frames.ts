import type { Color, FrameBuffer } from 'age';

/** Рамка в 2 px из точек через одну — пиксельная «пунктирная» рамка для описаний. */
export function drawDottedFrame(
  screen: FrameBuffer,
  x: number,
  y: number,
  width: number,
  height: number,
  color: Color,
): void {
  for (let dx = 0; dx < width; dx += 2) {
    screen.fillRect(x + dx, y, 1, 2, color);
    screen.fillRect(x + dx, y + height - 2, 1, 2, color);
  }
  for (let dy = 0; dy < height; dy += 2) {
    screen.fillRect(x, y + dy, 2, 1, color);
    screen.fillRect(x + width - 2, y + dy, 2, 1, color);
  }
}

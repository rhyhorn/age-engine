import type { Color, FrameBuffer } from 'age';

/** Закрашенный круг радиуса r с центром в пикселе (cx, cy). */
export function fillDisc(screen: FrameBuffer, cx: number, cy: number, r: number, color: Color): void {
  const x = Math.floor(cx);
  const y = Math.floor(cy);
  // r*r + r вместо r*r даёт более круглую форму на маленьких радиусах.
  const limit = r * r + r;
  for (let dy = -r; dy <= r; dy++) {
    let half = 0;
    while ((half + 1) * (half + 1) + dy * dy <= limit) half++;
    screen.fillRect(x - half, y + dy, half * 2 + 1, 1, color);
  }
}

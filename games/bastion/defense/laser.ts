import { blink, type Color, type FrameBuffer, type Point } from 'age';
import { LASER, LASER_CORE, LASER_GLOW } from '../palette.ts';

const GLOW_WIDTH = 6;
const GLOW_WIDTH_PULSE = 8;
const BODY_WIDTH = 4;
const CORE_WIDTH = 2;
const PULSE_TICKS = 3;

/** Луч от точки `from` по единичному вектору `direction` до края экрана. */
export interface Beam {
  readonly from: Point;
  readonly direction: Point;
}

/** Задевает ли луч круг с центром `center`. */
export function beamHits({ from, direction }: Beam, center: Point, radius: number): boolean {
  const dx = center.x - from.x;
  const dy = center.y - from.y;
  const along = dx * direction.x + dy * direction.y;
  const across = Math.abs(dx * direction.y - dy * direction.x);
  return along > 0 && across <= radius + BODY_WIDTH / 2;
}

export function drawLaser(screen: FrameBuffer, { from, direction }: Beam, tick: number): void {
  const glowWidth = blink(tick, PULSE_TICKS) ? GLOW_WIDTH : GLOW_WIDTH_PULSE;
  drawRay(screen, from, direction, glowWidth, LASER_GLOW);
  drawRay(screen, from, direction, BODY_WIDTH, LASER);
  drawRay(screen, from, direction, CORE_WIDTH, LASER_CORE);
}

/**
 * Полоса толщиной `width`. Крутой луч рисуется построчно, пологий — по
 * столбцам: так в нём нет разрывов при любом наклоне.
 */
function drawRay(screen: FrameBuffer, from: Point, direction: Point, width: number, color: Color): void {
  if (Math.abs(direction.y) >= Math.abs(direction.x)) {
    const rowWidth = Math.round(width / Math.abs(direction.y));
    const slope = direction.x / direction.y;
    const start = Math.floor(from.y);
    const step = Math.sign(direction.y);
    for (let y = start; y >= 0 && y < screen.height; y += step) {
      const center = from.x + (y + 0.5 - from.y) * slope;
      screen.fillRect(Math.round(center - rowWidth / 2), y, rowWidth, 1, color);
    }
    return;
  }

  const columnHeight = Math.round(width / Math.abs(direction.x));
  const slope = direction.y / direction.x;
  const start = Math.floor(from.x);
  const step = Math.sign(direction.x);
  for (let x = start; x >= 0 && x < screen.width; x += step) {
    const center = from.y + (x + 0.5 - from.x) * slope;
    screen.fillRect(x, Math.round(center - columnHeight / 2), 1, columnHeight, color);
  }
}

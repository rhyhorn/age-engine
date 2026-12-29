import { blink, drawCorners, drawPanel, type FrameBuffer, type PanelStyle, type Rect } from 'age';
import { MATCH } from '../../palette.ts';

const PULSE_TICKS = 24;

/** На сколько пикселей уголки сейчас отодвинуты от подсвеченного слота: то 0, то 1. */
export function cornersOffset(tick: number): number {
  return blink(tick, PULSE_TICKS) ? 0 : 1;
}

/**
 * Слот под кубик. Тот, куда подходит выбранный кубик, отмечен уголками; они двигаются, а сам слот
 * неподвижен. `cornersAt` — насколько уголки отодвинуты наружу, null — слот не подсвечен.
 */
export function drawSlot(
  screen: FrameBuffer, { x, y, width, height }: Rect, style: PanelStyle, cornersAt: number | null,
): void {
  drawPanel(screen, x, y, width, height, style);
  if (cornersAt === null) return;
  drawCorners(screen, x - cornersAt, y - cornersAt, width + cornersAt * 2, height + cornersAt * 2, MATCH);
}

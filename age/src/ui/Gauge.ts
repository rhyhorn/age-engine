import type { Color } from '../graphics/color.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { clamp } from '../math/clamp.ts';
import { drawPanel, type PanelStyle } from './Panel.ts';

/** Вид шкалы: панель — её пустая часть. */
export interface GaugeStyle extends PanelStyle {
  /** Цвет заполненной части. */
  readonly bar: Color;
}

/** Шкала: панель, внутри рамок залитая слева на долю `progress` от 0 до 1. */
export function drawGauge(
  screen: FrameBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  progress: number,
  style: GaugeStyle,
): void {
  drawPanel(screen, x, y, w, h, style);
  const inset = style.borders.length;
  // Округление вверх: пока осталось хоть что-то, шкала не выглядит пустой.
  const filled = Math.ceil((w - inset * 2) * clamp(progress, 0, 1));
  screen.fillRect(x + inset, y + inset, filled, h - inset * 2, style.bar);
}

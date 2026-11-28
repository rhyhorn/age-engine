import type { Color } from '../graphics/color.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';

export interface PanelStyle {
  /** Рамки снаружи внутрь, по 1 px каждая. */
  readonly borders: readonly Color[];
  readonly fill: Color;
  /** Строка вдоль верхнего края заливки. */
  readonly highlight?: Color;
}

export function drawPanel(screen: FrameBuffer, x: number, y: number, w: number, h: number, style: PanelStyle): void {
  style.borders.forEach((color, i) => screen.strokeRect(x + i, y + i, w - i * 2, h - i * 2, color));
  const inset = style.borders.length;
  const innerX = x + inset;
  const innerY = y + inset;
  const innerW = w - inset * 2;
  const innerH = h - inset * 2;
  screen.fillRect(innerX, innerY, innerW, innerH, style.fill);
  if (style.highlight !== undefined && innerH > 0)screen.fillRect(innerX, innerY, innerW, 1, style.highlight);
}

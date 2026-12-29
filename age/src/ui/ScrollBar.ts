import type { Color } from '../graphics/color.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { drawPanel, type PanelStyle } from './Panel.ts';
import type { ScrollWindow } from './ScrollWindow.ts';

/** Вид полосы прокрутки: панель — её дорожка. */
export interface ScrollBarStyle extends PanelStyle {
  /** Цвет ползунка. */
  readonly thumb: Color;
}

/** Ползунок длинного списка не становится короче. */
const MIN_THUMB_HEIGHT = 6;

/** Вертикальная полоса прокрутки: ползунок — видимая часть списка; весь список виден — во всю дорожку. */
export function drawScrollBar(
  screen: FrameBuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  scroll: ScrollWindow,
  style: ScrollBarStyle,
): void {
  drawPanel(screen, x, y, w, h, style);
  const inset = style.borders.length;
  const track = h - inset * 2;
  const visibleHeight = scroll.isScrollable ? Math.floor((track * scroll.visible) / scroll.count) : track;
  const thumb = Math.min(track, Math.max(MIN_THUMB_HEIGHT, visibleHeight));
  const offset = Math.round((track - thumb) * scroll.progress);
  screen.fillRect(x + inset, y + inset + offset, w - inset * 2, thumb, style.thumb);
}

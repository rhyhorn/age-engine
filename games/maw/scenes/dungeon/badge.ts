import { drawText, measureText, type Color, type FrameBuffer, type Sprite } from 'age';
import { BADGE_EDGE } from '../../palette.ts';

export interface BadgeStyle {
  readonly fill: Color;
  readonly text: Color;
}

const PADDING = 2;
export const BADGE_HEIGHT = 12;

export function badgeWidth(icon: Sprite | null, label: string): number {
  const iconWidth = icon ? icon.width + 1 : 0;
  return PADDING + iconWidth + measureText(label).width + PADDING;
}

/** Плашка: иконка и короткая надпись (сила атаки, урон, шанс) в рамке 1 px. */
export function drawBadge(
  screen: FrameBuffer,
  x: number,
  y: number,
  icon: Sprite | null,
  label: string,
  style: BadgeStyle,
): void {
  const width = badgeWidth(icon, label);
  screen.fillRect(x, y, width, BADGE_HEIGHT, style.fill);
  screen.strokeRect(x, y, width, BADGE_HEIGHT, BADGE_EDGE);
  let textX = x + PADDING;
  if (icon) {
    screen.drawSprite(icon, textX, y + 3);
    textX += icon.width + 1;
  }
  drawText(screen, textX, y + 2, label, style.text);
}

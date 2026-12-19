import {
  GLYPH_HEIGHT, SCREEN_HEIGHT, SCREEN_WIDTH, clamp, drawPanel, drawText, drawTextCentered, drawTextRight, easeOutCubic, lerp, measureText,
  type Color, type FrameBuffer, type RichText, type Sprite,
} from 'age';
import { BAR_EMPTY, BAR_FRAME, HEALTH_FILL, HEALTH_PREVIEW, PANEL_FILL, TEXT, TEXT_DIM, TIMER_FILL } from '../palette.ts';
import type { Resources } from '../resources.ts';
import type { Inventory } from '../underground/Inventory.ts';

const BAR_WIDTH = 64;
const BAR_INNER_WIDTH = BAR_WIDTH - 2;
const BAR_HEIGHT = 8;
const MARGIN = 6;
const ICON_GAP = 3;

// Помещается между полосами прочности и таймера: выезжая, сообщение проходит между ними.
const NOTICE_WIDTH = 148;
const NOTICE_HEIGHT = 20;
const NOTICE_Y = 24;
/** Какую долю показа сообщение выезжает и какую уезжает. */
const NOTICE_SLIDE_SHARE = 0.12;

const PANEL_HEIGHT = 18;
/** Верх панели ресурсов: ниже неё игрового поля не видно. */
export const PANEL_TOP = SCREEN_HEIGHT - PANEL_HEIGHT;

/** Прочность базы в левом верхнем углу: сердечко и полоса. */
export function drawBaseHealth(screen: FrameBuffer, heart: Sprite, fraction: number): void {
  screen.drawSprite(heart, MARGIN, MARGIN);
  drawBar(screen, MARGIN + heart.width + ICON_GAP, fraction, HEALTH_FILL);
}

/** Участок полосы прочности от `from` до `to`, который восстановит ремонт. Рисуется поверх самой полосы. */
export function drawRepairPreview(screen: FrameBuffer, heart: Sprite, from: number, to: number): void {
  const start = filledWidth(from);
  const x = MARGIN + heart.width + ICON_GAP + 1 + start;
  screen.fillRect(x, MARGIN + 1, filledWidth(to) - start, BAR_HEIGHT - 2, HEALTH_PREVIEW);
}

/** Часы и полоса в правом верхнем углу: полоса заполняется к началу следующей волны. */
export function drawWaveTimer(screen: FrameBuffer, clock: Sprite, progress: number): void {
  const barX = SCREEN_WIDTH - MARGIN - BAR_WIDTH;
  screen.drawSprite(clock, barX - ICON_GAP - clock.width, MARGIN);
  drawBar(screen, barX, progress, TIMER_FILL);
}

/** Сообщение, что волна отбита: выезжает из-за верхнего края экрана и уезжает обратно. `progress` — доля показа. */
export function drawWaveCleared(screen: FrameBuffer, progress: number): void {
  const shown = clamp(Math.min(progress, 1 - progress) / NOTICE_SLIDE_SHARE, 0, 1);
  const y = Math.round(lerp(-NOTICE_HEIGHT, NOTICE_Y, easeOutCubic(shown)));
  const x = (SCREEN_WIDTH - NOTICE_WIDTH) / 2;
  drawPanel(screen, x, y, NOTICE_WIDTH, NOTICE_HEIGHT, { borders: [TIMER_FILL], fill: PANEL_FILL });
  drawTextCentered(screen, y + (NOTICE_HEIGHT - GLYPH_HEIGHT) / 2, 'YOU SURVIVED THE NIGHT', TEXT);
}

/** Панель собранных ресурсов вдоль нижнего края экрана. */
export function drawResourcePanel(screen: FrameBuffer, { itemIcons }: Resources, inventory: Inventory): void {
  screen.fillRect(0, PANEL_TOP, SCREEN_WIDTH, PANEL_HEIGHT, PANEL_FILL);
  screen.fillRect(0, PANEL_TOP, SCREEN_WIDTH, 1, BAR_FRAME);
  const icon = itemIcons.gold;
  const centerY = PANEL_TOP + PANEL_HEIGHT / 2 + 0.5;
  screen.drawSprite(icon, MARGIN, Math.round(centerY - icon.height / 2));
  const textY = Math.round(centerY - GLYPH_HEIGHT / 2);
  drawText(screen, MARGIN + icon.width + ICON_GAP, textY, String(inventory.amount('gold')), TEXT);
}

/** Подсказка кнопок на панели ресурсов, в правом нижнем углу экрана. */
export function drawPanelHint(screen: FrameBuffer, hint: RichText): void {
  const y = PANEL_TOP + Math.ceil((PANEL_HEIGHT - measureText(hint).height) / 2);
  drawTextRight(screen, SCREEN_WIDTH - MARGIN, y, hint, TEXT_DIM);
}

function drawBar(screen: FrameBuffer, x: number, fraction: number, color: Color): void {
  screen.strokeRect(x, MARGIN, BAR_WIDTH, BAR_HEIGHT, BAR_FRAME);
  screen.fillRect(x + 1, MARGIN + 1, BAR_INNER_WIDTH, BAR_HEIGHT - 2, BAR_EMPTY);
  screen.fillRect(x + 1, MARGIN + 1, filledWidth(fraction), BAR_HEIGHT - 2, color);
}

/** Округление вверх: пока осталось хоть что-то, полоса не выглядит пустой. */
function filledWidth(fraction: number): number {
  return Math.ceil(BAR_INNER_WIDTH * fraction);
}

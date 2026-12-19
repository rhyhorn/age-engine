import { BUTTON_ICON_SIZE, drawText, type ButtonIconName, type FrameBuffer, type Sprite } from 'age';
import { HOLD_BAR_EDGE, HOLD_BAR_FILL, TEXT_DIM, TEXT_LIGHT } from '../../palette.ts';
import type { HoldIcon, Resources } from '../../resources.ts';
import { END_TURN_X, HOLD_BUTTON_Y, REDRAW_X } from './layout.ts';

const ICON_GAP = 2;
const BAR_HEIGHT = 4;
/** Где в кольце стрелок пересброса цифра: место под неё оставлено в рисунке (`REDRAW` в генераторе). */
const RING_DIGIT_X = 5;
const RING_DIGIT_Y = 4;

/**
 * Конец хода: песочные часы с полосой удержания и иконка Y за ними — зеркально пересбросу,
 * значок у поля, кнопка снаружи. `progress` — от 0 до 1.
 */
export function drawEndTurn(screen: FrameBuffer, resources: Resources, progress: number): void {
  drawHoldButton(screen, END_TURN_X, resources.buttonIcons, 'y', resources.endTurnIcon, progress, 'right');
}

/** Пересброс руки: иконка X, кольцо из двух стрелок, внутри — сколько пересбросов осталось. Ноль — тусклый. */
export function drawRedraw(screen: FrameBuffer, resources: Resources, left: number, progress: number): void {
  const held = progress > 0;
  const ring = drawHoldButton(screen, REDRAW_X, resources.buttonIcons, 'x', resources.redrawIcon, progress, 'left');
  drawText(screen, ring.x + RING_DIGIT_X, ring.y + RING_DIGIT_Y, String(left), held || left > 0 ? TEXT_LIGHT : TEXT_DIM);
}

/**
 * Кнопка, которую держат: иконка кнопки слева или справа (`buttonSide`) от значка действия,
 * значок по центру её высоты, под значком полоса удержания. Пока держат, иконка и значок
 * светятся, полоса заполняется. Возвращает, где значок.
 */
function drawHoldButton(
  screen: FrameBuffer,
  x: number,
  buttons: Resources['buttonIcons'],
  button: ButtonIconName,
  action: HoldIcon,
  progress: number,
  buttonSide: 'left' | 'right',
): { x: number; y: number } {
  const held = progress > 0;
  const icon: Sprite = held ? action.held : action.normal;
  const iconX = buttonSide === 'left' ? x + BUTTON_ICON_SIZE + ICON_GAP : x;
  const buttonX = buttonSide === 'left' ? x : x + icon.width + ICON_GAP;
  screen.drawSprite((held ? buttons.held : buttons.normal)[button], buttonX, HOLD_BUTTON_Y);
  const iconY = HOLD_BUTTON_Y + Math.floor((BUTTON_ICON_SIZE - icon.height) / 2);
  screen.drawSprite(icon, iconX, iconY);

  const barY = iconY + icon.height + 1;
  screen.strokeRect(iconX, barY, icon.width, BAR_HEIGHT, HOLD_BAR_EDGE);
  const filled = Math.floor((icon.width - 2) * Math.min(progress, 1));
  screen.fillRect(iconX + 1, barY + 1, filled, BAR_HEIGHT - 2, HOLD_BAR_FILL);
  return { x: iconX, y: iconY };
}

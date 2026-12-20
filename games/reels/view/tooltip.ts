import {
  blink,
  clamp,
  drawCorners,
  drawPanel,
  drawText,
  LINE_HEIGHT,
  measureText,
  type CornersStyle,
  type FrameBuffer,
  type PanelStyle,
} from 'age';
import { SYMBOLS, type SymbolId } from '../machine/symbols.ts';
import { COINS_GAIN, CURSOR, OUTLINE, REEL_BORDER, TOOLTIP, TOOLTIP_TEXT } from '../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';

const PADDING = 6;
const GAP = 2;
const TOOLTIP_STYLE: PanelStyle = { borders: [OUTLINE, REEL_BORDER], fill: TOOLTIP };
const CURSOR_STYLE: CornersStyle = { color: CURSOR, length: 7, thickness: 2 };
const CURSOR_PULSE_TICKS = 24;

/**
 * Курсор на клетке с символом и подсказка о нём. (x, y) — левый верхний угол клетки.
 * Уголки курсора то прижаты к клетке, то отодвинуты на пиксель; сама клетка неподвижна.
 */
export function drawSelectedSymbol(screen: FrameBuffer, x: number, y: number, symbol: SymbolId, tick: number): void {
  const offset = blink(tick, CURSOR_PULSE_TICKS) ? 0 : 1;
  drawCorners(screen, x - offset, y - offset, CELL_WIDTH + offset * 2, CELL_HEIGHT + offset * 2, CURSOR_STYLE);
  drawTooltip(screen, x, y, symbol);
}

/** Строки подсказки о том, что приносит символ. */
function describeEffects(symbol: SymbolId): string[] {
  const { payout, bonus } = SYMBOLS[symbol];
  const lines = [`+${payout} when counted`];
  if (bonus) lines.push(`+${bonus.amount} per adjacent ${SYMBOLS[bonus.neighbour].name}`);
  return lines;
}

/** Подсказка под клеткой, а если снизу не помещается в поле — над ней. */
function drawTooltip(screen: FrameBuffer, x: number, y: number, symbol: SymbolId): void {
  const { name } = SYMBOLS[symbol];
  const effects = describeEffects(symbol);
  const width = Math.max(...[name, ...effects].map((line) => measureText(line).width)) + PADDING * 2;
  const height = LINE_HEIGHT * (1 + effects.length) + PADDING * 2;

  const below = y + CELL_HEIGHT + GAP;
  const fitsBelow = below + height <= FIELD_Y + FIELD_HEIGHT;
  const top = fitsBelow ? below : y - GAP - height;
  const centered = Math.floor(x + (CELL_WIDTH - width) / 2);
  const left = clamp(centered, FIELD_X + 2, FIELD_X + FIELD_WIDTH - width - 2);

  drawPanel(screen, left, top, width, height, TOOLTIP_STYLE);
  drawText(screen, left + PADDING, top + PADDING, name, COINS_GAIN);
  effects.forEach((line, index) => {
    drawText(screen, left + PADDING, top + PADDING + LINE_HEIGHT * (index + 1), line, TOOLTIP_TEXT);
  });
}

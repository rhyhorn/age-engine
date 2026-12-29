import { drawText, drawTextRight, mixColor, type Color, type FrameBuffer } from 'age';
import { BACKGROUND, HOLD_BAR_EDGE, TEXT_DIM, TEXT_LIGHT } from '../../palette.ts';
import { METER_WIDTH, METER_X } from './layout.ts';

const BAR_HEIGHT = 4;
const BAR_OFFSET = 9;

/** Деления, которые вот-вот заполнятся: пульсируют за заполненными. */
export interface MeterPending {
  readonly count: number;
  /** Насколько они сейчас залиты: 0 — цвет пустого деления, 1 — цвет заливки. */
  readonly glow: number;
}

/**
 * Счётчик в левой колонке: слева подпись, справа «значение/предел», под ними полоса на всю
 * ширину с делением на каждую единицу. Деления заполняются слева направо; `pending` следующих
 * делений пульсируют.
 */
export function drawMeter(
  screen: FrameBuffer,
  y: number,
  label: string,
  value: number,
  max: number,
  fill: Color,
  pending: MeterPending | null = null,
): void {
  drawText(screen, METER_X, y, label, TEXT_DIM);
  const count = `${value}/${max}`;
  drawTextRight(screen, METER_X + METER_WIDTH, y, count, TEXT_LIGHT);

  // Фон полосы — цвет рамки: между делениями остаются линии по 1 px.
  const barY = y + BAR_OFFSET;
  screen.fillRect(METER_X, barY, METER_WIDTH, BAR_HEIGHT, HOLD_BAR_EDGE);
  const inner = METER_WIDTH - 1;
  for (let i = 0; i < max; i++) {
    // Границы делений округляются, чтобы деления заняли всю ширину при любом их числе.
    const left = METER_X + 1 + Math.round((i * inner) / max);
    const right = METER_X + Math.round(((i + 1) * inner) / max);
    const isPending = pending !== null && i >= value && i < value + pending.count;
    const color = i < value ? fill : isPending ? mixColor(BACKGROUND, fill, pending.glow) : BACKGROUND;
    screen.fillRect(left, barY + 1, right - left, BAR_HEIGHT - 2, color);
  }
}

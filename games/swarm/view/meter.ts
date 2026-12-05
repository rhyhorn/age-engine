import { drawText, measureText, type Color, type FrameBuffer } from 'age';
import { BACKGROUND, HOLD_BAR_EDGE, TEXT_DIM, TEXT_LIGHT } from '../palette.ts';
import { METER_WIDTH, METER_X } from './layout.ts';

const BAR_HEIGHT = 4;
const BAR_OFFSET = 9;

/**
 * Счётчик в левой колонке: слева подпись, справа «значение/предел», под ними полоса на всю
 * ширину с делением на каждую единицу. Деления заполняются слева направо.
 */
export function drawMeter(screen: FrameBuffer, y: number, label: string, value: number, max: number, fill: Color): void {
  drawText(screen, METER_X, y, label, TEXT_DIM);
  const count = `${value}/${max}`;
  drawText(screen, METER_X + METER_WIDTH - measureText(count).width, y, count, TEXT_LIGHT);

  // Фон полосы — цвет рамки: между делениями остаются линии по 1 px.
  const barY = y + BAR_OFFSET;
  screen.fillRect(METER_X, barY, METER_WIDTH, BAR_HEIGHT, HOLD_BAR_EDGE);
  const inner = METER_WIDTH - 1;
  for (let i = 0; i < max; i++) {
    // Границы делений округляются, чтобы деления заняли всю ширину при любом их числе.
    const left = METER_X + 1 + Math.round((i * inner) / max);
    const right = METER_X + Math.round(((i + 1) * inner) / max);
    screen.fillRect(left, barY + 1, right - left, BAR_HEIGHT - 2, i < value ? fill : BACKGROUND);
  }
}

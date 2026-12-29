import type { FrameBuffer } from 'age';
import { STRIKE_CORE, STRIKE_EDGE, STRIKE_FLASH } from '../../palette.ts';
import type { StrikeView } from './EventPlayer.ts';
import { FEET_Y, FLOOR_Y, type ArenaLayout } from './layout.ts';

const SLASH_LENGTH = 26;
// Разрез на высоте корпуса бойца: от плеча к бедру.
const SLASH_TOP = FEET_Y - 30;
const FLASH_HEIGHT = 2;
const SPARK_COUNT = 4;

/**
 * Удар по клеткам: по каждой проходит диагональный разрез, кромка плиты
 * вспыхивает, в конце разлетаются искры. Полупрозрачности нет, поэтому
 * разрез не тает, а укорачивается с хвоста.
 */
export function drawStrike(screen: FrameBuffer, layout: ArenaLayout, strike: StrikeView): void {
  const t = strike.progress;
  // Голова разреза пролетает за первые 40% времени, хвост догоняет её к концу.
  const head = Math.min(1, t / 0.4) * SLASH_LENGTH;
  const tail = Math.max(0, (t - 0.4) / 0.6) * SLASH_LENGTH;

  for (const cell of strike.cells) {
    const cx = layout.cellCenterX(cell);
    const left = cx - SLASH_LENGTH / 2;

    if (t < 0.5) screen.fillRect(layout.cellLeft(cell), FLOOR_Y, layout.cellWidth, FLASH_HEIGHT, STRIKE_FLASH);

    for (let i = Math.floor(tail); i < head; i++) {
      screen.setPixel(left + i, SLASH_TOP + i, STRIKE_CORE);
      screen.setPixel(left + i + 1, SLASH_TOP + i, STRIKE_CORE);
      screen.setPixel(left + i, SLASH_TOP + i + 1, STRIKE_EDGE);
    }

    if (t > 0.4) {
      const spread = Math.round((t - 0.4) * 20);
      const cy = SLASH_TOP + SLASH_LENGTH / 2;
      for (let i = 0; i < SPARK_COUNT; i++) {
        const dx = i % 2 === 0 ? -1 : 1;
        const dy = i < 2 ? -1 : 1;
        screen.setPixel(cx + dx * (spread + 2), cy + dy * spread, STRIKE_EDGE);
      }
    }
  }
}

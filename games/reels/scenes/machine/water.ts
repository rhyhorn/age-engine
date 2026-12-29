import type { FrameBuffer } from 'age';
import { REEL_COUNT } from '../../rules/SlotMachine.ts';
import { REEL_WATER, REEL_WATER_SURFACE } from '../../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_HEIGHT, FIELD_Y, reelX } from '../../ui/layout.ts';

/** Поверхность — гребни и впадины одинаковой длины, разница между ними — пиксель. */
const WAVE_LENGTH = 11;
/** Раз в столько тиков волна сдвигается на пиксель. */
const DRIFT_TICKS = 10;

/** Вода на барабанах; рисуется под символами. */
export function drawWater(screen: FrameBuffer, rows: number, tick: number): void {
  const height = rows * CELL_HEIGHT;
  const top = FIELD_Y + FIELD_HEIGHT - height;
  const drift = Math.floor(tick / DRIFT_TICKS) % (WAVE_LENGTH * 2);
  for (let reel = 0; reel < REEL_COUNT; reel++) {
    const left = reelX(reel);
    const right = left + CELL_WIDTH;
    screen.fillRect(left, top + 1, CELL_WIDTH, height - 1, REEL_WATER);
    // Волна общая на всё поле: между барабанами она не рвётся.
    const firstWave = Math.floor((left - drift) / WAVE_LENGTH);
    for (let wave = firstWave; wave * WAVE_LENGTH + drift < right; wave++) {
      const start = Math.max(left, wave * WAVE_LENGTH + drift);
      const end = Math.min(right, (wave + 1) * WAVE_LENGTH + drift);
      const isCrest = wave % 2 === 0;
      screen.fillRect(start, isCrest ? top : top + 1, end - start, 1, REEL_WATER_SURFACE);
    }
  }
}

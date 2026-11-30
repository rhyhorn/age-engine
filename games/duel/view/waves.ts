import { SCREEN_WIDTH, blink, drawPanel, drawTextCentered, measureText, type FrameBuffer, type PanelStyle } from 'age';
import { HUD_TEXT, PANEL_BORDER, PANEL_FILL, PANEL_HIGHLIGHT, PANEL_TRIM, WAVE_TRACK_DOT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import type { WaveBannerView } from './EventPlayer.ts';

const TRACK_TOP = 4;
// Между иконками — пунктир из трёх точек.
const TRACK_GAP = 13;
const DOTS = [2, 6, 10];
const BRACKET_PADDING = 2;
const BRACKET_LENGTH = 3;
const WAVE_LABEL_GAP = 3;

const BANNER_TOP = 36;
const BANNER_PADDING_X = 10;
const BANNER_PADDING_Y = 6;
// В последней доле показа табличка мигает перед исчезновением.
const BANNER_BLINK_START = 0.75;
const BANNER_BLINK_TICKS = 4;
const BANNER: PanelStyle = { borders: [PANEL_BORDER, PANEL_TRIM], fill: PANEL_FILL, highlight: PANEL_HIGHLIGHT };

/**
 * Трек волн комнаты вверху экрана: череп на каждую волну и дверь в конце,
 * между ними пунктир. Пройденные волны тусклые, идущая — в уголках.
 * current — индекс идущей волны (waveCount — дверь: комната пройдена), -1 — ещё ни одной.
 */
export function drawWaveTrack(screen: FrameBuffer, resources: Resources, current: number, waveCount: number): void {
  const { skull, clearedSkull, exit } = resources.waveIcons;
  const iconWidth = skull.width;
  const step = iconWidth + TRACK_GAP;
  const width = waveCount * step + exit.width;
  const left = Math.floor((SCREEN_WIDTH - width) / 2);
  const dotY = TRACK_TOP + Math.floor(skull.height / 2);

  for (let i = 0; i <= waveCount; i++) {
    const x = left + i * step;
    const icon = i === waveCount ? exit : i < current ? clearedSkull : skull;
    screen.drawSprite(icon, x, TRACK_TOP);
    if (i === current) drawBrackets(screen, x, TRACK_TOP, icon.width, icon.height);
    if (i === waveCount) break;
    for (const dot of DOTS) screen.fillRect(x + iconWidth + dot, dotY, 1, 1, WAVE_TRACK_DOT);
  }

  if (current >= 0 && current < waveCount) {
    drawTextCentered(screen, TRACK_TOP + skull.height + WAVE_LABEL_GAP, waveLabel(current + 1, waveCount), HUD_TEXT);
  }
}

/** Табличка «WAVE N/M» посреди экрана, пока проигрывается начало волны. */
export function drawWaveBanner(screen: FrameBuffer, banner: WaveBannerView, ticks: number): void {
  if (banner.progress > BANNER_BLINK_START && !blink(ticks, BANNER_BLINK_TICKS)) return;
  const text = waveLabel(banner.wave, banner.waveCount);
  const size = measureText(text);
  const width = size.width + BANNER_PADDING_X * 2;
  const height = size.height + BANNER_PADDING_Y * 2;
  drawPanel(screen, Math.floor((SCREEN_WIDTH - width) / 2), BANNER_TOP, width, height, BANNER);
  drawTextCentered(screen, BANNER_TOP + BANNER_PADDING_Y, text, HUD_TEXT);
}

function waveLabel(wave: number, waveCount: number): string {
  return `WAVE ${wave}/${waveCount}`;
}

// Уголки вокруг иконки: по два отрезка в каждом углу.
function drawBrackets(screen: FrameBuffer, x: number, y: number, width: number, height: number): void {
  const left = x - BRACKET_PADDING;
  const top = y - BRACKET_PADDING;
  const right = x + width + BRACKET_PADDING - 1;
  const bottom = y + height + BRACKET_PADDING - 1;
  for (const cornerX of [left, right]) {
    for (const cornerY of [top, bottom]) {
      const towardX = cornerX === left ? cornerX : cornerX - BRACKET_LENGTH + 1;
      const towardY = cornerY === top ? cornerY : cornerY - BRACKET_LENGTH + 1;
      screen.fillRect(towardX, cornerY, BRACKET_LENGTH, 1, HUD_TEXT);
      screen.fillRect(cornerX, towardY, 1, BRACKET_LENGTH, HUD_TEXT);
    }
  }
}

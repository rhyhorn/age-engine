import { rgb, type Color } from '../graphics/color.ts';
import { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { drawTextCentered } from '../graphics/text.ts';
import type { Platform } from '../platform/Platform.ts';
import { drawGauge, type GaugeStyle } from '../ui/Gauge.ts';

export interface LoadingStyle {
  readonly background: Color;
  /** Цвет названия игры. */
  readonly title: Color;
  readonly gauge: GaugeStyle;
}

export const DEFAULT_LOADING_STYLE: LoadingStyle = {
  background: rgb(12, 12, 20),
  title: rgb(230, 230, 240),
  gauge: { borders: [rgb(110, 110, 140)], fill: rgb(30, 30, 46), bar: rgb(230, 230, 240) },
};

/** Быстрая загрузка обходится без экрана: он бы только мигнул. */
const SHOW_AFTER_MS = 300;
/** Вывод кадра сам занимает время, поэтому не после каждой картинки. */
const REFRESH_INTERVAL_MS = 100;

const TITLE_Y = 104;
const GAUGE_Y = 122;
const GAUGE_WIDTH = 120;
const GAUGE_HEIGHT = 8;

/** Название игры и полоса загрузки; виден, пока идёт `init` игры. */
export class LoadingScreen {
  private readonly platform: Platform;
  private readonly title: string;
  private readonly style: LoadingStyle;
  private nextShow: number;
  private progress = 0;
  private screen: FrameBuffer | null = null;

  constructor(platform: Platform, title: string, style: LoadingStyle = DEFAULT_LOADING_STYLE) {
    this.platform = platform;
    this.title = title;
    this.style = style;
    this.nextShow = platform.now() + SHOW_AFTER_MS;
  }

  update(loaded: number, total: number): void {
    // Игра может запросить новые картинки по ходу загрузки; назад полоса не идёт.
    this.progress = Math.max(this.progress, loaded / total);
    const now = this.platform.now();
    if (now < this.nextShow) return;
    this.nextShow = now + REFRESH_INTERVAL_MS;
    this.show();
  }

  private show(): void {
    const { background, title, gauge } = this.style;
    const screen = (this.screen ??= new FrameBuffer());
    screen.clear(background);
    drawTextCentered(screen, TITLE_Y, this.title, title);
    drawGauge(screen, (screen.width - GAUGE_WIDTH) / 2, GAUGE_Y, GAUGE_WIDTH, GAUGE_HEIGHT, this.progress, gauge);
    this.platform.present(screen.pixels);
  }
}

import type { Assets } from '../assets/Assets.ts';
import { rgb } from '../graphics/color.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { drawText, measureText } from '../graphics/text.ts';
import type { Platform } from '../platform/Platform.ts';

// Раз в секунду, а не каждый кадр: иначе цифры мелькают и их не прочитать.
const REFRESH_INTERVAL_MS = 1000;
const MARGIN = 2;
const PADDING = 2;
const BACKGROUND = rgb(0, 0, 0);
const TEXT = rgb(80, 255, 120);

export class DebugOverlay {
  enabled: boolean;
  private readonly platform: Platform;
  private readonly assets: Assets;
  private windowStart: number;
  private frames = 0;
  private ticks = 0;
  private cpuTotal = 0;
  private cpuMax = 0;
  private lines: string[] = ['...'];

  constructor(platform: Platform, assets: Assets, enabled: boolean) {
    this.platform = platform;
    this.assets = assets;
    this.enabled = enabled;
    this.windowStart = platform.now();
  }

  toggle(): void {
    this.enabled = !this.enabled;
  }

  recordFrame(now: number, ticks: number, cpuMs: number): void {
    this.frames++;
    this.ticks += ticks;
    this.cpuTotal += cpuMs;
    this.cpuMax = Math.max(this.cpuMax, cpuMs);

    const elapsed = now - this.windowStart;
    if (elapsed < REFRESH_INTERVAL_MS) return;

    const perSecond = (count: number) => Math.round((count * 1000) / elapsed);
    const heap = this.platform.memoryUsage?.() ?? null;
    this.lines = [
      `FPS ${perSecond(this.frames)}  TPS ${perSecond(this.ticks)}`,
      `CPU ${(this.cpuTotal / this.frames).toFixed(1)} ms  MAX ${this.cpuMax.toFixed(1)}`,
      `ASSETS ${formatBytes(this.assets.bytesUsed)}`,
      `HEAP ${heap === null ? 'n/a' : formatBytes(heap)}`,
    ];

    this.windowStart = now;
    this.frames = 0;
    this.ticks = 0;
    this.cpuTotal = 0;
    this.cpuMax = 0;
  }

  draw(screen: FrameBuffer): void {
    const text = this.lines.join('\n');
    const { width, height } = measureText(text);
    screen.fillRect(MARGIN, MARGIN, width + PADDING * 2, height + PADDING * 2, BACKGROUND);
    drawText(screen, MARGIN + PADDING, MARGIN + PADDING, text, TEXT);
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

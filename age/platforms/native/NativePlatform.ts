import type { InputState, Platform, Rasterizer } from "age";
import type { AgeHost } from "./host.ts";

/** Платформа поверх нативного хоста: вся работа — в C, здесь только переходник. */
export class NativePlatform implements Platform {
  readonly rasterizer: Rasterizer | undefined;

  constructor(private readonly host: AgeHost) {
    this.rasterizer = host.raster;
  }

  present(frame: Uint32Array): void {
    this.host.present(frame);
  }

  readInput(): InputState {
    return { buttons: this.host.buttons(), toggleDebug: this.host.debugToggled() };
  }

  submitAudio(samples: Float32Array): void {
    this.host.submitAudio?.(samples);
  }

  // Ресурсы лежат в папке картриджа и читаются синхронно, промис — только ради
  // общего интерфейса Platform.
  loadAsset(path: string): Promise<Uint8Array> {
    try {
      return Promise.resolve(new Uint8Array(this.host.readFile(`assets/${path}`)));
    } catch (e) {
      return Promise.reject(new Error(`Не удалось загрузить "${path}": ${String(e)}`));
    }
  }

  readSave(): string | null {
    return this.host.readSave();
  }

  writeSave(data: string | null): void {
    this.host.writeSave(data);
  }

  now(): number {
    return this.host.now();
  }

  run(step: () => void): void {
    this.host.run(step);
  }

  memoryUsage(): number | null {
    return this.host.memoryUsage();
  }
}

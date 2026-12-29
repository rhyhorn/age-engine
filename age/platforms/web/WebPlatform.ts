import { SCREEN_HEIGHT, SCREEN_WIDTH, type InputState, type Platform } from "age";
import { AudioOutput } from "./AudioOutput.ts";
import { readGamepads } from "./GamepadInput.ts";
import { KeyboardInput } from "./KeyboardInput.ts";

/**
 * Платформа для браузера: выводит кадровый буфер на <canvas> через putImageData.
 * Масштабирование до размера окна — только CSS, целым множителем, без сглаживания.
 */
export class WebPlatform implements Platform {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly bytes: Uint8ClampedArray;
  private readonly keyboard = new KeyboardInput();
  private readonly audio = new AudioOutput();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly assetUrls: ReadonlyMap<string, string>,
    private readonly saveKey: string,
    /** В этот элемент вписывается экран; по умолчанию — всё окно. */
    private readonly viewport: HTMLElement = document.documentElement,
  ) {
    canvas.width = SCREEN_WIDTH;
    canvas.height = SCREEN_HEIGHT;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D недоступен");
    this.ctx = ctx;
    this.image = ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.bytes = this.image.data;

    window.addEventListener("resize", () => this.fit());
    this.fit();
  }

  present(frame: Uint32Array): void {
    this.bytes.set(new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength));
    this.ctx.putImageData(this.image, 0, 0);
  }

  readInput(): InputState {
    const keyboard = this.keyboard.read();
    return { buttons: keyboard.buttons | readGamepads(), toggleDebug: keyboard.toggleDebug };
  }

  submitAudio(samples: Float32Array): void {
    this.audio.submit(samples);
  }

  async loadAsset(path: string): Promise<Uint8Array> {
    const url = this.assetUrls.get(path);
    if (!url) throw new Error(`Ресурс "${path}" не найден в папке assets/ игры`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Не удалось загрузить "${path}": ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }

  // localStorage бывает запрещён или переполнен — тогда игра работает, но без сохранений.
  readSave(): string | null {
    try {
      return localStorage.getItem(this.saveKey);
    } catch (e) {
      console.warn("Сохранение недоступно:", e);
      return null;
    }
  }

  writeSave(data: string | null): void {
    try {
      if (data === null) localStorage.removeItem(this.saveKey);
      else localStorage.setItem(this.saveKey, data);
    } catch (e) {
      console.warn("Не удалось записать сохранение:", e);
    }
  }

  now(): number {
    return performance.now();
  }

  run(step: () => void): void {
    const frame = () => {
      step();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // Нестандартное API, есть только в Chromium; значение грубое и обновляется с задержкой.
  memoryUsage(): number | null {
    const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
    return memory?.usedJSHeapSize ?? null;
  }

  /** Наибольший целый масштаб, помещающийся в `viewport`. */
  private fit(): void {
    const scale = Math.max(
      1,
      Math.floor(Math.min(this.viewport.clientWidth / SCREEN_WIDTH, this.viewport.clientHeight / SCREEN_HEIGHT)),
    );
    this.canvas.style.width = `${SCREEN_WIDTH * scale}px`;
    this.canvas.style.height = `${SCREEN_HEIGHT * scale}px`;
  }
}

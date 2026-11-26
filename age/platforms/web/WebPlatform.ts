import { Button, SCREEN_HEIGHT, SCREEN_WIDTH, type ButtonMask, type InputState, type Platform } from "age";

/** Клавиатура → кнопки консоли. */
const KEY_MAP: Record<string, ButtonMask> = {
  ArrowUp: Button.Up,
  ArrowDown: Button.Down,
  ArrowLeft: Button.Left,
  ArrowRight: Button.Right,
  KeyZ: Button.A,
  KeyX: Button.B,
  Enter: Button.Start,
  ShiftRight: Button.Select,
};

const DEBUG_KEY = "F3";

/**
 * Платформа для браузера: выводит кадровый буфер на <canvas> через putImageData.
 * Масштабирование до размера окна — только CSS, целым множителем, без сглаживания.
 */
export class WebPlatform implements Platform {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly bytes: Uint8ClampedArray;
  private buttons: ButtonMask = 0;
  /** Нажатия с прошлого опроса — чтобы короткое нажатие между шагами не потерялось. */
  private latched: ButtonMask = 0;
  private debugToggleRequested = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly assetUrls: ReadonlyMap<string, string>,
  ) {
    canvas.width = SCREEN_WIDTH;
    canvas.height = SCREEN_HEIGHT;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D недоступен");
    this.ctx = ctx;
    this.image = ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.bytes = this.image.data;

    window.addEventListener("keydown", (e) => this.onKey(e, true));
    window.addEventListener("keyup", (e) => this.onKey(e, false));
    window.addEventListener("blur", () => (this.buttons = this.latched = 0));
    window.addEventListener("resize", () => this.fit());
    this.fit();
  }

  present(frame: Uint32Array): void {
    this.bytes.set(new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength));
    this.ctx.putImageData(this.image, 0, 0);
  }

  readInput(): InputState {
    const state = { buttons: this.buttons | this.latched, toggleDebug: this.debugToggleRequested };
    this.latched = 0;
    this.debugToggleRequested = false;
    return state;
  }

  submitAudio(_samples: Float32Array): void {
    // Звук пока не реализован.
  }

  async loadAsset(path: string): Promise<Uint8Array> {
    const url = this.assetUrls.get(path);
    if (!url) throw new Error(`Ресурс "${path}" не найден в папке assets/ игры`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Не удалось загрузить "${path}": ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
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

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (e.code === DEBUG_KEY) {
      e.preventDefault();
      if (down && !e.repeat) this.debugToggleRequested = true;
      return;
    }
    const button = KEY_MAP[e.code];
    if (button === undefined) return;
    e.preventDefault();
    if (down) {
      this.buttons |= button;
      this.latched |= button;
    } else {
      this.buttons &= ~button;
    }
  }

  /** Наибольший целый масштаб, помещающийся в окно. */
  private fit(): void {
    const scale = Math.max(
      1,
      Math.floor(Math.min(window.innerWidth / SCREEN_WIDTH, window.innerHeight / SCREEN_HEIGHT)),
    );
    this.canvas.style.width = `${SCREEN_WIDTH * scale}px`;
    this.canvas.style.height = `${SCREEN_HEIGHT * scale}px`;
  }
}

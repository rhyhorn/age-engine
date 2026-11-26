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

  constructor(private readonly canvas: HTMLCanvasElement) {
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
    const buttons = this.buttons | this.latched;
    this.latched = 0;
    return { buttons };
  }

  submitAudio(_samples: Float32Array): void {
    // Звук пока не реализован.
  }

  async loadAsset(path: string): Promise<Uint8Array> {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Не удалось загрузить ${path}: ${res.status}`);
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

  private onKey(e: KeyboardEvent, down: boolean): void {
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

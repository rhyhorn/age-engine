import type { Point } from "../math/Point.ts";
import type { Color } from "./color.ts";
import type { FrameBuffer } from "./FrameBuffer.ts";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./screen.ts";

/** Прямоугольник в координатах мира. */
export interface WorldRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface CameraOptions {
  /** Точка мира в левом верхнем углу экрана. По умолчанию — (0, 0). */
  readonly x?: number;
  readonly y?: number;
  /** Сколько пикселей экрана в единице мира. По умолчанию — 1. */
  readonly scale?: number;
}

/** Какую часть мира видно на экране. Не меняется: сдвиг даёт новую камеру. */
export class Camera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;

  constructor({ x = 0, y = 0, scale = 1 }: CameraOptions = {}) {
    if (scale <= 0) throw new Error(`Camera: масштаб должен быть больше нуля, а не ${scale}`);
    this.x = x;
    this.y = y;
    this.scale = scale;
  }

  /** Часть мира, которая помещается на экран. */
  get visible(): WorldRect {
    return {
      left: this.x,
      right: this.x + SCREEN_WIDTH / this.scale,
      top: this.y,
      bottom: this.y + SCREEN_HEIGHT / this.scale,
    };
  }

  toScreen({ x, y }: Point): Point {
    return { x: (x - this.x) * this.scale, y: (y - this.y) * this.scale };
  }

  /** Камера, сдвинутая на (dx, dy) пикселей экрана. */
  movedBy(dx: number, dy: number): Camera {
    return new Camera({ x: this.x + dx / this.scale, y: this.y + dy / this.scale, scale: this.scale });
  }

  fillRect(screen: FrameBuffer, { left, right, top, bottom }: WorldRect, color: Color): void {
    const from = this.toScreen({ x: left, y: top });
    const to = this.toScreen({ x: right, y: bottom });
    screen.fillRect(from.x, from.y, to.x - from.x, to.y - from.y, color);
  }
}

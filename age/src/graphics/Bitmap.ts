// Пиксели построчно, формат как у FrameBuffer (см. color.ts).
export interface Bitmap {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint32Array;
}

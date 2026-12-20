import type { Bitmap } from '../graphics/Bitmap.ts';
import type { Platform } from '../platform/Platform.ts';
import { decodePng } from './png.ts';

/** `loaded` из `total` запрошенных картинок готовы. */
export type LoadingListener = (loaded: number, total: number) => void;

export class Assets {
  /** Вызывается после каждой загруженной картинки. */
  onProgress: LoadingListener | null = null;
  private readonly platform: Platform;
  private readonly loading = new Map<string, Promise<Bitmap>>();
  private readonly images = new Map<string, Bitmap>();

  constructor(platform: Platform) {
    this.platform = platform;
  }

  loadImage(path: string): Promise<Bitmap> {
    let promise = this.loading.get(path);
    if (!promise) {
      promise = this.platform.loadAsset(path).then((bytes) => {
        const image = decodePng(bytes);
        this.images.set(path, image);
        this.onProgress?.(this.images.size, this.loading.size);
        return image;
      });
      promise.catch(() => this.loading.delete(path));
      this.loading.set(path, promise);
    }
    return promise;
  }

  async loadImages(paths: readonly string[]): Promise<void> {
    await Promise.all(paths.map((path) => this.loadImage(path)));
  }

  image(path: string): Bitmap {
    const image = this.images.get(path);
    if (!image) throw new Error(`Assets: картинка "${path}" не загружена — вызовите loadImage до использования`);
    return image;
  }

  isLoaded(path: string): boolean {
    return this.images.has(path);
  }

  get bytesUsed(): number {
    let total = 0;
    for (const image of this.images.values()) {
      total += image.pixels.byteLength;
    }
    return total;
  }
}

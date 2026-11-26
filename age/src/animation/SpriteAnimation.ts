import type { Sprite } from '../graphics/Sprite.ts';

export interface SpriteAnimation {
  readonly frames: readonly Sprite[];
  readonly frameDuration: number;
  readonly loop?: boolean;
}

export class SpriteAnimator {
  private current: SpriteAnimation;
  private elapsed = 0;

  constructor(animation: SpriteAnimation) {
    if (animation.frames.length === 0) throw new Error('SpriteAnimation: нужен хотя бы один кадр');
    this.current = animation;
  }

  get animation(): SpriteAnimation {
    return this.current;
  }

  get frameIndex(): number {
    const { frames, frameDuration, loop = true } = this.current;
    const index = frameDuration <= 0 ? 0 : Math.floor(this.elapsed / frameDuration);
    return loop ? index % frames.length : Math.min(index, frames.length - 1);
  }

  get frame(): Sprite {
    return this.current.frames[this.frameIndex]!;
  }

  get isDone(): boolean {
    const { frames, frameDuration, loop = true } = this.current;
    return !loop && this.elapsed >= frames.length * frameDuration;
  }

  play(animation: SpriteAnimation, restart = false): void {
    if (animation.frames.length === 0) throw new Error('SpriteAnimation: нужен хотя бы один кадр');
    if (animation === this.current && !restart) return;
    this.current = animation;
    this.elapsed = 0;
  }

  update(): void {
    if (!this.isDone) this.elapsed++;
  }
}

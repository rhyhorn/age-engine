import type { Sprite } from '../graphics/Sprite.ts';

export interface SpriteAnimation {
  readonly frames: readonly Sprite[];
  readonly frameDuration: number;
  readonly loop?: boolean;
}

/**
 * Анимация из листа кадров по именам: `names[i]` — имя кадра `frames[i]`, `sequence` — порядок
 * показа по именам. Долгая поза — повтор имени подряд.
 */
export function frameSequence<Name extends string>(
  frames: readonly Sprite[],
  names: readonly Name[],
  sequence: readonly Name[],
  frameDuration: number,
  loop = true,
): SpriteAnimation {
  if (frames.length < names.length) {
    throw new Error(`frameSequence: кадров ${frames.length}, а имён ${names.length}`);
  }
  return {
    frames: sequence.map((name) => {
      const index = names.indexOf(name);
      if (index < 0) throw new Error(`frameSequence: нет кадра ${name}`);
      return frames[index]!;
    }),
    frameDuration,
    loop,
  };
}

/** Кадр анимации через `ticks` тиков от начала — без своего состояния, по внешнему счётчику. */
export function animationFrame(animation: SpriteAnimation, ticks: number): Sprite {
  return animation.frames[frameIndexAt(animation, ticks)]!;
}

function frameIndexAt({ frames, frameDuration, loop = true }: SpriteAnimation, ticks: number): number {
  const index = frameDuration <= 0 ? 0 : Math.floor(ticks / frameDuration);
  return loop ? index % frames.length : Math.min(index, frames.length - 1);
}

export class SpriteAnimator {
  private current: SpriteAnimation;
  private elapsed: number;

  /** `startTick` — начать не с первого тика, например чтобы одинаковые анимации шли не в такт. */
  constructor(animation: SpriteAnimation, startTick = 0) {
    if (animation.frames.length === 0) throw new Error('SpriteAnimation: нужен хотя бы один кадр');
    this.current = animation;
    this.elapsed = startTick;
  }

  get animation(): SpriteAnimation {
    return this.current;
  }

  get frameIndex(): number {
    return frameIndexAt(this.current, this.elapsed);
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

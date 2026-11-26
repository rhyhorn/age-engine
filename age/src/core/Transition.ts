import type { FrameBuffer } from '../graphics/FrameBuffer.ts';

export interface Transition {
  readonly duration: number;
  compose(screen: FrameBuffer, from: FrameBuffer, to: FrameBuffer, progress: number): void;
}

export const DEFAULT_TRANSITION_DURATION = 20;

export function slideLeft(duration = DEFAULT_TRANSITION_DURATION): Transition {
  return {
    duration,
    compose(screen, from, to, progress) {
      const offset = Math.round(progress * screen.width);
      screen.blit(from, -offset, 0);
      screen.blit(to, screen.width - offset, 0);
    },
  };
}

export function slideRight(duration = DEFAULT_TRANSITION_DURATION): Transition {
  return {
    duration,
    compose(screen, from, to, progress) {
      const offset = Math.round(progress * screen.width);
      screen.blit(from, offset, 0);
      screen.blit(to, offset - screen.width, 0);
    },
  };
}

import type { IdleMotion } from './definition.ts';

/** Столько кадров покоя подряд. */
export const rest = (count: number): string[] => Array<string>(count).fill('rest');

/** Медленное покачивание — общее для нескольких символов. */
export const SLOW_SWAY: IdleMotion = {
  frames: ['rest', 'left', 'right'],
  sequence: ['rest', 'rest', 'left', 'left', 'rest', 'rest', 'right', 'right'],
  frameTicks: 14,
};

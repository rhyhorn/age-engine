export type Easing = (t: number) => number;

export const linear: Easing = (t) => t;

export const easeInQuad: Easing = (t) => t * t;

export const easeOutQuad: Easing = (t) => 1 - (1 - t) * (1 - t);

export const easeInOutQuad: Easing = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

export const easeOutCubic: Easing = (t) => 1 - (1 - t) ** 3;

/** Высота прыжка по параболе: 0 в начале и в конце, 1 в середине. */
export function arc(t: number): number {
  return 4 * t * (1 - t);
}

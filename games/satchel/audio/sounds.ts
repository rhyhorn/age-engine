import { synthesize, type Sound } from 'age';

export interface Sounds {
  readonly coin: Sound;
  /** Большая кнопка под полем. */
  readonly button: Sound;
  /** Барабан проехал ряд. */
  readonly reelClick: Sound;
  /** Барабан встал. */
  readonly reelStop: Sound;
}

export function createSounds(): Sounds {
  return { coin: coin(), button: button(), reelClick: reelClick(), reelStop: reelStop() };
}

/** Обол звякает о другие: короткий удар и звон, частоты которого нарочно не складываются в аккорд — так звенит металл. */
function coin(): Sound {
  return synthesize([
    { wave: 'noise', frequency: 9000, seconds: 0.012, volume: 0.25 },
    { wave: 'sine', frequency: 1480, seconds: 0.22, volume: 0.45 },
    { wave: 'sine', frequency: 3990, seconds: 0.13, volume: 0.25 },
    { wave: 'sine', frequency: 6230, seconds: 0.06, volume: 0.12 },
  ]);
}

/** Тугая кнопка: удар, когда она вдавилась, и щелчок потише, когда вернулась. */
function button(): Sound {
  return synthesize([
    { wave: 'noise', frequency: 3000, seconds: 0.015, volume: 0.3 },
    { wave: 'triangle', frequency: 560, endFrequency: 260, seconds: 0.07, volume: 0.6 },
    { wave: 'noise', frequency: 6000, seconds: 0.01, delay: 0.075, volume: 0.15 },
    { wave: 'triangle', frequency: 820, endFrequency: 620, seconds: 0.035, delay: 0.075, volume: 0.3 },
  ]);
}

/** Сухой щелчок деревянной трещотки. */
function reelClick(): Sound {
  return synthesize([
    { wave: 'noise', frequency: 5000, seconds: 0.012, volume: 0.35 },
    { wave: 'triangle', frequency: 900, endFrequency: 500, seconds: 0.03, volume: 0.6 },
  ]);
}

/** Тяжёлый барабан упёрся. Кроме низа есть и средние частоты: динамик приставки совсем низких не играет. */
function reelStop(): Sound {
  return synthesize([
    { wave: 'noise', frequency: 1800, seconds: 0.04, volume: 0.35 },
    { wave: 'triangle', frequency: 340, endFrequency: 170, seconds: 0.1, volume: 0.5 },
    { wave: 'sine', frequency: 150, endFrequency: 70, seconds: 0.18, volume: 0.6 },
  ]);
}

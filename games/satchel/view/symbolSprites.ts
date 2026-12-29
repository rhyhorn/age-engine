import { animationFrame, frameSequence, spriteSheet, type Bitmap, type Sprite, type SpriteAnimation } from 'age';
import { SYMBOL_IDS, type SymbolId } from '../machine/symbols.ts';

/** Сдвиг анимации между соседними клетками, чтобы одинаковые символы двигались вразнобой. */
const CELL_PHASE_TICKS = 37;

export interface SymbolSprites {
  /** Спокойный вид символа — первый кадр листа. */
  readonly still: Readonly<Record<SymbolId, Sprite>>;
  readonly idle: Readonly<Record<SymbolId, SpriteAnimation>>;
  /** Другой вид в верхнем ряду — у тех, кто там срабатывает сильнее (`SkyGaze`). */
  readonly awake: Readonly<Partial<Record<SymbolId, AwakeLook>>>;
}

export interface AwakeLook {
  readonly halfOpen: Sprite;
  readonly idle: SpriteAnimation;
}

interface IdleMotion {
  /** Кадры листа по порядку. */
  readonly frames: readonly string[];
  /** Порядок показа: долгий покой и короткое движение. */
  readonly sequence: readonly string[];
  readonly frameTicks: number;
}

const rest = (count: number): string[] => Array<string>(count).fill('rest');

/** Дрожит огонь; свечи разной длины — в одном ритме. */
const CANDLE_MOTION: IdleMotion = {
  frames: ['rest', 'left', 'right'],
  sequence: ['rest', 'left', 'rest', 'right', 'right', 'rest', 'left', 'right'],
  frameTicks: 7,
};

const SLOW_SWAY: IdleMotion = {
  frames: ['rest', 'left', 'right'],
  sequence: ['rest', 'rest', 'left', 'left', 'rest', 'rest', 'right', 'right'],
  frameTicks: 14,
};

const IDLE: Readonly<Record<SymbolId, IdleMotion>> = {
  obol: {
    frames: ['rest', 'glint1', 'glint2', 'glint3', 'glint4', 'glint5'],
    sequence: [...rest(30), 'glint1', 'glint2', 'glint3', 'glint4', 'glint5'],
    frameTicks: 5,
  },
  moth: {
    frames: ['rest', 'half', 'folded'],
    sequence: [...rest(20), 'half', 'folded', 'half', 'rest', 'half', 'folded', 'half', 'rest', 'half', 'folded', 'half'],
    frameTicks: 4,
  },
  lily: {
    frames: ['rest', 'left', 'right'],
    sequence: ['rest', 'left', 'left', 'rest', 'right', 'right'],
    frameTicks: 16,
  },
  digger: {
    frames: ['rest', 'lift', 'high'],
    sequence: [...rest(22), 'lift', 'high', 'high', 'lift', 'rest', 'lift', 'high', 'high', 'lift'],
    frameTicks: 6,
  },
  raven: {
    frames: ['rest', 'bow', 'caw'],
    sequence: [...rest(16), 'bow', 'bow', 'rest', 'rest', 'caw', 'caw', 'rest', 'caw', 'caw'],
    frameTicks: 7,
  },
  drowned: {
    frames: ['rest', 'lower', 'lowest'],
    sequence: ['rest', 'rest', 'lower', 'lowest', 'lowest', 'lower'],
    frameTicks: 18,
  },
  oar: SLOW_SWAY,
  whirlpool: {
    frames: ['turn1', 'turn2', 'turn3'],
    sequence: ['turn1', 'turn2', 'turn3'],
    frameTicks: 9,
  },
  candle2: CANDLE_MOTION,
  candle1: CANDLE_MOTION,
  moon: SLOW_SWAY,
  reaper: SLOW_SWAY,
  scales: SLOW_SWAY,
  hound: SLOW_SWAY,
  grave: {
    frames: ['rest', 'wisp1', 'wisp2', 'wisp3'],
    sequence: [...rest(18), 'wisp1', 'wisp1', 'wisp2', 'wisp2', 'wisp3', 'wisp3'],
    frameTicks: 6,
  },
  mourner: {
    frames: ['rest', 'tear1', 'tear2', 'tear3'],
    sequence: [...rest(12), 'tear1', 'tear1', 'tear2', 'tear3'],
    frameTicks: 7,
  },
  urn: {
    frames: ['rest', 'ash1', 'ash2', 'ash3'],
    sequence: ['rest', 'rest', 'ash1', 'ash2', 'ash3'],
    frameTicks: 10,
  },
  scribe: {
    frames: ['rest', 'left', 'right'],
    sequence: [...rest(8), 'left', 'right', 'left', 'right', 'left', 'right'],
    frameTicks: 7,
  },
  chain: {
    frames: ['rest', 'glint1', 'glint2', 'glint3'],
    sequence: [...rest(24), 'glint1', 'glint2', 'glint3'],
    frameTicks: 5,
  },
  ghost: {
    frames: ['rest', 'wave1', 'wave2', 'wave3'],
    sequence: ['rest', 'wave1', 'wave2', 'wave3'],
    frameTicks: 12,
  },
};

/** Луна с открытым глазом: смотрит, косится по сторонам и моргает. */
const AWAKE_MOON_FRAMES = ['half', 'open', 'left', 'right'] as const;
const AWAKE_MOON_SEQUENCE = [
  'open', 'open', 'open', 'open', 'left', 'left', 'left', 'open', 'open', 'half', 'open', 'right', 'right', 'right', 'open', 'half',
] as const;
const AWAKE_MOON_FRAME_TICKS = 9;

function awakeMoon(sheet: Bitmap): AwakeLook {
  const sprites = spriteSheet(sheet, sheet.width / AWAKE_MOON_FRAMES.length, sheet.height);
  return {
    halfOpen: sprites[0]!,
    idle: frameSequence(sprites, AWAKE_MOON_FRAMES, AWAKE_MOON_SEQUENCE, AWAKE_MOON_FRAME_TICKS),
  };
}

/** `sheets` — листы кадров в порядке `SYMBOL_IDS`, `moonAwake` — лист луны с открытым глазом. */
export function sliceSymbols(sheets: readonly Bitmap[], moonAwake: Bitmap): SymbolSprites {
  const still = {} as Record<SymbolId, Sprite>;
  const idle = {} as Record<SymbolId, SpriteAnimation>;
  SYMBOL_IDS.forEach((id, index) => {
    const { frames, sequence, frameTicks } = IDLE[id];
    const sheet = sheets[index]!;
    const sprites = spriteSheet(sheet, sheet.width / frames.length, sheet.height);
    still[id] = sprites[0]!;
    idle[id] = frameSequence(sprites, frames, sequence, frameTicks);
  });
  return { still, idle, awake: { moon: awakeMoon(moonAwake) } };
}

/** Кадр символа в клетке остановившегося барабана. */
export function idleSprite({ idle }: SymbolSprites, symbol: SymbolId, cellIndex: number, tick: number): Sprite {
  return animationFrame(idle[symbol], tick + cellIndex * CELL_PHASE_TICKS);
}

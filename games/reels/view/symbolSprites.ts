import { animationFrame, frameSequence, spriteSheet, type Bitmap, type Sprite, type SpriteAnimation } from 'age';
import { SYMBOL_IDS, type SymbolId } from '../machine/symbols.ts';

/** Сдвиг анимации между соседними клетками, чтобы одинаковые символы двигались вразнобой. */
const CELL_PHASE_TICKS = 37;

export interface SymbolSprites {
  /** Спокойный вид символа — первый кадр листа. */
  readonly still: Readonly<Record<SymbolId, Sprite>>;
  readonly idle: Readonly<Record<SymbolId, SpriteAnimation>>;
}

interface IdleMotion {
  /** Кадры листа по порядку. */
  readonly frames: readonly string[];
  /** Порядок показа: долгий покой и короткое движение. */
  readonly sequence: readonly string[];
  readonly frameTicks: number;
}

const rest = (count: number): string[] => Array<string>(count).fill('rest');

const IDLE: Readonly<Record<SymbolId, IdleMotion>> = {
  gold: {
    frames: ['rest', 'glint1', 'glint2', 'glint3', 'glint4', 'glint5'],
    sequence: [...rest(30), 'glint1', 'glint2', 'glint3', 'glint4', 'glint5'],
    frameTicks: 5,
  },
  bee: {
    frames: ['rest', 'half', 'folded'],
    sequence: [...rest(20), 'half', 'folded', 'half', 'rest', 'half', 'folded', 'half', 'rest', 'half', 'folded', 'half'],
    frameTicks: 4,
  },
  flower: {
    frames: ['rest', 'left', 'right'],
    sequence: ['rest', 'left', 'left', 'rest', 'right', 'right'],
    frameTicks: 16,
  },
};

export function sliceSymbols(sheets: Readonly<Record<SymbolId, Bitmap>>): SymbolSprites {
  const still = {} as Record<SymbolId, Sprite>;
  const idle = {} as Record<SymbolId, SpriteAnimation>;
  for (const id of SYMBOL_IDS) {
    const { frames, sequence, frameTicks } = IDLE[id];
    const sheet = sheets[id];
    const sprites = spriteSheet(sheet, sheet.width / frames.length, sheet.height);
    still[id] = sprites[0]!;
    idle[id] = frameSequence(sprites, frames, sequence, frameTicks);
  }
  return { still, idle };
}

/** Кадр символа в клетке остановившегося барабана. */
export function idleSprite({ idle }: SymbolSprites, symbol: SymbolId, cellIndex: number, tick: number): Sprite {
  return animationFrame(idle[symbol], tick + cellIndex * CELL_PHASE_TICKS);
}

import { animationFrame, frameSequence, spriteSheet, type Bitmap, type Sprite, type SpriteAnimation } from 'age';
import { MOON_AWAKE } from './catalog/moon.ts';
import { SYMBOL_IDS, type SymbolId } from './definition.ts';
import { SYMBOLS } from './symbols.ts';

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

function awakeMoon(sheet: Bitmap): AwakeLook {
  const { frames, sequence, frameTicks } = MOON_AWAKE;
  const sprites = spriteSheet(sheet, sheet.width / frames.length, sheet.height);
  return {
    halfOpen: sprites[0]!,
    idle: frameSequence(sprites, frames, sequence, frameTicks),
  };
}

/** `sheets` — листы кадров в порядке `SYMBOL_IDS`, `moonAwake` — лист луны с открытым глазом. */
export function sliceSymbols(sheets: readonly Bitmap[], moonAwake: Bitmap): SymbolSprites {
  const still = {} as Record<SymbolId, Sprite>;
  const idle = {} as Record<SymbolId, SpriteAnimation>;
  SYMBOL_IDS.forEach((id, index) => {
    const { frames, sequence, frameTicks } = SYMBOLS[id].idle;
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

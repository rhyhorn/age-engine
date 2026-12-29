import { FrameBuffer, Sprite, type Color } from 'age';
import type { SymbolId, SymbolRules } from '../../entities/symbols/definition.ts';
import type { WellPlacedSymbol } from '../../rules/SlotMachine.ts';
import { COINS_GAIN, GHOST } from '../../palette.ts';
import type { SymbolSprites } from '../../entities/symbols/symbolSprites.ts';

/** Цвет обводки — чего символ принесёт. */
const COLORS: Readonly<Record<WellPlacedSymbol['gain'], Color>> = { coins: COINS_GAIN, shifts: GHOST };

/** Обводка символов, которые стоят выгодно. */
export class Outlines {
  /** Готовые картинки: у каждого кадра символа — своя для каждого цвета. */
  private readonly ready = new Map<Sprite, Map<Color, Sprite>>();
  private queue: { readonly sprite: Sprite; readonly color: Color }[] = [];
  private readonly scratch = new FrameBuffer(1, 1);

  /**
   * Заранее нарисовать обводку символов, которые скоро окажутся на поле, — по кадру за `update`.
   * Иначе все понадобились бы сразу, как барабаны встали, и в QuickJS это заметный рывок.
   */
  prepare(symbols: Iterable<SymbolId>, rules: SymbolRules, { idle, awake }: SymbolSprites): void {
    this.queue = [...new Set(symbols)].flatMap((symbol) => {
      const { bonus } = rules[symbol];
      if (!bonus) return [];
      const look = awake[symbol];
      const frames = [...idle[symbol].frames, ...(look ? [look.halfOpen, ...look.idle.frames] : [])];
      const color = COLORS[bonus.kind === 'bottomRowShifts' ? 'shifts' : 'coins'];
      return [...new Set(frames)].filter((sprite) => !this.ready.get(sprite)?.has(color)).map((sprite) => ({ sprite, color }));
    });
  }

  update(): void {
    const next = this.queue.shift();
    if (next) this.outlined(next.sprite, next.color);
  }

  /** Тот же рисунок с контуром. Больше исходного на пиксель с каждой стороны, центр — на месте. */
  sprite(sprite: Sprite, gain: WellPlacedSymbol['gain']): Sprite {
    return this.outlined(sprite, COLORS[gain]);
  }

  private outlined(sprite: Sprite, color: Color): Sprite {
    let byColor = this.ready.get(sprite);
    if (!byColor) {
      byColor = new Map();
      this.ready.set(sprite, byColor);
    }
    let result = byColor.get(color);
    if (!result) {
      result = drawOutlined(sprite, color);
      // Первое рисование спрайта дороже остальных: движок разбирает его прозрачность.
      this.scratch.drawSprite(result, 0, 0);
      byColor.set(color, result);
    }
    return result;
  }
}

function drawOutlined(sprite: Sprite, color: Color): Sprite {
  const image = new FrameBuffer(sprite.width + 2, sprite.height + 2);
  image.pixels.fill(0);
  image.drawSprite(sprite, 1, 1);
  const { pixels, width } = image;
  const drawn = pixels.slice();
  // Крайние пиксели — пустая рамка, а при x = 0 соседи читаются из соседней строки, тоже из рамки.
  for (let at = 0; at < drawn.length; at++) {
    if (drawn[at] !== 0) continue;
    if (drawn[at - 1] || drawn[at + 1] || drawn[at - width] || drawn[at + width]) pixels[at] = color;
  }
  return new Sprite(image);
}

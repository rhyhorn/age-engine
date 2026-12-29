import { animationFrame, type Sprite } from 'age';
import { REEL_COUNT, type Field } from '../../rules/SlotMachine.ts';
import type { SymbolId } from '../../entities/symbols/definition.ts';
import type { SymbolSprites } from '../../entities/symbols/symbolSprites.ts';

/** Символ встал в верхний ряд, и глаз открывается не сразу: сначала закрыт, потом приоткрыт. */
const CLOSED_TICKS = 8;
const HALF_OPEN_TICKS = 7;

/** Символы, которые в небе срабатывают сильнее, просыпаются там: луна открывает глаз. */
export class SkyGaze {
  /** Сколько тиков символ верхнего ряда стоит на месте; по барабанам. */
  private readonly ticks: number[] = Array<number>(REEL_COUNT).fill(0);
  private readonly watched: (SymbolId | null)[] = Array<SymbolId | null>(REEL_COUNT).fill(null);

  /** `field` — стоящее поле; null — барабаны крутятся. */
  update(field: Field | null): void {
    for (let reel = 0; reel < REEL_COUNT; reel++) {
      const symbol = field?.[reel]![0] ?? null;
      this.ticks[reel] = symbol === this.watched[reel] ? this.ticks[reel]! + 1 : 0;
      this.watched[reel] = symbol;
    }
  }

  /** Как символ выглядит в верхнем ряду; null — там он такой же, как везде, или ещё спит. */
  sprite({ awake }: SymbolSprites, symbol: SymbolId, reel: number): Sprite | null {
    const look = awake[symbol];
    if (!look || this.watched[reel] !== symbol) return null;
    const ticks = this.ticks[reel]! - CLOSED_TICKS;
    if (ticks < 0) return null;
    return ticks < HALF_OPEN_TICKS ? look.halfOpen : animationFrame(look.idle, ticks - HALF_OPEN_TICKS);
  }
}

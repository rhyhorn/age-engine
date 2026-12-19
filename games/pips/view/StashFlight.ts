import { Tween, easeInOutQuad, lerpPoint, type FrameBuffer } from 'age';
import type { Place, StashMove } from '../battle/Battle.ts';
import { dieSprite, type Resources } from '../resources.ts';
import { placeCenter } from './layout.ts';

const FLIGHT_TICKS = 20;

/** Неиспользованные кубики перелетают с подноса в запас. */
export class StashFlight {
  private readonly moves: readonly StashMove[];
  private readonly flight = new Tween(0, 1, FLIGHT_TICKS, easeInOutQuad);

  constructor(moves: readonly StashMove[]) {
    this.moves = moves;
  }

  get isDone(): boolean {
    return this.flight.isDone;
  }

  /** Летит ли кубик на это место: до прилёта место рисуется пустым. */
  isHeadingTo(place: Place): boolean {
    return this.moves.some(({ to }) => to === place);
  }

  update(): void {
    this.flight.update();
  }

  draw(screen: FrameBuffer, { dice }: Resources): void {
    for (const { from, to, die } of this.moves) {
      const at = lerpPoint(placeCenter(from), placeCenter(to), this.flight.value);
      screen.drawSpriteCentered(dieSprite(dice, die), at.x, at.y);
    }
  }
}

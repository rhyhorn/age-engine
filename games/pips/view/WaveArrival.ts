import { clamp, easeOutQuad, lerpPoint, type Point } from 'age';
import { DECK, enemyPosition } from './layout.ts';

const MOVE_TICKS = 26;
const STAGGER_TICKS = 8;

/** Новая волна выезжает из-под колоды на доску, карта за картой. */
export class WaveArrival {
  private readonly count: number;
  private ticks = 0;

  constructor(count: number) {
    this.count = count;
  }

  get isDone(): boolean {
    return this.ticks >= MOVE_TICKS + (this.count - 1) * STAGGER_TICKS;
  }

  position(index: number): Point {
    const progress = clamp((this.ticks - index * STAGGER_TICKS) / MOVE_TICKS, 0, 1);
    return lerpPoint(DECK, enemyPosition(index), easeOutQuad(progress));
  }

  update(): void {
    this.ticks++;
  }
}

import { easeInQuad, easeOutQuad, lerpPoint, type Point } from 'age';
import type { AllyId } from '../../rules/Battle.ts';
import { attackPoint, enemyPosition } from './layout.ts';

const WINDUP_TICKS = 10;
const STRIKE_TICKS = 10;
const RETURN_TICKS = 18;
/** Насколько карта приподнимается перед ударом. */
const WINDUP_HEIGHT = 8;

const HIT_AT = WINDUP_TICKS + STRIKE_TICKS;

/** Удар врага: карта замахивается, бьёт по карте цели и возвращается на место. */
export class EnemyAttack {
  /** Место врага на доске. */
  readonly index: number;
  readonly victim: AllyId;
  private ticks = 0;

  constructor(index: number, victim: AllyId) {
    this.index = index;
    this.victim = victim;
  }

  /** Карта коснулась цели именно на этом тике. */
  get isHit(): boolean {
    return this.ticks === HIT_AT;
  }

  get isDone(): boolean {
    return this.ticks >= HIT_AT + RETURN_TICKS;
  }

  get position(): Point {
    const seat = enemyPosition(this.index);
    const contact = attackPoint(this.victim);
    const raised = { x: seat.x, y: seat.y - WINDUP_HEIGHT };
    if (this.ticks < WINDUP_TICKS) return lerpPoint(seat, raised, easeOutQuad(this.ticks / WINDUP_TICKS));
    if (this.ticks < HIT_AT) return lerpPoint(raised, contact, easeInQuad((this.ticks - WINDUP_TICKS) / STRIKE_TICKS));
    return lerpPoint(contact, seat, easeOutQuad((this.ticks - HIT_AT) / RETURN_TICKS));
  }

  update(): void {
    this.ticks++;
  }
}

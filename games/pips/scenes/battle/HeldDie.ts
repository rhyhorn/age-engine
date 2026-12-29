import { Tween, easeInOutQuad, lerpPoint, wrap, type FrameBuffer, type Point } from 'age';
import type { Place, Target } from '../../rules/Battle.ts';
import type { Die } from '../../entities/dice.ts';
import { SHADOW } from '../../palette.ts';
import { dieSprite, type Resources } from '../../resources.ts';
import { placeCenter } from './layout.ts';

/** Куда можно положить кубик и где это место на экране. */
export interface Drop {
  readonly target: Target;
  readonly at: Point;
}

const MOVE_TICKS = 16;
/** Взятый кубик приподнят над столом. */
const LIFT = 4;

/**
 * Взятый с подноса или из запаса кубик: летит к слоту, куда подходит, и висит
 * над ним, пока его не положат, не перенесут к другому слоту или не вернут.
 */
export class HeldDie {
  /** Откуда взят кубик. */
  readonly place: Place;
  private readonly die: Die;
  /** Хотя бы одно место. */
  private readonly drops: readonly Drop[];
  private dropIndex = 0;
  private from: Point;
  private to: Point;
  private move = new Tween(0, 1, MOVE_TICKS, easeInOutQuad);
  private isReturning = false;

  constructor(place: Place, die: Die, drops: readonly Drop[]) {
    this.place = place;
    this.die = die;
    this.drops = drops;
    this.from = placeCenter(place);
    this.to = this.drop.at;
  }

  get target(): Target {
    return this.drop.target;
  }

  get isOverSlot(): boolean {
    return !this.isReturning && this.move.isDone;
  }

  get isReturned(): boolean {
    return this.isReturning && this.move.isDone;
  }

  /** Перенести к следующему (1) или предыдущему (-1) подходящему месту. */
  switchTarget(step: -1 | 1): void {
    if (this.isReturning || this.drops.length === 1) return;
    this.dropIndex = wrap(this.dropIndex + step, this.drops.length);
    this.flyTo(this.drop.at);
  }

  /** Вернуть кубик на его место — в том числе с полпути. */
  sendBack(): void {
    if (this.isReturning) return;
    this.isReturning = true;
    this.flyTo(placeCenter(this.place));
  }

  update(): void {
    this.move.update();
  }

  draw(screen: FrameBuffer, { dice }: Resources): void {
    const at = this.position;
    const sprite = dieSprite(dice, this.die);
    screen.fillRect(at.x - sprite.width / 2 + 1, at.y - sprite.height / 2 + 3, sprite.width - 2, sprite.height - 3, SHADOW);
    screen.drawSpriteCentered(sprite, at.x, at.y - LIFT);
  }

  private get drop(): Drop {
    return this.drops[this.dropIndex]!;
  }

  private get position(): Point {
    return lerpPoint(this.from, this.to, this.move.value);
  }

  private flyTo(to: Point): void {
    this.from = this.position;
    this.to = to;
    this.move = new Tween(0, 1, MOVE_TICKS, easeInOutQuad);
  }
}

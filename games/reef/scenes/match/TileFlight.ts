import { Tween, arc, easeInOutQuad, lerpPoint, type Point } from 'age';
import type { Piece } from '../../entities/piece.ts';

const TICKS_PER_LEG = 8;
const MIN_DURATION = 18;
const ARC_HEIGHT = 12;

/** Фишка в пути: по точкам маршрута, в координатах мира. */
export class TileFlight {
  readonly piece: Piece;
  private readonly points: readonly Point[];
  private readonly progress: Tween;

  constructor(piece: Piece, points: readonly Point[]) {
    this.piece = piece;
    this.points = points;
    const legs = points.length - 1;
    this.progress = new Tween(0, legs, Math.max(MIN_DURATION, legs * TICKS_PER_LEG), easeInOutQuad);
  }

  get isDone(): boolean {
    return this.progress.isDone;
  }

  update(): void {
    this.progress.update();
  }

  get position(): Point {
    const legs = this.points.length - 1;
    const leg = Math.min(Math.floor(this.progress.value), legs - 1);
    const t = this.progress.value - leg;
    const { x, y } = lerpPoint(this.points[leg]!, this.points[leg + 1]!, t);
    // Прямой перелёт идёт над другими фишками — по дуге. Маршрут в обход — по дну.
    const isDirect = legs === 1;
    return { x, y: isDirect ? y - ARC_HEIGHT * arc(t) : y };
  }
}

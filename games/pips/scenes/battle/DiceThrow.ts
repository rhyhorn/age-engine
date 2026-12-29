import { Tween, arc, easeOutQuad, lerpPoint, type FrameBuffer } from 'age';
import type { Place, ThrownDie } from '../../rules/Battle.ts';
import { DIE_SIDES } from '../../entities/dice.ts';
import { SHADOW } from '../../palette.ts';
import { dieSprite, type Resources } from '../../resources.ts';
import { THROW_FROM, placeCenter } from './layout.ts';

const FLIGHT_TICKS = 44;
const STAGGER_TICKS = 4;
const SPIN_DEGREES = 720;
const FACE_TICKS = 4;

interface Hop {
  /** Доли полёта. */
  readonly start: number;
  readonly end: number;
  readonly height: number;
}

/** Отскоки: каждый следующий короче и ниже. */
const HOPS: readonly Hop[] = [
  { start: 0, end: 0.55, height: 46 },
  { start: 0.55, end: 0.83, height: 16 },
  { start: 0.83, end: 1, height: 5 },
];
/** С последнего отскока видна уже выпавшая грань. */
const SETTLE_PROGRESS = HOPS[HOPS.length - 1]!.start;

/** Высота кубика над столом: парабола внутри каждого отскока. */
function heightAt(progress: number): number {
  const hop = HOPS.find(({ end }) => progress < end);
  if (!hop) return 0;
  const t = (progress - hop.start) / (hop.end - hop.start);
  return arc(t) * hop.height;
}

/** Полёт кубиков на поднос. Кубики известны до начала полёта, анимация их только показывает. */
export class DiceThrow {
  private readonly thrown: readonly ThrownDie[];
  private readonly flight: Tween;

  constructor(thrown: readonly ThrownDie[]) {
    this.thrown = thrown;
    const duration = FLIGHT_TICKS + (thrown.length - 1) * STAGGER_TICKS;
    this.flight = new Tween(0, duration, duration);
  }

  get isDone(): boolean {
    return this.flight.isDone;
  }

  /** Место первого кубика: на нём встаёт курсор. */
  get firstPlace(): Place {
    return this.thrown[0]!.to;
  }

  /** Летит ли кубик на это место: до прилёта место рисуется пустым. */
  isHeadingTo(place: Place): boolean {
    return this.thrown.some(({ to }) => to === place);
  }

  update(): void {
    this.flight.update();
  }

  draw(screen: FrameBuffer, resources: Resources): void {
    this.thrown.forEach((thrownDie, index) => {
      const ticks = this.flight.value - index * STAGGER_TICKS;
      if (ticks < 0) return;
      this.drawDie(screen, resources, index, thrownDie, ticks);
    });
  }

  private drawDie(screen: FrameBuffer, { dice }: Resources, index: number, { to, die }: ThrownDie, ticks: number): void {
    const progress = Math.min(ticks / FLIGHT_TICKS, 1);
    const travelled = easeOutQuad(progress);
    const ground = lerpPoint(THROW_FROM, placeCenter(to), travelled);
    const height = heightAt(progress);

    if (height > 0) {
      screen.fillRect(ground.x - 6, ground.y + 5, 12, 4, SHADOW);
      screen.fillRect(ground.x - 8, ground.y + 6, 16, 2, SHADOW);
    }
    const tumblingFace = ((die.value + index + Math.floor(ticks / FACE_TICKS)) % DIE_SIDES) + 1;
    const face = progress < SETTLE_PROGRESS ? tumblingFace : die.value;
    screen.drawSpriteTransformed(dieSprite(dice, die, face), ground.x, ground.y - height, {
      angle: (travelled - 1) * SPIN_DEGREES,
      anchorX: 0.5,
      anchorY: 0.5,
    });
  }
}

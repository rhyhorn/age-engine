import { SCREEN_WIDTH, Tween, easeInOutQuad, lerpPoint, type FrameBuffer, type Point, type Random } from 'age';
import type { Resources } from '../resources.ts';
import { beamHits, type Beam } from './laser.ts';

/** Где летун может зависнуть. */
const HOVER_ZONE = { left: 24, right: SCREEN_WIDTH - 24, top: 24, bottom: 85 };
/** Ближе этого новая позиция не выбирается, иначе смена места не заметна. */
const MIN_MOVE_DISTANCE = 90;
const OFFSCREEN_MARGIN = 20;

const FLY_SPEED = 1.8;
const CHARGE_TICKS = 90;
const RECOVER_TICKS = 25;
const WING_TICKS = 7;
const BOB_PERIOD = 50;
const BOB_HEIGHT = 2;

/** Сколько тиков под лучом летун выдерживает. */
const HEALTH = 40;
const HIT_RADIUS = 8;
/** Заряд копится под брюхом. */
const CHARGE_OFFSET_Y = 13;

type Phase =
  | { readonly name: 'fly'; readonly from: Point; readonly to: Point; readonly progress: Tween }
  | { readonly name: 'charge' | 'recover'; ticksLeft: number };

/** Летун: прилетает на позицию, копит заряд, стреляет, перелетает — и так по кругу. */
export class Flyer {
  private readonly random: Random;
  private anchor: Point;
  private phase: Phase;
  private health = HEALTH;
  private underBeam = false;
  private age = 0;

  constructor(random: Random) {
    this.random = random;
    this.anchor = offscreenPoint(random);
    this.phase = this.flyToNewPlace();
  }

  get isDead(): boolean {
    return this.health <= 0;
  }

  get position(): Point {
    const bob = Math.sin((this.age / BOB_PERIOD) * 2 * Math.PI) * BOB_HEIGHT;
    return { x: this.anchor.x, y: this.anchor.y + bob };
  }

  /** Возвращает точку вылета снаряда, если в этот тик летун выстрелил. */
  update(beam: Beam | null): Point | null {
    this.age++;
    this.underBeam = beam !== null && beamHits(beam, this.position, HIT_RADIUS);
    if (this.underBeam) this.health--;
    if (this.isDead) return null;

    const { phase } = this;
    if (phase.name === 'fly') {
      phase.progress.update();
      this.anchor = lerpPoint(phase.from, phase.to, phase.progress.value);
      if (phase.progress.isDone) this.phase = { name: 'charge', ticksLeft: CHARGE_TICKS };
      return null;
    }

    phase.ticksLeft--;
    if (phase.ticksLeft > 0) return null;
    if (phase.name === 'recover') {
      this.phase = this.flyToNewPlace();
      return null;
    }
    this.phase = { name: 'recover', ticksLeft: RECOVER_TICKS };
    return this.chargePoint;
  }

  draw(screen: FrameBuffer, { flyer, flyerHit, charge }: Resources): void {
    const frames = this.underBeam ? flyerHit : flyer;
    const { x, y } = this.position;
    screen.drawSpriteCentered(frames[Math.floor(this.age / WING_TICKS) % frames.length]!, x, y);
    if (this.phase.name === 'charge') {
      const progress = 1 - this.phase.ticksLeft / CHARGE_TICKS;
      const chargePoint = this.chargePoint;
      screen.drawSpriteCentered(charge[Math.floor(progress * charge.length)]!, chargePoint.x, chargePoint.y);
    }
  }

  private get chargePoint(): Point {
    const { x, y } = this.position;
    return { x, y: y + CHARGE_OFFSET_Y };
  }

  private flyToNewPlace(): Phase {
    const from = this.anchor;
    let to: Point;
    do {
      to = {
        x: this.random.int(HOVER_ZONE.left, HOVER_ZONE.right),
        y: this.random.int(HOVER_ZONE.top, HOVER_ZONE.bottom),
      };
    } while (distance(from, to) < MIN_MOVE_DISTANCE);
    return { name: 'fly', from, to, progress: new Tween(0, 1, distance(from, to) / FLY_SPEED, easeInOutQuad) };
  }
}

/** Точка за левым, правым или верхним краем экрана. */
function offscreenPoint(random: Random): Point {
  const side = random.pick(['left', 'right', 'top'] as const);
  if (side === 'top') return { x: random.int(HOVER_ZONE.left, HOVER_ZONE.right), y: -OFFSCREEN_MARGIN };
  const x = side === 'left' ? -OFFSCREEN_MARGIN : SCREEN_WIDTH + OFFSCREEN_MARGIN;
  return { x, y: random.int(HOVER_ZONE.top, HOVER_ZONE.bottom) };
}

function distance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

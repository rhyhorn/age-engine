import { Tween, easeInOutQuad, lerpPoint, type FrameBuffer, type Point, type Random } from 'age';
import type { Attacks, Enemy } from './Enemy.ts';
import { beamHits, type Beam } from './laser.ts';
import type { View } from './View.ts';

/** Летун зависает в видимой части мира с этим отступом от её краёв и не ниже HOVER_BOTTOM. */
const HOVER_MARGIN = 24;
const HOVER_BOTTOM = 85;
/** Ближе этого новая позиция не выбирается, иначе смена места не заметна. */
const MIN_MOVE_DISTANCE = 90;
const OFFSCREEN_MARGIN = 20;

const FLY_SPEED = 1.8;
const CHARGE_TICKS = 90;
const RECOVER_TICKS = 25;
const WING_TICKS = 7;
const BOB_PERIOD = 50;
const BOB_HEIGHT = 2;

/** Луч без улучшений снимает 1 за тик. */
const HEALTH = 40;
const HIT_RADIUS = 8;
/** Заряд копится под брюхом. */
const CHARGE_OFFSET_Y = 13;

type Phase =
  | { readonly name: 'fly'; readonly from: Point; readonly to: Point; readonly progress: Tween }
  | { readonly name: 'charge' | 'recover'; ticksLeft: number };

/** Летун: прилетает на позицию, копит заряд, стреляет, перелетает — и так по кругу. */
export class Flyer implements Enemy {
  private readonly random: Random;
  private anchor: Point;
  private phase: Phase;
  private health = HEALTH;
  private underBeam = false;
  private age = 0;

  constructor(random: Random, view: View) {
    this.random = random;
    this.anchor = offscreenPoint(random, view);
    this.phase = this.flyToNewPlace(view);
  }

  get isDead(): boolean {
    return this.health <= 0;
  }

  get position(): Point {
    const bob = Math.sin((this.age / BOB_PERIOD) * 2 * Math.PI) * BOB_HEIGHT;
    return { x: this.anchor.x, y: this.anchor.y + bob };
  }

  update(beam: Beam | null, view: View, attacks: Attacks): void {
    this.age++;
    this.underBeam = beam !== null && beamHits(beam, this.position, HIT_RADIUS);
    if (beam && this.underBeam) this.health -= beam.damage;
    if (this.isDead) return;

    const { phase } = this;
    if (phase.name === 'fly') {
      phase.progress.update();
      this.anchor = lerpPoint(phase.from, phase.to, phase.progress.value);
      if (phase.progress.isDone) this.phase = { name: 'charge', ticksLeft: CHARGE_TICKS };
      return;
    }

    phase.ticksLeft--;
    if (phase.ticksLeft > 0) return;
    if (phase.name === 'recover') {
      this.phase = this.flyToNewPlace(view);
      return;
    }
    this.phase = { name: 'recover', ticksLeft: RECOVER_TICKS };
    attacks.shoot(this.chargePoint);
  }

  draw(screen: FrameBuffer, view: View): void {
    const { flyer, flyerHit, charge } = view.sprites;
    const frames = this.underBeam ? flyerHit : flyer;
    const { x, y } = view.camera.toScreen(this.position);
    screen.drawSpriteCentered(frames[Math.floor(this.age / WING_TICKS) % frames.length]!, x, y);
    if (this.phase.name === 'charge') {
      const progress = 1 - this.phase.ticksLeft / CHARGE_TICKS;
      const chargePoint = view.camera.toScreen(this.chargePoint);
      screen.drawSpriteCentered(charge[Math.floor(progress * charge.length)]!, chargePoint.x, chargePoint.y);
    }
  }

  private get chargePoint(): Point {
    const { x, y } = this.position;
    return { x, y: y + CHARGE_OFFSET_Y };
  }

  private flyToNewPlace(view: View): Phase {
    const from = this.anchor;
    let to: Point;
    do {
      to = { x: hoverX(this.random, view), y: hoverY(this.random, view) };
    } while (distance(from, to) < MIN_MOVE_DISTANCE);
    return { name: 'fly', from, to, progress: new Tween(0, 1, distance(from, to) / FLY_SPEED, easeInOutQuad) };
  }
}

function hoverX(random: Random, { camera }: View): number {
  const { left, right } = camera.visible;
  return random.int(left + HOVER_MARGIN, right - HOVER_MARGIN);
}

function hoverY(random: Random, { camera }: View): number {
  return random.int(camera.visible.top + HOVER_MARGIN, HOVER_BOTTOM);
}

/** Точка за левым, правым или верхним краем экрана. */
function offscreenPoint(random: Random, view: View): Point {
  const { left, right, top } = view.camera.visible;
  const side = random.pick(['left', 'right', 'top'] as const);
  if (side === 'top') return { x: hoverX(random, view), y: top - OFFSCREEN_MARGIN };
  const x = side === 'left' ? left - OFFSCREEN_MARGIN : right + OFFSCREEN_MARGIN;
  return { x, y: hoverY(random, view) };
}

function distance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

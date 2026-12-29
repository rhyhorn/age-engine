import { pingPong, type FrameBuffer, type Point, type Random } from 'age';
import { DOME_CENTER, DOME_RADIUS, GROUND_Y, domePoint } from '../dome.ts';
import type { Attacks, Enemy } from './Enemy.ts';
import { beamHits, type Beam } from '../laser.ts';
import { terrainAngle, terrainHeight } from '../terrain.ts';
import type { View } from '../View.ts';

const WALK_SPEED = 0.5;
const STEP_TICKS = 10;
const OFFSCREEN_MARGIN = 16;
/** Высота середины тела над землёй: половина спрайта. */
const BODY_HEIGHT = 12;

// Останавливается так, чтобы дуло пушки в крайнем положении не оказалось за
// спиной монстра: иначе вплотную к куполу его было бы не достать.
const ATTACK_DISTANCE = 90;
const WINDUP_TICKS = 35;
const STRIKE_TICKS = 12;
const REST_TICKS = 50;
const LUNGE = 18;
const STRIKE_DAMAGE = 10;
/** Место удара на куполе, градусы от вертикали. */
const STRIKE_ANGLE = 88;

/** Луч без улучшений снимает 1 за тик. */
const HEALTH = 60;
const HIT_RADIUS = 8;

type Phase = 'walk' | 'windup' | 'strike' | 'rest';

/** Наземный монстр: идёт от края к куполу, замахивается и бьёт его, пока жив. */
export class Walker implements Enemy {
  /** С какой стороны от купола: −1 — слева, 1 — справа. */
  private readonly side: -1 | 1;
  /** Расстояние от центра купола по земле. */
  private distance: number;
  private phase: Phase = 'walk';
  private phaseTicks = 0;
  private health = HEALTH;
  private underBeam = false;

  constructor(random: Random, view: View) {
    this.side = random.pick([-1, 1] as const);
    const edge = this.side < 0 ? view.camera.visible.left : view.camera.visible.right;
    this.distance = Math.abs(edge - DOME_CENTER.x) + OFFSCREEN_MARGIN;
  }

  get isDead(): boolean {
    return this.health <= 0;
  }

  get position(): Point {
    const lunge = this.phase === 'strike' ? pingPong(this.phaseTicks, STRIKE_TICKS) * LUNGE : 0;
    const x = DOME_CENTER.x + this.side * (this.distance - lunge);
    return { x, y: GROUND_Y - terrainHeight(x) - BODY_HEIGHT };
  }

  update(beam: Beam | null, _view: View, attacks: Attacks): void {
    this.underBeam = beam !== null && beamHits(beam, this.position, HIT_RADIUS);
    if (beam && this.underBeam) this.health -= beam.damage;
    if (this.isDead) return;

    this.phaseTicks++;
    switch (this.phase) {
      case 'walk':
        this.distance = Math.max(ATTACK_DISTANCE, this.distance - WALK_SPEED);
        if (this.distance === ATTACK_DISTANCE) this.enter('windup');
        break;
      case 'windup':
        if (this.phaseTicks >= WINDUP_TICKS) this.enter('strike');
        break;
      case 'strike':
        // Удар приходится на самую дальнюю точку выпада.
        if (this.phaseTicks === STRIKE_TICKS / 2) {
          attacks.strikeDome(domePoint(this.side * STRIKE_ANGLE, DOME_RADIUS), STRIKE_DAMAGE);
        }
        if (this.phaseTicks >= STRIKE_TICKS) this.enter('rest');
        break;
      case 'rest':
        if (this.phaseTicks >= REST_TICKS) this.enter('windup');
        break;
    }
  }

  draw(screen: FrameBuffer, view: View): void {
    const { walk, windup } = this.underBeam ? view.sprites.walkerHit : view.sprites.walker;
    const step = this.phase === 'walk' ? Math.floor(this.phaseTicks / STEP_TICKS) % walk.length : 0;
    const frame = this.phase === 'windup' ? windup : walk[step]!;
    const { position } = this;
    const { x, y } = view.camera.toScreen(position);
    screen.drawSpriteTransformed(frame, Math.round(x), Math.round(y), {
      angle: terrainAngle(position.x),
      // Спрайт смотрит вправо, а монстр справа идёт влево.
      flipX: this.side > 0,
      anchorX: 0.5,
      anchorY: 0.5,
    });
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseTicks = 0;
  }
}

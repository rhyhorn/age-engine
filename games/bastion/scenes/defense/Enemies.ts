import { Random, type FrameBuffer, type Point } from 'age';
import type { BaseHealth } from '../../entities/BaseHealth.ts';
import type { Attacks, Enemy } from '../../entities/enemies/Enemy.ts';
import { Flyer } from '../../entities/enemies/Flyer.ts';
import type { Beam } from '../../entities/laser.ts';
import { SHOT_DAMAGE, Shot } from '../../entities/enemies/Shot.ts';
import type { View } from '../../entities/View.ts';
import { Walker } from '../../entities/enemies/Walker.ts';
import type { EnemyKind } from '../../rules/Waves.ts';

const SEED = 1;
const BURST_FRAME_TICKS = 4;
const BURST_FRAMES = 4;

interface Burst {
  readonly position: Point;
  age: number;
}

/** Всё вражеское на сцене: сами враги, их снаряды и взрывы. */
export class Enemies {
  private readonly base: BaseHealth;
  private readonly random = new Random(SEED);
  private enemies: Enemy[] = [];
  private shots: Shot[] = [];
  private bursts: Burst[] = [];
  private readonly attacks: Attacks = {
    shoot: (from) => this.shots.push(new Shot(from)),
    strikeDome: (at, damage) => this.hitDome(at, damage),
  };

  constructor(base: BaseHealth) {
    this.base = base;
  }

  get aliveCount(): number {
    return this.enemies.length;
  }

  spawn(kind: EnemyKind, view: View): void {
    this.enemies.push(kind === 'walker' ? new Walker(this.random, view) : new Flyer(this.random, view));
  }

  update(beam: Beam | null, view: View): void {
    for (const burst of this.bursts) burst.age++;
    this.bursts = this.bursts.filter(({ age }) => age < BURST_FRAMES * BURST_FRAME_TICKS);
    this.updateShots();
    this.updateEnemies(beam, view);
  }

  draw(screen: FrameBuffer, view: View): void {
    for (const enemy of this.enemies) enemy.draw(screen, view);
    for (const shot of this.shots) shot.draw(screen, view);
    for (const { position, age } of this.bursts) {
      const { x, y } = view.camera.toScreen(position);
      screen.drawSpriteCentered(view.sprites.burst[Math.floor(age / BURST_FRAME_TICKS)]!, x, y);
    }
  }

  private updateShots(): void {
    for (const shot of this.shots) {
      shot.update();
      if (shot.hasHitDome) this.hitDome(shot.position, SHOT_DAMAGE);
    }
    this.shots = this.shots.filter((shot) => !shot.hasHitDome);
  }

  private updateEnemies(beam: Beam | null, view: View): void {
    for (const enemy of this.enemies) {
      enemy.update(beam, view, this.attacks);
      if (enemy.isDead) this.addBurst(enemy.position);
    }
    this.enemies = this.enemies.filter((enemy) => !enemy.isDead);
  }

  private hitDome(at: Point, damage: number): void {
    this.base.damage(damage);
    this.addBurst(at);
  }

  private addBurst(position: Point): void {
    this.bursts.push({ position, age: 0 });
  }
}

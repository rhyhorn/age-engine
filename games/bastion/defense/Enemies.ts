import { Random, type FrameBuffer, type Point } from 'age';
import type { Resources } from '../resources.ts';
import { Flyer } from './Flyer.ts';
import type { Beam } from './laser.ts';
import { Shot } from './Shot.ts';

const SEED = 1;
const FIRST_SPAWN_TICKS = 60;
const RESPAWN_TICKS = 90;
const BURST_FRAME_TICKS = 4;
const BURST_FRAMES = 4;

interface Burst {
  readonly position: Point;
  age: number;
}

/** Всё вражеское на сцене: летун, его снаряды и взрывы. */
export class Enemies {
  private readonly random = new Random(SEED);
  private flyer: Flyer | null = null;
  private spawnTicks = FIRST_SPAWN_TICKS;
  private shots: Shot[] = [];
  private bursts: Burst[] = [];

  update(beam: Beam | null): void {
    for (const burst of this.bursts) burst.age++;
    this.bursts = this.bursts.filter(({ age }) => age < BURST_FRAMES * BURST_FRAME_TICKS);
    this.updateShots();
    this.updateFlyer(beam);
  }

  draw(screen: FrameBuffer, resources: Resources): void {
    this.flyer?.draw(screen, resources);
    for (const shot of this.shots) shot.draw(screen, resources);
    for (const { position, age } of this.bursts) {
      screen.drawSpriteCentered(resources.burst[Math.floor(age / BURST_FRAME_TICKS)]!, position.x, position.y);
    }
  }

  private updateShots(): void {
    for (const shot of this.shots) {
      shot.update();
      if (shot.hasHitDome) this.addBurst(shot.position);
    }
    this.shots = this.shots.filter((shot) => !shot.hasHitDome);
  }

  private updateFlyer(beam: Beam | null): void {
    if (!this.flyer) {
      this.spawnTicks--;
      if (this.spawnTicks <= 0) this.flyer = new Flyer(this.random);
      return;
    }

    const shotFrom = this.flyer.update(beam);
    if (shotFrom) this.shots.push(new Shot(shotFrom));
    if (this.flyer.isDead) {
      this.addBurst(this.flyer.position);
      this.flyer = null;
      this.spawnTicks = RESPAWN_TICKS;
    }
  }

  private addBurst(position: Point): void {
    this.bursts.push({ position, age: 0 });
  }
}

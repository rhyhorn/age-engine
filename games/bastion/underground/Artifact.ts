import { pingPong, type FrameBuffer, type Point } from 'age';
import type { View } from '../defense/View.ts';
import type { Resources } from '../resources.ts';
import { isInReach, type Drop } from './Drops.ts';
import { ARTIFACT_SIZE, MINE_LEFT, MINE_TOP, TILE_SIZE } from './layout.ts';
import type { Mine } from './Mine.ts';

const PULSE_TICKS = 70;

/**
 * Артефакт в земле. Когда раскопаны все его кубы, он загорается, и из середины
 * можно взять ядро. Спящий артефакт рисует MineView вместе с кубами.
 */
export class Artifact {
  private readonly mine: Mine;
  /** Середина, где лежит ядро, в координатах сетки кубов. */
  private readonly center: Point;
  private isCoreTaken = false;

  constructor(mine: Mine) {
    this.mine = mine;
    this.center = {
      x: (mine.artifact.column + ARTIFACT_SIZE / 2) * TILE_SIZE,
      y: (mine.artifact.row + ARTIFACT_SIZE / 2) * TILE_SIZE,
    };
  }

  /** Можно ли взять ядро из точки `point`. */
  isCoreNear(point: Point): boolean {
    return this.isActive && isInReach(this.center, point);
  }

  /** Вынуть ядро: дальше это обычный груз. */
  takeCore(): Drop {
    this.isCoreTaken = true;
    return { kind: 'core', ...this.center, fallSpeed: 0 };
  }

  draw(screen: FrameBuffer, view: View, { artifact }: Resources, tick: number): void {
    if (!this.isCoreTaken && !this.isActive) return;
    const { x, y } = view.camera.toScreen({
      x: MINE_LEFT + this.mine.artifact.column * TILE_SIZE,
      y: MINE_TOP + this.mine.artifact.row * TILE_SIZE,
    });
    const frame = Math.round(pingPong(tick, PULSE_TICKS) * (artifact.active.length - 1));
    screen.drawSprite(this.isCoreTaken ? artifact.empty : artifact.active[frame]!, x, y);
  }

  private get isActive(): boolean {
    return !this.isCoreTaken && this.mine.isArtifactUncovered;
  }
}

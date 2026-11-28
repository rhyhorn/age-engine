import { Tween } from 'age';
import type { BattleEvent } from '../battle/events.ts';
import { opposite, type Facing, type Fighter } from '../battle/fighter.ts';
import type { ArenaLayout } from './layout.ts';

const MOVE_TICKS = 18;
const MOVE_HEIGHT = 16;
const TURN_TICKS = 10;
const TURN_HEIGHT = 10;

/** Где рисовать бойца в этом кадре. */
export interface FighterPose {
  readonly x: number;
  readonly lift: number;
  readonly jumping: boolean;
  readonly facing: Facing;
}

interface Jump {
  readonly fighter: Fighter;
  readonly x: Tween;
  readonly height: number;
  /** Разворот в прыжке: до верхней точки боец смотрит в прежнюю сторону. */
  readonly turning: boolean;
}

/**
 * Проигрывает события боя по очереди. Состояние боя уже конечное, поэтому
 * анимация лишь показывает путь к нему: прыгающий боец рисуется между
 * старой и новой клеткой, а разворачивающийся подпрыгивает на месте.
 */
export class EventPlayer {
  private readonly layout: ArenaLayout;
  private readonly queue: BattleEvent[] = [];
  private jump: Jump | null = null;

  constructor(layout: ArenaLayout) {
    this.layout = layout;
  }

  get isBusy(): boolean {
    return this.jump !== null || this.queue.length > 0;
  }

  play(events: readonly BattleEvent[]): void {
    this.queue.push(...events);
    this.startNext();
  }

  update(): void {
    if (this.jump) {
      this.jump.x.update();
      if (this.jump.x.isDone) this.jump = null;
    }
    this.startNext();
  }

  pose(fighter: Fighter): FighterPose {
    if (this.jump?.fighter !== fighter) {
      return { x: this.layout.cellCenterX(fighter.cell), lift: 0, jumping: false, facing: fighter.facing };
    }
    // Равномерный ход по X и высота 4·H·t·(1−t) дают параболу с вершиной посередине прыжка.
    const { x, height, turning } = this.jump;
    const t = x.progress;
    const facing = turning && t < 0.5 ? opposite(fighter.facing) : fighter.facing;
    return { x: x.value, lift: 4 * height * t * (1 - t), jumping: true, facing };
  }

  // У событий без анимации (удар, урон) состояние уже видно на экране — они пропускаются.
  private startNext(): void {
    while (!this.jump && this.queue.length > 0) {
      const event = this.queue.shift()!;
      if (event.type === 'moved') {
        const from = this.layout.cellCenterX(event.from);
        const to = this.layout.cellCenterX(event.to);
        this.jump = { fighter: event.fighter, x: new Tween(from, to, MOVE_TICKS), height: MOVE_HEIGHT, turning: false };
      } else if (event.type === 'turned') {
        const at = this.layout.cellCenterX(event.fighter.cell);
        this.jump = { fighter: event.fighter, x: new Tween(at, at, TURN_TICKS), height: TURN_HEIGHT, turning: true };
      }
    }
  }
}

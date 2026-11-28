import { Tween, easeInQuad, lerp } from 'age';
import type { BattleEvent } from '../battle/events.ts';
import { opposite, type Facing, type Fighter } from '../battle/fighter.ts';
import type { ArenaLayout } from './layout.ts';

const MOVE_TICKS = 18;
const MOVE_HEIGHT = 16;
const TURN_TICKS = 10;
const TURN_HEIGHT = 10;
const STRIKE_TICKS = 16;
// Стрела пролетает клетку за столько тиков: дальний выстрел летит дольше.
const ARROW_TICKS_PER_CELL = 5;
const HEARTS_TICKS = 20;
const DEATH_TICKS = 48;
// Доли анимации гибели: падение, лежит, растворяется.
const FALL_END = 0.35;
const DISSOLVE_START = 0.55;

/** Где рисовать бойца в этом кадре. */
export interface FighterPose {
  readonly x: number;
  readonly lift: number;
  readonly jumping: boolean;
  /** Боец сейчас бьёт: проигрывается его удар по клеткам. */
  readonly striking: boolean;
  readonly facing: Facing;
  /** Гибель: null — боец жив или ещё не дошла очередь его гибели. */
  readonly death: DeathView | null;
}

/** fall — доля поворота на 90° (0 — стоит, 1 — лежит), dissolve — доля растворения. */
export interface DeathView {
  readonly fall: number;
  readonly dissolve: number;
}

/** Какие сердечки показать: [0, full) — полные, [full, draining) — вытекают на drain (0..1), дальше — пустые. */
export interface HeartsView {
  readonly full: number;
  readonly draining: number;
  readonly drain: number;
}

/** Стрела в полёте: где она сейчас и куда летит. */
export interface ArrowView {
  readonly x: number;
  readonly facing: Facing;
}

/** Удар по клеткам, который сейчас проигрывается; progress — 0..1. */
export interface StrikeView {
  readonly cells: readonly number[];
  readonly progress: number;
}

type Animation =
  | {
      readonly kind: 'jump';
      readonly fighter: Fighter;
      readonly fromX: number;
      readonly toX: number;
      readonly height: number;
      /** Разворот в прыжке: до верхней точки боец смотрит в прежнюю сторону. */
      readonly turning: boolean;
      readonly time: Tween;
    }
  | { readonly kind: 'strike'; readonly fighter: Fighter; readonly cells: readonly number[]; readonly time: Tween }
  | {
      readonly kind: 'arrow';
      readonly fighter: Fighter;
      readonly fromX: number;
      readonly toX: number;
      readonly facing: Facing;
      readonly time: Tween;
    }
  | { readonly kind: 'hearts'; readonly fighter: Fighter; readonly from: number; readonly to: number; readonly time: Tween }
  | { readonly kind: 'death'; readonly fighter: Fighter; readonly time: Tween };

/**
 * Проигрывает события боя по очереди. Состояние боя уже конечное, поэтому
 * анимация лишь показывает путь к нему: пока событие не проиграно, его
 * последствия скрыты — урон ещё не снят с сердечек, погибший ещё на линии.
 */
export class EventPlayer {
  private readonly layout: ArenaLayout;
  private readonly queue: BattleEvent[] = [];
  private current: Animation | null = null;
  /** Урон, который уже в состоянии боя, но ещё не показан. */
  private readonly unshownDamage = new Map<Fighter, number>();
  /** Погибшие, которых бой уже убрал, а экран ещё показывает. */
  private readonly unshownDeaths: Fighter[] = [];

  constructor(layout: ArenaLayout) {
    this.layout = layout;
  }

  get isBusy(): boolean {
    return this.current !== null || this.queue.length > 0;
  }

  /** Бойцы, убранные из боя, но ещё видимые до своей анимации гибели. */
  get dyingFighters(): readonly Fighter[] {
    return this.unshownDeaths;
  }

  play(events: readonly BattleEvent[]): void {
    for (const event of events) {
      if (event.type === 'damaged') this.addUnshownDamage(event.fighter, event.amount);
      if (event.type === 'died') this.unshownDeaths.push(event.fighter);
    }
    this.queue.push(...events);
    this.startNext();
  }

  update(): void {
    if (this.current) {
      this.current.time.update();
      if (this.current.time.isDone) this.finish(this.current);
    }
    this.startNext();
  }

  pose(fighter: Fighter): FighterPose {
    const animation = this.current;
    const standing = {
      x: this.layout.cellCenterX(fighter.cell),
      lift: 0,
      jumping: false,
      striking: (animation?.kind === 'strike' || animation?.kind === 'arrow') && animation.fighter === fighter,
      facing: fighter.facing,
      death: null,
    };
    if (animation?.kind === 'death' && animation.fighter === fighter) {
      const t = animation.time.progress;
      // Падение с ускорением, как под тяжестью тела.
      const fall = easeInQuad(Math.min(1, t / FALL_END));
      const dissolve = Math.max(0, (t - DISSOLVE_START) / (1 - DISSOLVE_START));
      return { ...standing, death: { fall, dissolve } };
    }
    if (animation?.kind !== 'jump' || animation.fighter !== fighter) return standing;

    // Равномерный ход по X и высота 4·H·t·(1−t) дают параболу с вершиной посередине прыжка.
    const t = animation.time.progress;
    const facing = animation.turning && t < 0.5 ? opposite(fighter.facing) : fighter.facing;
    return {
      x: lerp(animation.fromX, animation.toX, t),
      lift: 4 * animation.height * t * (1 - t),
      jumping: true,
      striking: false,
      facing,
      death: null,
    };
  }

  hearts(fighter: Fighter): HeartsView {
    const shown = fighter.health.current + (this.unshownDamage.get(fighter) ?? 0);
    const animation = this.current;
    if (animation?.kind === 'hearts' && animation.fighter === fighter) {
      return { full: animation.to, draining: animation.from, drain: animation.time.progress };
    }
    return { full: shown, draining: shown, drain: 0 };
  }

  get arrow(): ArrowView | null {
    if (this.current?.kind !== 'arrow') return null;
    const { fromX, toX, facing, time } = this.current;
    return { x: lerp(fromX, toX, time.progress), facing };
  }

  get strike(): StrikeView | null {
    if (this.current?.kind !== 'strike') return null;
    return { cells: this.current.cells, progress: this.current.time.progress };
  }

  private startNext(): void {
    while (!this.current && this.queue.length > 0) {
      this.current = this.animationFor(this.queue.shift()!);
    }
  }

  // У событий без анимации (блок, конец хода) состояние уже видно на экране — они пропускаются.
  private animationFor(event: BattleEvent): Animation | null {
    switch (event.type) {
      case 'moved':
        return {
          kind: 'jump',
          fighter: event.fighter,
          fromX: this.layout.cellCenterX(event.from),
          toX: this.layout.cellCenterX(event.to),
          height: MOVE_HEIGHT,
          turning: false,
          time: new Tween(0, 1, MOVE_TICKS),
        };
      case 'turned': {
        const x = this.layout.cellCenterX(event.fighter.cell);
        const time = new Tween(0, 1, TURN_TICKS);
        return { kind: 'jump', fighter: event.fighter, fromX: x, toX: x, height: TURN_HEIGHT, turning: true, time };
      }
      case 'attacked':
        if (event.cells.length === 0) return null;
        if (event.weapon === 'arrow') return this.arrowFlight(event.fighter, event.cells[0]!);
        return { kind: 'strike', fighter: event.fighter, cells: event.cells, time: new Tween(0, 1, STRIKE_TICKS) };
      case 'damaged': {
        if (event.amount === 0) return null;
        const from = event.fighter.health.current + (this.unshownDamage.get(event.fighter) ?? 0);
        this.addUnshownDamage(event.fighter, -event.amount);
        return { kind: 'hearts', fighter: event.fighter, from, to: from - event.amount, time: new Tween(0, 1, HEARTS_TICKS) };
      }
      case 'died':
        return { kind: 'death', fighter: event.fighter, time: new Tween(0, 1, DEATH_TICKS) };
      default:
        return null;
    }
  }

  // Стрела вылетает из клетки стрелка и долетает до центра клетки цели.
  private arrowFlight(fighter: Fighter, targetCell: number): Animation {
    const cells = Math.abs(targetCell - fighter.cell);
    return {
      kind: 'arrow',
      fighter,
      fromX: this.layout.cellCenterX(fighter.cell),
      toX: this.layout.cellCenterX(targetCell),
      facing: fighter.facing,
      time: new Tween(0, 1, cells * ARROW_TICKS_PER_CELL),
    };
  }

  private finish(animation: Animation): void {
    this.current = null;
    if (animation.kind === 'death') {
      this.unshownDeaths.splice(this.unshownDeaths.indexOf(animation.fighter), 1);
    }
  }

  private addUnshownDamage(fighter: Fighter, amount: number): void {
    const total = (this.unshownDamage.get(fighter) ?? 0) + amount;
    if (total === 0) this.unshownDamage.delete(fighter);
    else this.unshownDamage.set(fighter, total);
  }
}

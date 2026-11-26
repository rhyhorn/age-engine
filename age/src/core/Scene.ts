import { FrameBuffer } from '../graphics/FrameBuffer.ts';
import type { GameContext } from './Game.ts';
import type { Transition } from './Transition.ts';

export interface SceneContext extends GameContext {
  readonly scenes: SceneManager;
}

export interface Scene {
  enter?(ctx: SceneContext): void;
  exit?(ctx: SceneContext): void;
  update(ctx: SceneContext): void;
  draw(screen: FrameBuffer, ctx: SceneContext): void;
}

interface PendingSwitch {
  readonly scene: Scene;
  readonly transition: Transition | null;
}

interface ActiveTransition {
  readonly effect: Transition;
  readonly from: Scene;
  elapsed: number;
}

export class SceneManager {
  private currentScene: Scene;
  private pending: PendingSwitch | null = null;
  private active: ActiveTransition | null = null;
  private started = false;
  private fromBuffer: FrameBuffer | null = null;
  private toBuffer: FrameBuffer | null = null;

  constructor(initial: Scene) {
    this.currentScene = initial;
  }

  get current(): Scene {
    return this.currentScene;
  }

  get isTransitioning(): boolean {
    return this.active !== null;
  }

  switchTo(scene: Scene, transition?: Transition): void {
    if (this.active) return;
    const animated = transition !== undefined && transition.duration > 0;
    this.pending = { scene, transition: animated ? transition : null };
  }

  update(ctx: GameContext): void {
    const sceneCtx = this.sceneContext(ctx);
    this.ensureStarted(sceneCtx);

    if (this.active) {
      this.active.elapsed++;
      if (this.active.elapsed >= this.active.effect.duration) {
        const { from } = this.active;
        this.active = null;
        from.exit?.(sceneCtx);
      }
      return;
    }

    this.currentScene.update(sceneCtx);
    this.applyPendingSwitch(sceneCtx);
  }

  draw(screen: FrameBuffer, ctx: GameContext): void {
    const sceneCtx = this.sceneContext(ctx);
    this.ensureStarted(sceneCtx);

    if (!this.active) {
      this.currentScene.draw(screen, sceneCtx);
      return;
    }

    const fromBuffer = (this.fromBuffer ??= new FrameBuffer(screen.width, screen.height));
    const toBuffer = (this.toBuffer ??= new FrameBuffer(screen.width, screen.height));
    this.active.from.draw(fromBuffer, sceneCtx);
    this.currentScene.draw(toBuffer, sceneCtx);
    const progress = this.active.elapsed / this.active.effect.duration;
    this.active.effect.compose(screen, fromBuffer, toBuffer, progress);
  }

  private sceneContext(ctx: GameContext): SceneContext {
    return { input: ctx.input, tick: ctx.tick, scenes: this };
  }

  // Первый draw может прийти раньше первого update, поэтому старт ленивый в обоих.
  private ensureStarted(ctx: SceneContext): void {
    if (this.started) return;
    this.started = true;
    this.currentScene.enter?.(ctx);
    this.applyPendingSwitch(ctx);
  }

  // Смена откладывается до конца update, чтобы новая сцена не увидела то же
  // нажатие кнопки, которое вызвало переход.
  private applyPendingSwitch(ctx: SceneContext): void {
    while (this.pending) {
      const { scene: next, transition } = this.pending;
      this.pending = null;
      const previous = this.currentScene;
      this.currentScene = next;

      if (transition) {
        // Во время перехода видны обе сцены, поэтому старая получает exit
        // только в конце, а новая — enter сразу.
        this.active = { effect: transition, from: previous, elapsed: 0 };
        next.enter?.(ctx);
        return;
      }

      previous.exit?.(ctx);
      next.enter?.(ctx);
    }
  }
}

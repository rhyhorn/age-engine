import type { Assets } from '../assets/Assets.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import type { Input } from '../input/InputState.ts';
import type { LoadingStyle } from './LoadingScreen.ts';

export interface GameContext {
  readonly input: Input;
  readonly tick: number;
  readonly assets: Assets;
}

export interface Game {
  readonly title: string;
  /** Цвета экрана загрузки; без них — `DEFAULT_LOADING_STYLE`. */
  readonly loadingStyle?: LoadingStyle;

  init?(ctx: GameContext): void | Promise<void>;

  update(ctx: GameContext): void;

  draw(screen: FrameBuffer, ctx: GameContext): void;
}

/**
 * То, что модуль игры экспортирует по умолчанию. Движок вызывает фабрику на
 * каждый запуск, поэтому всё состояние игры создаётся внутри неё.
 */
export type GameFactory = () => Game;

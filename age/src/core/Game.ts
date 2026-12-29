import type { Assets } from '../assets/Assets.ts';
import type { SoundPlayer } from '../audio/AudioMixer.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import type { Input } from '../input/InputState.ts';
import type { LoadingStyle } from './LoadingScreen.ts';
import type { Save } from './Save.ts';

export interface GameContext {
  readonly input: Input;
  readonly tick: number;
  readonly assets: Assets;
  readonly save: Save;
  readonly audio: SoundPlayer;
}

export interface Game {
  readonly title: string;
  /** Цвета экрана загрузки; без них — `DEFAULT_LOADING_STYLE`. */
  readonly loadingStyle?: LoadingStyle;
  /** Версия данных в `ctx.save`; без неё — 1. Новая версия не читает сохранения прежних. */
  readonly saveVersion?: number;

  init?(ctx: GameContext): void | Promise<void>;

  update(ctx: GameContext): void;

  draw(screen: FrameBuffer, ctx: GameContext): void;
}

/**
 * То, что модуль игры экспортирует по умолчанию. Движок вызывает фабрику на
 * каждый запуск, поэтому всё состояние игры создаётся внутри неё.
 */
export type GameFactory = () => Game;

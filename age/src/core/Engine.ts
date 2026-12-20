import { Assets } from "../assets/Assets.ts";
import { DebugOverlay } from "../debug/DebugOverlay.ts";
import { FrameBuffer } from "../graphics/FrameBuffer.ts";
import { setRasterizer } from "../graphics/Rasterizer.ts";
import { Input } from "../input/InputState.ts";
import type { Platform } from "../platform/Platform.ts";
import type { Game, GameContext } from "./Game.ts";
import { LoadingScreen } from "./LoadingScreen.ts";
import { Save } from "./Save.ts";

export const TICKS_PER_SECOND = 60;
const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Не догонять больше стольких шагов за кадр (например, после паузы вкладки). */
const MAX_TICKS_PER_FRAME = 5;

export interface RunOptions {
  readonly debug?: boolean;
}

/** Запускает игру на заданной платформе. */
export async function runGame(platform: Platform, game: Game, options: RunOptions = {}): Promise<void> {
  setRasterizer(platform.rasterizer ?? null);
  const screen = new FrameBuffer();
  const input = new Input();
  const assets = new Assets(platform);
  const save = new Save(platform, game.saveVersion);
  const ctx: { input: Input; tick: number; assets: Assets; save: Save } = { input, tick: 0, assets, save };
  const view: GameContext = ctx;

  const loading = new LoadingScreen(platform, game.title, game.loadingStyle);
  assets.onProgress = (loaded, total) => loading.update(loaded, total);
  await game.init?.(view);
  // Картинки, которые игра догружает на ходу, экран не перекрывают.
  assets.onProgress = null;

  const debug = new DebugOverlay(platform, assets, options.debug ?? false);
  let last = platform.now();
  let acc = 0;

  platform.run(() => {
    const frameStart = platform.now();
    acc += frameStart - last;
    last = frameStart;

    let steps = 0;
    while (acc >= TICK_MS && steps < MAX_TICKS_PER_FRAME) {
      const state = platform.readInput();
      if (state.toggleDebug) debug.toggle();
      input.update(state);
      game.update(view);
      ctx.tick++;
      acc -= TICK_MS;
      steps++;
    }
    if (steps === MAX_TICKS_PER_FRAME) acc = 0;

    game.draw(screen, view);
    debug.recordFrame(frameStart, steps, platform.now() - frameStart);
    if (debug.enabled) debug.draw(screen);
    platform.present(screen.pixels);
  });
}

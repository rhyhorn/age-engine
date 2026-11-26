import { FrameBuffer } from "../graphics/FrameBuffer.ts";
import { Input } from "../input/InputState.ts";
import type { Platform } from "../platform/Platform.ts";
import type { Game, GameContext } from "./Game.ts";

export const TICKS_PER_SECOND = 60;
const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Не догонять больше стольких шагов за кадр (например, после паузы вкладки). */
const MAX_TICKS_PER_FRAME = 5;

/** Запускает игру на заданной платформе. */
export async function runGame(platform: Platform, game: Game): Promise<void> {
  const screen = new FrameBuffer();
  const input = new Input();
  const ctx: { input: Input; tick: number } = { input, tick: 0 };
  const view: GameContext = ctx;

  await game.init?.(view);

  let last = platform.now();
  let acc = 0;

  platform.run(() => {
    const now = platform.now();
    acc += now - last;
    last = now;

    let steps = 0;
    while (acc >= TICK_MS && steps < MAX_TICKS_PER_FRAME) {
      input.update(platform.readInput());
      game.update(view);
      ctx.tick++;
      acc -= TICK_MS;
      steps++;
    }
    if (steps === MAX_TICKS_PER_FRAME) acc = 0;

    game.draw(screen, view);
    platform.present(screen.pixels);
  });
}

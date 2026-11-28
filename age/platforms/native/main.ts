import { runGame, type GameFactory } from "age";
import { getHost } from "./host.ts";
import { NativePlatform } from "./NativePlatform.ts";

/**
 * Точка входа картриджа для нативного хоста. Сборщик (tools/build-carts.mjs)
 * генерирует для каждой игры модуль, который вызывает её с фабрикой игры.
 */
export function bootCartridge(createGame: GameFactory): void {
  const host = getHost();
  runGame(new NativePlatform(host), createGame(), { debug: host.debug }).catch((e: unknown) => {
    host.fatal(e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e));
  });
}

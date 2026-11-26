import { runGame, type Game } from "age";
import { WebPlatform } from "./WebPlatform.ts";

/**
 * Точка входа веб-платформы.
 * Все игры находятся автоматически: games/<имя>/main.ts.
 * Запуск игры: /?game=<имя>. Без параметра — список игр.
 */
const games = import.meta.glob<{ default: Game }>("../../../games/*/main.ts");

const byName = new Map(
  Object.entries(games).map(([path, load]) => [path.split("/").at(-2)!, load] as const),
);

async function start(): Promise<void> {
  const name = new URLSearchParams(location.search).get("game");
  if (!name) return showLauncher();

  const load = byName.get(name);
  if (!load) return showError(`Игра «${name}» не найдена.`);

  const { default: game } = await load();
  document.title = `${game.title} — AGE`;
  const canvas = document.createElement("canvas");
  document.body.replaceChildren(canvas);
  await runGame(new WebPlatform(canvas), game);
}

function showLauncher(): void {
  const list = document.createElement("ul");
  list.className = "launcher";
  for (const name of [...byName.keys()].sort()) {
    const a = document.createElement("a");
    a.href = `?game=${encodeURIComponent(name)}`;
    a.textContent = name;
    const li = document.createElement("li");
    li.append(a);
    list.append(li);
  }
  const h = document.createElement("h1");
  h.textContent = "AGE — игры";
  document.body.replaceChildren(h, list);
}

function showError(message: string): void {
  const p = document.createElement("p");
  p.className = "error";
  p.textContent = message;
  document.body.replaceChildren(p);
}

start().catch((e: unknown) => showError(String(e)));

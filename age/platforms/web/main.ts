import { runGame, type GameFactory } from "age";
import { WebPlatform } from "./WebPlatform.ts";

/**
 * Точка входа веб-платформы.
 * Все игры находятся автоматически: games/<имя>/main.ts.
 * Запуск игры: /?game=<имя>. Без параметра — список игр.
 */
const games = import.meta.glob<{ default: GameFactory }>("../../../games/*/main.ts");

const byName = new Map(
  Object.entries(games).map(([path, load]) => [path.split("/").at(-2)!, load] as const),
);

// Vite выдаёт для каждого файла ресурса URL (в сборке — с хешем в имени),
// поэтому игра обращается к ресурсам по пути внутри своей папки assets/.
const assetUrls = import.meta.glob<string>("../../../games/*/assets/**/*", {
  query: "?url",
  import: "default",
  eager: true,
});

function assetsOf(game: string): Map<string, string> {
  const prefix = `../../../games/${game}/assets/`;
  return new Map(
    Object.entries(assetUrls)
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, url]) => [path.slice(prefix.length), url]),
  );
}

async function start(): Promise<void> {
  const name = new URLSearchParams(location.search).get("game");
  if (!name) return showLauncher();

  const load = byName.get(name);
  if (!load) return showError(`Игра «${name}» не найдена.`);

  const { default: createGame } = await load();
  const game = createGame();
  document.title = `${game.title} — AGE`;
  const canvas = document.createElement("canvas");
  document.body.replaceChildren(canvas);
  const debug = new URLSearchParams(location.search).get("debug") === "1";
  await runGame(new WebPlatform(canvas, assetsOf(name)), game, { debug });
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

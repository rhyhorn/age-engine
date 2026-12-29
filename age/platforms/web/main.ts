import { runGame, type GameFactory } from "age";
import { WebPlatform } from "./WebPlatform.ts";

/**
 * Точка входа веб-платформы.
 * Все игры находятся автоматически: games/<имя>/main.ts.
 * Запуск игры: /?game=<имя>. Без параметра — список игр.
 * Истории игры: /?game=<имя>&stories — только на dev-сервере, в сборку не попадают.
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

// Кадр игры для списка; у новой игры его может ещё не быть.
const screenshotUrls = import.meta.glob<string>("../../../games/*/screenshot.png", {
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

  if (import.meta.env.DEV && new URLSearchParams(location.search).has("stories")) {
    const { showStories } = await import("./stories.ts");
    return showStories(name, assetsOf(name));
  }

  const { default: createGame } = await load();
  const game = createGame();
  document.title = `${game.title} — AGE`;
  const canvas = document.createElement("canvas");
  document.body.replaceChildren(canvas);
  const debug = new URLSearchParams(location.search).get("debug") === "1";
  await runGame(new WebPlatform(canvas, assetsOf(name), `age:save:${name}`), game, { debug });
}

function showLauncher(): void {
  const list = document.createElement("ul");
  list.className = "launcher";
  for (const name of [...byName.keys()].sort()) {
    const title = document.createElement("span");
    title.textContent = name.charAt(0).toUpperCase() + name.slice(1);
    const link = document.createElement("a");
    link.href = `?game=${encodeURIComponent(name)}`;
    link.append(createScreenshot(name), title);
    const item = document.createElement("li");
    item.append(link);
    list.append(item);
  }
  const heading = document.createElement("h1");
  heading.textContent = "AGE — игры";
  const page = document.createElement("main");
  page.append(heading, list);
  document.body.replaceChildren(page);
}

function createScreenshot(game: string): HTMLElement {
  const url = screenshotUrls[`../../../games/${game}/screenshot.png`];
  const screenshot = document.createElement(url ? "img" : "div");
  screenshot.className = "screenshot";
  if (url && screenshot instanceof HTMLImageElement) {
    screenshot.src = url;
    // Название игры и так написано рядом.
    screenshot.alt = "";
  }
  return screenshot;
}

function showError(message: string): void {
  const p = document.createElement("p");
  p.className = "error";
  p.textContent = message;
  document.body.replaceChildren(p);
}

start().catch((e: unknown) => showError(String(e)));

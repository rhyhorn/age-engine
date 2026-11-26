// Запуск dev-сервера сразу с выбранной игрой: npm run play <имя>
// Без имени открывается список игр.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const name = process.argv[2];
if (name && !existsSync(new URL(`../games/${name}/main.ts`, import.meta.url))) {
  console.error(`Игра "${name}" не найдена: нет файла games/${name}/main.ts`);
  process.exit(1);
}

const server = await createServer({
  configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
  server: { open: name ? `/?game=${encodeURIComponent(name)}` : "/" },
});
await server.listen();
server.printUrls();

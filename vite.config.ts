import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// games/ лежит вне корня сайта, и Vite не замечает в нём новые файлы —
// новая игра или картинка не попадала в import.meta.glob до перезапуска.
const watchGames = (): Plugin => ({
  name: "age-watch-games",
  configureServer(server) {
    server.watcher.add(r("./games"));
  },
});

export default defineConfig({
  root: r("./age/platforms/web"),
  base: "./",
  plugins: [watchGames()],
  resolve: {
    alias: { age: r("./age/src/index.ts") },
  },
  server: {
    fs: { allow: [r(".")] },
  },
  build: {
    outDir: r("./dist/web"),
    emptyOutDir: true,
    // Ресурсы игр всегда отдельными файлами: иначе мелкие картинки всех игр
    // встраиваются в общий чанк лаунчера.
    assetsInlineLimit: 0,
  },
});

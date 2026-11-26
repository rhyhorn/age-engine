import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r("./age/platforms/web"),
  base: "./",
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

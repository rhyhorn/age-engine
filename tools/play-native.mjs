// Запуск игры в нативном хосте на ПК: npm run play:native <имя> [--debug]
// Собирает картридж игры и хост, затем запускает.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const [name, ...flags] = process.argv.slice(2);
if (!name) {
  console.error("Использование: npm run play:native <имя> [--debug]");
  process.exit(1);
}
if (process.platform !== "win32") {
  console.error("Пока хост собирается только под Windows");
  process.exit(1);
}

const node = (script, args) => execFileSync(process.execPath, [r(script), ...args], { stdio: "inherit" });
node("tools/build-carts.mjs", [name]);
if (!existsSync(r("age/platforms/native/vendor"))) node("tools/fetch-native-deps.mjs", []);
node("tools/build-host.mjs", ["windows"]);

const saves = r("dist/saves");
mkdirSync(saves, { recursive: true });
const result = spawnSync(r("dist/host/windows/age.exe"), [r(`dist/carts/${name}`), "--save", `${saves}/${name}.sav`, ...flags], { stdio: "inherit" });
process.exit(result.status ?? 1);

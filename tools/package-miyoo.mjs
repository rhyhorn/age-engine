// Сборка игр под Miyoo Mini (Plus) с OnionOS: npm run build:miyoo [имя...]
// Результат — dist/miyoo/App/AGE_<игра>/: содержимое dist/miyoo скопировать
// в корень SD-карты, игра появится в разделе Apps.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Стандартная иконка из темы OnionOS — если у игры нет своей games/<игра>/icon.png.
// Путь абсолютный, как у установленных приложений Onion на карте.
const ONION_FALLBACK_ICON = "/mnt/SDCARD/Icons/Default/app/gameswitcher.png";

// Только \n: sh на устройстве не понимает \r\n. Вывод хоста — в log.txt
// рядом, другого способа увидеть ошибку на консоли нет.
// Onion держит процессор на губернаторе ondemand: игра работает часть кадра
// и спит до следующего, поэтому частота может не подниматься до максимума.
// performance — полная частота на время игры; после выхода Onion сам
// возвращает ondemand (runtime.sh, launch_game_postprocess).
const CPUFREQ = "/sys/devices/system/cpu/cpu0/cpufreq";
const LAUNCH_SH = [
  "#!/bin/sh",
  'cd "$(dirname "$0")"',
  `echo performance > ${CPUFREQ}/scaling_governor`,
  `echo "процессор: $(cat ${CPUFREQ}/scaling_governor), $(cat ${CPUFREQ}/scaling_cur_freq) кГц" > log.txt`,
  "./age cart --stats >> log.txt 2>&1",
  "",
].join("\n");

const r = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const node = (script, args) => execFileSync(process.execPath, [r(script), ...args], { stdio: "inherit" });

const names = process.argv.slice(2);
node("tools/build-carts.mjs", names);
if (!existsSync(r("age/platforms/native/vendor"))) node("tools/fetch-native-deps.mjs", []);
node("tools/build-host.mjs", ["miyoo"]);

const built = names.length > 0 ? names : readdirSync(r("dist/carts"));
const apps = r("dist/miyoo/App");
rmSync(r("dist/miyoo"), { recursive: true, force: true });

for (const name of built) {
  const dir = `${apps}/AGE_${name}`;
  mkdirSync(dir, { recursive: true });
  cpSync(r("dist/host/miyoo/age"), `${dir}/age`);
  cpSync(r(`dist/carts/${name}`), `${dir}/cart`, { recursive: true });

  // Без поля icon MainUI не показывает приложение в списке Apps. Иконка —
  // PNG 74×74.
  let icon = ONION_FALLBACK_ICON;
  if (existsSync(r(`games/${name}/icon.png`))) {
    cpSync(r(`games/${name}/icon.png`), `${dir}/icon.png`);
    icon = `/mnt/SDCARD/App/AGE_${name}/icon.png`;
  }
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  const config = { label, icon, launch: "launch.sh", description: `AGE: ${name}` };
  writeFileSync(`${dir}/config.json`, `${JSON.stringify(config, null, 2)}\n`);
  writeFileSync(`${dir}/launch.sh`, LAUNCH_SH);
  console.log(`dist/miyoo/App/AGE_${name}/`);
}

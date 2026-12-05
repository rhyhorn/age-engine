# Быстрый старт

## Создать игру

Игра — папка `games/<имя>/` с файлом `main.ts`. Регистрировать её нигде не
нужно: веб-платформа находит все `games/*/main.ts` сама.

```ts
// games/my-game/main.ts
import { drawTextCentered, rgb, type Game } from 'age';

export default function createGame(): Game {
  return {
    title: 'My Game',

    update() {},

    draw(screen) {
      screen.clear(rgb(0, 0, 0));
      drawTextCentered(screen, 116, 'HELLO', rgb(255, 255, 255));
    },
  };
}
```

`main.ts` экспортирует не сам объект игры, а функцию, которая его создаёт
([`GameFactory`](api/game.md#gamefactory)): состояние игры живёт внутри неё.

## Структура папки игры

Обязателен только `main.ts`. Для игры больше одного экрана рекомендуется
такая структура (по ней сделана [`games/hello`](../../games/hello)):

```
games/my-game/
├── main.ts          — точка входа: фабрика Game, создаёт SceneManager
├── resources.ts     — загрузка ресурсов в типизированный объект Resources
├── palette.ts       — цвета игры
├── scenes/          — сцены, по файлу на сцену: TitleScene.ts, PlayScene.ts
└── assets/          — ресурсы, доступны через ctx.assets
    └── sprites/     — PNG: отдельные спрайты и листы кадров
```

Остальной код игры (объекты, логика уровней) — в своих файлах и папках
рядом, как удобно. Всё внутри `assets/` попадает в сборку как отдельные
файлы; код игры вне `assets/` собирается в один JS-«картридж».

Внутри `assets/` со временем появятся и другие папки по типам ресурсов
(`tiles/`, `sounds/`, `maps/`, `fonts/`) — по мере поддержки в движке.

## Запустить

```
npm install            # один раз
npm run play my-game   # dev-сервер и сразу открыть игру
npm run dev            # dev-сервер со списком всех игр
```

Игра открывается по адресу `http://localhost:5173/?game=my-game`. При
сохранении файла страница перезагружается сама, состояние игры сбрасывается.

Если страница показывает `Failed to fetch dynamically imported module` —
в коде игры синтаксическая ошибка. Точное место видно в терминале с
`npm run dev` или через `npm run typecheck`.

## Управление в браузере

| Кнопка консоли | Клавиша       |
|----------------|---------------|
| Up/Down/Left/Right | стрелки или WASD |
| A              | Z или пробел  |
| B              | X             |
| Start          | Enter         |
| Select         | правый Shift  |
| L              | Q             |
| R              | E             |
| X              | C             |
| Y              | V или Y       |

## Ограничения для игр

- Импортировать только `'age'`. Нельзя импортировать код других игр и
  платформ.
- Нет доступа к API браузера (`window`, `document`, `fetch` …) — проверка
  типов выдаст ошибку. Всё нужное даёт движок.

Пример полноценной игры — [`games/hello`](../../games/hello/main.ts).

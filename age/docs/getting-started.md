# Быстрый старт

## Создать игру

Игра — папка `games/<имя>/` с файлом `main.ts`. Регистрировать её нигде не
нужно: веб-платформа находит все `games/*/main.ts` сама.

```ts
// games/my-game/main.ts
import { drawTextCentered, rgb, type Game } from 'age';

const game: Game = {
  title: 'My Game',

  update() {},

  draw(screen) {
    screen.clear(rgb(0, 0, 0));
    drawTextCentered(screen, 116, 'HELLO', rgb(255, 255, 255));
  },
};

export default game;
```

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
| Up/Down/Left/Right | стрелки   |
| A              | Z             |
| B              | X             |
| Start          | Enter         |
| Select         | правый Shift  |

## Ограничения для игр

- Импортировать только `'age'`. Нельзя импортировать код других игр и
  платформ.
- Нет доступа к API браузера (`window`, `document`, `fetch` …) — проверка
  типов выдаст ошибку. Всё нужное даёт движок.

Пример полноценной игры — [`games/hello`](../../games/hello/main.ts).

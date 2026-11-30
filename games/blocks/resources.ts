import { Sprite, richText, type Assets, type RichText } from 'age';

// type, а не interface: richText ждёт запись с произвольными ключами.
/** Иконки кнопок консоли; лист buttons.png — 7 пикселей в высоту, слева направо в этом порядке. */
export type ButtonIcons = {
  readonly up: Sprite;
  readonly down: Sprite;
  readonly left: Sprite;
  readonly right: Sprite;
  readonly a: Sprite;
  readonly b: Sprite;
  readonly start: Sprite;
  readonly select: Sprite;
  readonly lb: Sprite;
  readonly rb: Sprite;
  /** Курков в консоли пока нет (только L и R) — иконки на будущее. */
  readonly lt: Sprite;
  readonly rt: Sprite;
};

/** Подсказки с иконками кнопок — разобраны один раз при загрузке. */
export interface Hints {
  readonly controls: RichText;
  readonly pressStart: RichText;
}

/** Всё, что игра берёт из assets/, — загружено и нарезано один раз при старте. */
export interface Resources {
  readonly hints: Hints;
}

const ICON_HEIGHT = 7;
const PAD_WIDTH = 7;
const PAD_COUNT = 6;
const WIDE_WIDTH = 13;

export async function loadResources(assets: Assets): Promise<Resources> {
  const sheet = new Sprite(await assets.loadImage('sprites/buttons.png'));
  const pad = (index: number): Sprite => sheet.crop(index * PAD_WIDTH, 0, PAD_WIDTH, ICON_HEIGHT);
  const wide = (index: number): Sprite =>
    sheet.crop(PAD_COUNT * PAD_WIDTH + index * WIDE_WIDTH, 0, WIDE_WIDTH, ICON_HEIGHT);
  const buttons: ButtonIcons = {
    up: pad(0),
    down: pad(1),
    left: pad(2),
    right: pad(3),
    a: pad(4),
    b: pad(5),
    start: wide(0),
    select: wide(1),
    lb: wide(2),
    rb: wide(3),
    lt: wide(4),
    rt: wide(5),
  };

  const rich = richText({ icons: buttons });
  return {
    hints: {
      // Подписи дополнены пробелами до 6 символов, чтобы иконки встали в один столбец.
      controls: rich('MOVE  {@left}{@right}\nSOFT  {@down}\nDROP  {@up}\nTURN  {@a}{@b}\nPAUSE {@start}'),
      pressStart: rich('PRESS {@start}'),
    },
  };
}

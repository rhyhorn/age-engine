import { Sprite, buttonIcons, richText, type Assets, type RichText } from 'age';
import { BG, DIM } from './palette.ts';

/** Подсказки с иконками кнопок — разобраны один раз при загрузке. */
export interface Hints {
  readonly menu: RichText;
  readonly play: RichText;
}

/** Всё, что игра берёт из assets/, — загружено один раз при старте. */
export interface Resources {
  readonly hero: Sprite;
  readonly hints: Hints;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const hero = await assets.loadImage('sprites/hero.png');
  const rich = richText({ icons: buttonIcons({ fill: DIM, letter: BG }) });
  return {
    hero: new Sprite(hero),
    hints: {
      menu: rich('{@vertical} SELECT   {@a} OK'),
      play: rich('{@dpad} MOVE   {@b} BACK'),
    },
  };
}

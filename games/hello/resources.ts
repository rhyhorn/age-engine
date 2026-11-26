import { Sprite, type Assets } from 'age';

/** Всё, что игра берёт из assets/, — загружено один раз при старте. */
export interface Resources {
  readonly hero: Sprite;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const hero = await assets.loadImage('sprites/hero.png');
  return { hero: new Sprite(hero) };
}

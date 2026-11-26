import { SceneManager, type Game } from 'age';
import { IMAGES } from './assetPaths.ts';
import { TitleScene } from './scenes/TitleScene.ts';

const scenes = new SceneManager(new TitleScene());

const game: Game = {
  title: 'Crates',
  init: ({ assets }) => assets.loadImages(IMAGES),
  update: (ctx) => scenes.update(ctx),
  draw: (screen, ctx) => scenes.draw(screen, ctx),
};

export default game;

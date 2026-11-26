import { SceneManager, type Game } from 'age';
import { IMAGES } from './assetPaths.ts';
import { LevelScene } from './scenes/LevelScene.ts';

const scenes = new SceneManager(new LevelScene(0));

const game: Game = {
  title: 'Crates',
  init: ({ assets }) => assets.loadImages(IMAGES),
  update: (ctx) => scenes.update(ctx),
  draw: (screen, ctx) => scenes.draw(screen, ctx),
};

export default game;

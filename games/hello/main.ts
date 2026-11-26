import { SceneManager, type Game } from 'age';
import { TitleScene } from './TitleScene.ts';

const scenes = new SceneManager(new TitleScene());

const game: Game = {
  title: 'Hello',
  update: (ctx) => scenes.update(ctx),
  draw: (screen, ctx) => scenes.draw(screen, ctx),
};

export default game;

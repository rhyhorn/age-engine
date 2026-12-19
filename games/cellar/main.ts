import { SceneManager, type Game } from 'age';
import { TitleScene } from './scenes/TitleScene.ts';

export default function createGame(): Game {
  const scenes = new SceneManager(new TitleScene());

  return {
    title: 'Cellar',
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

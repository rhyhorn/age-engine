import { SceneManager, type Game } from 'age';
import { createHints } from './ui/hints.ts';
import { TitleScene } from './scenes/TitleScene.ts';

export default function createGame(): Game {
  const scenes = new SceneManager(new TitleScene(createHints()));

  return {
    title: 'Cellar',
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

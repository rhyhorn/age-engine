import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { ArenaScene } from './scenes/arena/ArenaScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Duel',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new ArenaScene(resources));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

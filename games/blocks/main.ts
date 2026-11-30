import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { PlayScene } from './scenes/PlayScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Blocks',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new PlayScene(resources));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

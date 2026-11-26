import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { TitleScene } from './scenes/TitleScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Crates',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new TitleScene(resources));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

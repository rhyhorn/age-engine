import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { DefenseScene } from './scenes/defense/DefenseScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Bastion',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new DefenseScene(resources));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

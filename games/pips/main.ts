import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { BattleScene } from './scenes/battle/BattleScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Pips',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new BattleScene(resources));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { BattleScene } from './scenes/BattleScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Swarm',
    async init({ assets }) {
      const resources = await loadResources(assets);
      // Случайно только зерно: бой воспроизводим по нему.
      const seed = Math.floor(Math.random() * 2 ** 32);
      scenes = new SceneManager(new BattleScene(resources, seed));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

import { SceneManager, randomSeed, type Game } from 'age';
import { loadResources } from './resources.ts';
import { battleScene } from './scenes/flow.ts';
import { newRun } from './rules/run.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Swarm',
    async init({ assets }) {
      const resources = await loadResources(assets);
      // Случайно только зерно: бой воспроизводим по нему.
      scenes = new SceneManager(battleScene(resources, newRun(), randomSeed()));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

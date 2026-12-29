import { Random, randomSeed, SceneManager, type Game } from 'age';
import { Run } from './machine/Run.ts';
import { parseSavedGame } from './machine/savedGame.ts';
import { loadResources } from './resources.ts';
import { sceneFor } from './scenes/sceneFor.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Satchel',
    saveVersion: 1,
    async init({ assets, save }) {
      const resources = await loadResources(assets);
      const run = new Run(new Random(randomSeed()), parseSavedGame(save.read()));
      // Реку рисуем при загрузке: иначе игра замрёт при первом возврате на карту.
      resources.river.store.of(run.map);
      scenes = new SceneManager(sceneFor(resources, run));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

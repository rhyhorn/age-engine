import { Random, randomSeed, SceneManager, type Game } from 'age';
import { Run } from './rules/Run.ts';
import { parseSavedGame } from './rules/savedGame.ts';
import { loadResources } from './resources.ts';
import { MachineScene } from './scenes/machine/MachineScene.ts';
import { MapScene } from './scenes/map/MapScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Reels',
    // 6 — артефакты за точки карты; более старые сохранения начинают игру заново.
    saveVersion: 6,
    async init({ assets, save }) {
      const resources = await loadResources(assets);
      const run = new Run(new Random(randomSeed()), parseSavedGame(save.read()));
      // Реку рисуем при загрузке: иначе игра замрёт при первом возврате на карту.
      resources.river.store.of(run.map);
      scenes = new SceneManager(run.stage ? new MachineScene(resources, run) : new MapScene(resources, run));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

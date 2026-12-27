import { Random, randomSeed, SceneManager, type Game } from 'age';
import { Run } from './machine/Run.ts';
import { parseSavedGame } from './machine/savedGame.ts';
import { loadResources } from './resources.ts';
import { MachineScene } from './scenes/MachineScene.ts';
import { MapScene } from './scenes/MapScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Reels',
    // 6 — артефакты за точки карты; более старые сохранения начинают игру заново.
    saveVersion: 6,
    async init({ assets, save }) {
      const resources = await loadResources(assets);
      const run = new Run(new Random(randomSeed()), parseSavedGame(save.read()));
      scenes = new SceneManager(run.stage ? new MachineScene(resources, run) : new MapScene(resources, run));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

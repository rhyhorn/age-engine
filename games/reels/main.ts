import { SceneManager, type Game } from 'age';
import { parseSavedGame } from './machine/savedGame.ts';
import { loadResources } from './resources.ts';
import { MachineScene } from './scenes/MachineScene.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Reels',
    async init({ assets, save }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(new MachineScene(resources, parseSavedGame(save.read())));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

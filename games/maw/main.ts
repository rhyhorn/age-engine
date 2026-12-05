import { SceneManager, type Game } from 'age';
import { loadResources } from './resources.ts';
import { createRoomScene } from './run/rooms.ts';
import { Run } from './run/run.ts';

export default function createGame(): Game {
  let scenes: SceneManager;

  return {
    title: 'Maw',
    async init({ assets }) {
      const resources = await loadResources(assets);
      scenes = new SceneManager(createRoomScene(resources, new Run()));
    },
    update: (ctx) => scenes.update(ctx),
    draw: (screen, ctx) => scenes.draw(screen, ctx),
  };
}

import type { Assets } from '../assets/Assets.ts';
import type { Game } from '../core/Game.ts';
import { SceneManager, type Scene } from '../core/Scene.ts';

/** Что показывает история: сцена игры целиком или только рисование. */
export type Story = Pick<Scene, 'draw'> & Partial<Scene>;

/** Набор историй одного предмета: символа, экрана, эффекта. */
export interface StorySet {
  readonly title: string;
  readonly names: readonly string[];
  /** Игра, которая показывает одну историю, — её запускает `runGame`. */
  createGame(name: string): Game;
}

/** `load` готовит ресурсы игры, `items` — истории по именам, в порядке показа. */
export function stories<Resources>(
  title: string,
  load: (assets: Assets) => Promise<Resources>,
  items: Readonly<Record<string, (resources: Resources) => Story>>,
): StorySet {
  return {
    title,
    names: Object.keys(items),
    createGame(name) {
      const create = items[name];
      if (!create) throw new Error(`${title}: нет истории «${name}»`);
      let scenes: SceneManager;
      return {
        title: `${title}: ${name}`,
        async init({ assets }) {
          scenes = new SceneManager(asScene(create(await load(assets))));
        },
        update: (ctx) => scenes.update(ctx),
        draw: (screen, ctx) => scenes.draw(screen, ctx),
      };
    },
  };
}

function asScene(story: Story): Scene {
  return {
    enter: (ctx) => story.enter?.(ctx),
    exit: (ctx) => story.exit?.(ctx),
    update: (ctx) => story.update?.(ctx),
    draw: (screen, ctx) => story.draw(screen, ctx),
  };
}

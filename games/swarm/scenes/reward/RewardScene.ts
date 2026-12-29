import { Button, Random, wrap, type FrameBuffer, type Scene, type SceneContext } from 'age';
import type { Card } from '../../entities/card.ts';
import { rewardPool } from '../../rules/pools.ts';
import type { Resources } from '../../resources.ts';
import { goToBattle } from '../flow.ts';
import { withCard, type Run } from '../../rules/run.ts';
import { drawReward } from './rewardView.ts';

/** Сколько карт предлагается на выбор. */
const REWARD_CHOICES = 3;

/** Награда за победу: одна из нескольких случайных карт идёт в колоду забега, затем новый бой. */
export class RewardScene implements Scene {
  private readonly resources: Resources;
  private readonly run: Run;
  private readonly seed: number;
  /** Разные виды карт: из пула по одной каждого вида. */
  private readonly choices: readonly Card[];
  private selected = 0;

  constructor(resources: Resources, run: Run, seed: number) {
    this.resources = resources;
    this.run = run;
    this.seed = seed;
    this.choices = new Random(seed).shuffle(rewardPool()).slice(0, REWARD_CHOICES);
  }

  update({ input, scenes, tick }: SceneContext): void {
    const count = this.choices.length;
    if (input.isRepeated(Button.Left)) this.selected = wrap(this.selected - 1, count);
    if (input.isRepeated(Button.Right)) this.selected = wrap(this.selected + 1, count);
    if (!input.isPressed(Button.A)) return;
    goToBattle(scenes, this.resources, withCard(this.run, this.choices[this.selected]!), this.seed + tick);
  }

  draw(screen: FrameBuffer): void {
    drawReward(screen, this.resources, { choices: this.choices, selected: this.selected, deckSize: this.run.deck.length });
  }
}

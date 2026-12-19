import {
  Button,
  Random,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  SpriteFlights,
  TICKS_PER_SECOND,
  drawPanel,
  drawTextCentered,
  slideRight,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { chooseBotAction, type BotStyle } from '../ai/bot.ts';
import { DIALOG, DIM, GOLD, TEXT } from '../palette.ts';
import { cardSprite, type Resources } from '../resources.ts';
import { Table } from '../table/table.ts';
import { ActionBar } from '../view/actionBar.ts';
import { launchCard, type CardFlights } from '../view/flights.ts';
import { StackCounters } from '../view/stacks.ts';
import { HUMAN_SEAT } from '../view/layout.ts';
import { TableView, boardCardKey, boardCardPosition, holeCardKey, holeCardPosition } from '../view/tableView.ts';
import { TitleScene } from './TitleScene.ts';

const STARTING_STACK = 1000;
// Места по часовой: игрок, слева, сверху, справа.
const NAMES = ['YOU', 'ANNA', 'BORIS', 'CLEO'];
const BOT_STYLES: Readonly<Record<number, BotStyle>> = {
  1: { looseness: 0.3, aggression: 0.2, bluff: 0.05 }, // осторожная
  2: { looseness: 0.7, aggression: 0.6, bluff: 0.2 }, // азартный
  3: { looseness: 0.5, aggression: 0.4, bluff: 0.1 },
};

const BOT_THINK_TICKS = 36;
const ROUND_PAUSE_TICKS = 30;
const HAND_RESULT_TICKS = 3 * TICKS_PER_SECOND;
const DEAL_STAGGER_TICKS = 4;

type Outcome = 'won' | 'lost';

export class TableScene implements Scene {
  private readonly resources: Resources;
  private readonly random: Random;
  private readonly table: Table;
  private readonly view: TableView;
  private readonly stacks: StackCounters;
  private readonly flights: CardFlights = new SpriteFlights();
  private readonly actionBar = new ActionBar();
  /** Пауза перед следующим шагом стола. */
  private wait = 0;
  private botTicks = 0;
  /** Решение игрока ещё не начато: кнопки сбросятся к значениям по умолчанию. */
  private isNewDecision = true;
  private outcome: Outcome | null = null;

  constructor(resources: Resources, seed: number) {
    this.resources = resources;
    this.random = new Random(seed);
    this.table = new Table(NAMES, HUMAN_SEAT, STARTING_STACK, this.random);
    this.view = new TableView(resources);
    this.stacks = new StackCounters(this.table);
  }

  enter(): void {
    this.startHand();
  }

  update({ input, scenes }: SceneContext): void {
    // Стеки догоняют модель в начале каждого тика: что бы ни изменилось на прошлом.
    this.stacks.sync(this.table);
    this.stacks.update();
    this.flights.update();
    if (this.flights.isFlying) return;

    if (this.outcome) {
      if (input.isPressed(Button.A) || input.isPressed(Button.Start)) {
        scenes.switchTo(new TitleScene(this.resources), slideRight());
      }
      return;
    }

    if (this.wait > 0) {
      // Итог раздачи можно пролистать.
      const canSkip = this.table.phase === 'handOver' && input.isPressed(Button.A);
      this.wait = canSkip ? 0 : this.wait - 1;
      return;
    }

    switch (this.table.phase) {
      case 'betting':
        this.updateBetting(input);
        break;
      case 'street':
        this.dealStreet();
        break;
      case 'showdown':
        this.table.showdown();
        this.wait = HAND_RESULT_TICKS;
        break;
      case 'handOver':
        this.nextHand();
        break;
    }
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    this.view.draw(screen, this.table, this.flights, this.stacks, tick);
    if (this.isHumanDeciding) this.actionBar.draw(screen, this.table, this.resources.hints.actions);
    if (this.outcome) this.drawOutcome(screen);
  }

  private get isHumanDeciding(): boolean {
    return (
      !this.outcome &&
      this.wait === 0 &&
      !this.flights.isFlying &&
      this.table.phase === 'betting' &&
      this.table.current === HUMAN_SEAT
    );
  }

  private updateBetting(input: SceneContext['input']): void {
    if (this.table.current === HUMAN_SEAT) {
      if (this.isNewDecision) {
        this.actionBar.reset(this.table);
        this.isNewDecision = false;
      }
      const action = this.actionBar.update(input, this.table);
      if (action) this.afterAction(() => this.table.act(action));
      return;
    }
    // Бот «думает», чтобы было видно, чей ход.
    this.botTicks++;
    if (this.botTicks < BOT_THINK_TICKS) return;
    this.botTicks = 0;
    const style = BOT_STYLES[this.table.current]!;
    this.afterAction(() => this.table.act(chooseBotAction(this.table, style, this.random)));
  }

  private afterAction(act: () => void): void {
    act();
    this.isNewDecision = true;
    if (this.table.phase === 'handOver') this.wait = HAND_RESULT_TICKS;
    else if (this.table.phase !== 'betting') this.wait = ROUND_PAUSE_TICKS;
  }

  private dealStreet(): void {
    const first = this.table.board.length;
    const dealt = this.table.dealNext();
    dealt.forEach((card, i) => {
      const index = first + i;
      const to = boardCardPosition(index, this.resources.large);
      launchCard(this.flights, boardCardKey(index), cardSprite(this.resources.large, card), to, i * DEAL_STAGGER_TICKS);
    });
    this.isNewDecision = true;
    // Все в олл-ине: улицы открываются сами, с паузой.
    if (this.table.phase !== 'betting') this.wait = ROUND_PAUSE_TICKS;
  }

  private startHand(): void {
    this.table.startHand();
    this.isNewDecision = true;
    const order = this.table.dealOrder();
    let delay = 0;
    for (let round = 0; round < 2; round++) {
      for (const seat of order) {
        const sprites = seat === HUMAN_SEAT ? this.resources.large : this.resources.small;
        const to = holeCardPosition(seat, round, this.resources);
        launchCard(this.flights, holeCardKey(seat, round), sprites.back, to, delay);
        delay += DEAL_STAGGER_TICKS;
      }
    }
  }

  private nextHand(): void {
    const human = this.table.players[HUMAN_SEAT]!;
    if (human.out) {
      this.outcome = 'lost';
      return;
    }
    if (this.table.activeSeats.length === 1) {
      this.outcome = 'won';
      return;
    }
    this.startHand();
  }

  private drawOutcome(screen: FrameBuffer): void {
    const width = 200;
    const height = 60;
    const x = (SCREEN_WIDTH - width) / 2;
    const y = (SCREEN_HEIGHT - height) / 2 - 10;
    drawPanel(screen, x, y, width, height, DIALOG);
    drawTextCentered(screen, y + 12, this.outcome === 'won' ? 'YOU WON THE TABLE!' : 'YOU ARE OUT', GOLD);
    drawTextCentered(screen, y + 26, `HANDS PLAYED: ${this.table.handNumber}`, TEXT);
    drawTextCentered(screen, y + 40, this.resources.hints.backToTitle, DIM);
  }
}

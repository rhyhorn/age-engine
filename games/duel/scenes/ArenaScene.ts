import { Button, drawText, drawTextCentered, type FrameBuffer, type Input, type Scene, type SceneContext } from 'age';
import { Battle } from '../battle/Battle.ts';
import { STARTING_DECK } from '../cards/catalog.ts';
import { Deck } from '../cards/deck.ts';
import type { BattleEvent } from '../battle/events.ts';
import { CARD_NAME, HINT, TURN_COUNTER } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { EventPlayer } from '../view/EventPlayer.ts';
import { drawFighter } from '../view/fighter.ts';
import { drawHand } from '../view/hand.ts';
import { drawHearts } from '../view/hearts.ts';
import { ArenaLayout, FEET_Y, FLOOR_Y, HEARTS_TOP } from '../view/layout.ts';
import { drawAttackStack } from '../view/stack.ts';

const WALK_HINT = 'L/R MOVE  UP TURN  DOWN CARDS  Z CLEAR  X SKIP';
const CARDS_HINT = 'L/R CHOOSE  Z STACK  UP/X BACK';

const TURN_COUNTER_X = 6;
const TURN_COUNTER_Y = 20;

/** walk — ходьба по линии, cards — выбор карты в руке. */
type Mode = 'walk' | 'cards';

/** Связывает ввод с боем и бой с отрисовкой. Правила боя — в Battle, карты — в cards/. */
export class ArenaScene implements Scene {
  private readonly resources: Resources;
  // Бой детерминирован по зерну; случайно только само зерно, чтобы каждый бой был другим.
  private readonly battle = new Battle(Math.floor(Math.random() * 2 ** 32));
  private readonly deck = new Deck(STARTING_DECK);
  private readonly layout: ArenaLayout;
  private readonly player: EventPlayer;
  private mode: Mode = 'walk';
  private selectedCard = 0;

  constructor(resources: Resources) {
    this.resources = resources;
    this.layout = new ArenaLayout(this.battle.lane.cellCount, resources.tile.width);
    this.player = new EventPlayer(this.layout);
  }

  update({ input }: SceneContext): void {
    if (this.player.isBusy) {
      this.player.update();
      return;
    }

    if (this.mode === 'cards') this.updateCardSelect(input);
    else this.updateWalk(input);
  }

  private updateCardSelect(input: Input): void {
    const { hand } = this.deck;
    if (input.isPressed(Button.B) || input.isPressed(Button.Up)) {
      this.mode = 'walk';
      return;
    }
    if (input.isPressed(Button.A)) {
      if (this.deck.moveToStack(this.selectedCard)) this.player.play(this.battle.endTurn());
      this.selectedCard = Math.max(0, Math.min(this.selectedCard, hand.length - 1));
      if (hand.length === 0) this.mode = 'walk';
      return;
    }
    if (input.isRepeated(Button.Right)) this.selectedCard = Math.min(this.selectedCard + 1, hand.length - 1);
    else if (input.isRepeated(Button.Left)) this.selectedCard = Math.max(this.selectedCard - 1, 0);
  }

  private updateWalk(input: Input): void {
    const { hero } = this.battle;

    if (input.isPressed(Button.A)) {
      if (this.deck.returnStackToHand()) this.player.play(this.battle.endTurn());
      return;
    }

    if (input.isPressed(Button.B)) {
      this.player.play(this.battle.endTurn());
      return;
    }

    if (input.isPressed(Button.Down) && this.deck.hand.length > 0) {
      this.mode = 'cards';
      return;
    }

    if (input.isPressed(Button.Up)) {
      this.playTurn(this.battle.turn(hero));
      return;
    }

    // Стрелки задают сторону экрана, а не «вперёд/назад»: шаг к стороне взгляда — вперёд.
    // Каждый шаг — отдельное нажатие: удержание и нажатия во время шага не копятся,
    // чтобы случайное нажатие не стоило лишнего хода.
    let screenDirection = 0;
    if (input.isPressed(Button.Right)) screenDirection = 1;
    else if (input.isPressed(Button.Left)) screenDirection = -1;
    if (screenDirection === 0) return;

    this.playTurn(this.battle.moveBy(hero, screenDirection === hero.facing ? 1 : -1));
  }

  // Действие без событий ничего не изменило (шаг в стену или в занятую клетку) — ход не тратится.
  private playTurn(events: BattleEvent[]): void {
    if (events.length === 0) return;
    this.player.play([...events, ...this.battle.endTurn()]);
  }

  draw(screen: FrameBuffer): void {
    const { resources, battle, deck } = this;
    screen.blit(resources.background, 0, 0);
    this.drawCells(screen);

    // Герой рисуется последним, чтобы в прыжке быть поверх врагов.
    for (const enemy of battle.enemies) {
      const pose = this.player.pose(enemy);
      drawFighter(screen, resources, enemy, pose);
      drawHearts(screen, resources, enemy.health, Math.round(pose.x), HEARTS_TOP);
    }
    const heroPose = this.player.pose(battle.hero);
    const heroX = Math.round(heroPose.x);
    drawFighter(screen, resources, battle.hero, heroPose);
    drawAttackStack(screen, resources, deck.stack, heroX, FEET_Y - Math.round(heroPose.lift));
    drawHearts(screen, resources, battle.hero.health, heroX, HEARTS_TOP);

    const selecting = this.mode === 'cards';
    drawHand(screen, resources, deck.hand, selecting ? this.selectedCard : null);
    drawTextCentered(screen, 6, selecting ? CARDS_HINT : WALK_HINT, HINT);
    drawText(screen, TURN_COUNTER_X, TURN_COUNTER_Y, `TURN ${battle.turnCount}`, TURN_COUNTER);
    if (selecting) drawTextCentered(screen, 20, deck.hand[this.selectedCard]!.def.name, CARD_NAME);
  }

  private drawCells(screen: FrameBuffer): void {
    for (let i = 0; i < this.battle.lane.cellCount; i++) {
      screen.drawSprite(this.resources.tile, this.layout.cellLeft(i), FLOOR_Y);
    }
  }
}

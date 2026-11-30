import { Button, SCREEN_WIDTH, clamp, drawText, measureText, slideLeft, type FrameBuffer, type Input, type Scene, type SceneContext } from 'age';
import { chooseEnemyAction, type EnemyState } from '../ai/enemy.ts';
import { Battle } from '../battle/Battle.ts';
import type { Fighter } from '../battle/fighter.ts';
import { ENEMY_DECK, STARTING_DECK } from '../cards/catalog.ts';
import { Deck, ENEMY_STACK_SIZE } from '../cards/deck.ts';
import { playCard } from '../cards/effects.ts';
import type { CardInstance } from '../cards/types.ts';
import type { BattleEvent } from '../battle/events.ts';
import { HUD_TEXT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { EventPlayer } from '../view/EventPlayer.ts';
import { drawFighter } from '../view/fighter.ts';
import { drawHand } from '../view/hand.ts';
import { drawHearts } from '../view/hearts.ts';
import { ITEM_SLOT_COUNT, drawItemPanel } from '../view/items.ts';
import { ArenaLayout, FEET_Y, FLOOR_Y, HEARTS_TOP } from '../view/layout.ts';
import { drawAttackStack } from '../view/stack.ts';
import { drawArrow } from '../view/arrow.ts';
import { drawStrike } from '../view/strike.ts';
import { drawWaveBanner, drawWaveTrack } from '../view/waves.ts';

// Пауза после конца комнаты (перебита последняя волна или погиб герой) перед следующей, тиков.
const BATTLE_END_PAUSE = 30;

// Счётчики комнаты и ходов — в правом верхнем углу, по правому краю.
const STATS_RIGHT = SCREEN_WIDTH - 6;
const STATS_TOP = 4;
const STATS_LINE = 10;

/** С чем герой входит в комнату. */
interface RoomEntry {
  /** Номер комнаты с 1. */
  readonly room: number;
  /** Сердечки, оставшиеся с прошлой комнаты; нет — полное здоровье. */
  readonly heroHealth?: number;
}

const FIRST_ROOM: RoomEntry = { room: 1 };

/** walk — ходьба по линии, cards — выбор карты в руке, items — фокус на панели предметов. */
type Mode = 'walk' | 'cards' | 'items';

/** Идущая атака: чей стек разыгрывается и сколько его карт уже разыграно. */
interface Attack {
  readonly fighter: Fighter;
  readonly deck: Deck;
  played: number;
}

/** Связывает ввод с боем и бой с отрисовкой. Правила боя — в Battle, карты — в cards/, решения врагов — в ai/. */
export class ArenaScene implements Scene {
  private readonly resources: Resources;
  // Бой детерминирован по зерну; случайно только само зерно, чтобы каждый бой был другим.
  private readonly battle: Battle;
  private readonly room: number;
  private readonly deck = new Deck(STARTING_DECK);
  private readonly enemyStates = new Map<Fighter, EnemyState>();
  private readonly layout: ArenaLayout;
  private readonly player: EventPlayer;
  private mode: Mode = 'walk';
  private selectedCard = 0;
  private selectedItem = 0;
  /** Враги, которые ещё не сходили после хода героя. Пока очередь не пуста, ввод героя не принимается. */
  private readonly enemiesToAct: Fighter[] = [];
  private attack: Attack | null = null;
  private battleEndTicks = 0;
  /** Тики сцены — для мерцания подсветки стека. */
  private ticks = 0;

  constructor(resources: Resources, entry: RoomEntry = FIRST_ROOM) {
    this.resources = resources;
    this.room = entry.room;
    this.battle = new Battle(Math.floor(Math.random() * 2 ** 32), entry.heroHealth);
    this.layout = new ArenaLayout(this.battle.lane.cellCount, resources.tile.width);
    this.player = new EventPlayer(this.layout);
  }

  update({ input, scenes }: SceneContext): void {
    this.ticks++;
    if (this.player.isBusy) {
      this.player.update();
      return;
    }
    if (this.attack) {
      this.continueAttack(this.attack);
      return;
    }
    // Конец комнаты: анимации доиграны. Погиб герой — всё сначала, с первой комнаты.
    // Перебиты все волны — следующая комната, сердечки героя переходят в неё.
    const { hero } = this.battle;
    if (hero.health.isDead || this.battle.isRoomCleared) {
      this.battleEndTicks++;
      if (this.battleEndTicks === BATTLE_END_PAUSE) {
        const next = hero.health.isDead ? FIRST_ROOM : { room: this.room + 1, heroHealth: hero.health.current };
        scenes.switchTo(new ArenaScene(this.resources, next), slideLeft());
      }
      return;
    }
    // Врагов осталось не больше одного — выходит следующая волна; новые враги ходят со следующего хода.
    const waveEvents = this.battle.nextWaveIfDue();
    if (waveEvents.length > 0) {
      this.player.play(waveEvents);
      return;
    }
    // Враги ходят по одному: следующий — когда доиграна анимация предыдущего.
    const enemy = this.enemiesToAct.shift();
    if (enemy) {
      this.enemyTurn(enemy);
      return;
    }

    // L переводит фокус на панель предметов и из ходьбы, и из выбора карты.
    if (this.mode !== 'items' && input.isPressed(Button.L)) {
      this.mode = 'items';
      return;
    }
    if (this.mode === 'items') this.updateItemSelect(input);
    else if (this.mode === 'cards') this.updateCardSelect(input);
    else this.updateWalk(input);
  }

  // Предметов пока нет: в фокусе панели можно только листать ячейки и вернуться на поле.
  private updateItemSelect(input: Input): void {
    if (input.isPressed(Button.R)) {
      this.mode = 'walk';
      return;
    }
    if (input.isRepeated(Button.Down)) this.selectedItem = clamp(this.selectedItem + 1, 0, ITEM_SLOT_COUNT - 1);
    else if (input.isRepeated(Button.Up)) this.selectedItem = clamp(this.selectedItem - 1, 0, ITEM_SLOT_COUNT - 1);
  }

  private updateCardSelect(input: Input): void {
    const { hand } = this.deck;
    if (input.isPressed(Button.B) || input.isPressed(Button.Up)) {
      this.mode = 'walk';
      return;
    }
    if (input.isPressed(Button.A)) {
      if (this.deck.moveToStack(this.selectedCard)) this.player.play(this.endHeroTurn());
      if (hand.length === 0) {
        // clamp(…, 0, -1) дал бы -1, и следующий вход в выбор упал бы на hand[-1].
        this.selectedCard = 0;
        this.mode = 'walk';
      } else {
        this.selectedCard = clamp(this.selectedCard, 0, hand.length - 1);
      }
      return;
    }
    if (input.isRepeated(Button.Right)) this.selectedCard = clamp(this.selectedCard + 1, 0, hand.length - 1);
    else if (input.isRepeated(Button.Left)) this.selectedCard = clamp(this.selectedCard - 1, 0, hand.length - 1);
  }

  private updateWalk(input: Input): void {
    const { hero } = this.battle;

    if (input.isPressed(Button.A)) {
      this.startAttack(hero, this.deck);
      return;
    }

    if (input.isPressed(Button.B)) {
      this.player.play(this.endHeroTurn());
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

  private enemyTurn(enemy: Fighter): void {
    // Враг мог погибнуть, пока ждал своей очереди.
    if (enemy.health.isDead) return;
    const state = this.enemyState(enemy);
    const action = chooseEnemyAction(this.battle, enemy, state);
    switch (action.kind) {
      case 'attack':
        state.aiming = false;
        this.startAttack(enemy, state.deck);
        return;
      case 'aim':
        state.aiming = true;
        return;
      case 'prepare':
        state.deck.moveToStack(action.handIndex);
        return;
      case 'approach':
        // Враги всегда смотрят на героя, поэтому шаг вперёд — к нему.
        this.player.play(this.battle.moveBy(enemy, 1));
        return;
    }
  }

  private enemyState(enemy: Fighter): EnemyState {
    let state = this.enemyStates.get(enemy);
    if (!state) {
      state = { deck: new Deck(ENEMY_DECK, ENEMY_STACK_SIZE), aiming: false };
      this.enemyStates.set(enemy, state);
    }
    return state;
  }

  // Карты стека разыгрываются по порядку и возвращаются в руку; вся атака — один ход.
  private startAttack(fighter: Fighter, deck: Deck): void {
    if (deck.stack.length === 0) return;
    this.attack = { fighter, deck, played: 0 };
    this.continueAttack(this.attack);
  }

  // Карты разыгрываются по одной: следующая — когда доиграна анимация
  // предыдущей, поэтому удары идут друг за другом и стек пустеет по карте.
  private continueAttack(attack: Attack): void {
    const { stack } = attack.deck;
    if (attack.played < stack.length) {
      const card = stack[attack.played]!;
      attack.played++;
      this.player.play(playCard(this.battle, attack.fighter, card.def));
      return;
    }
    this.attack = null;
    attack.deck.returnStackToHand();
    if (attack.fighter === this.battle.hero) this.player.play(this.endHeroTurn());
  }

  // Действие без событий ничего не изменило (шаг в стену или в занятую клетку) — ход не тратится.
  private playTurn(events: BattleEvent[]): void {
    if (events.length === 0) return;
    this.player.play([...events, ...this.endHeroTurn()]);
  }

  // За ходом героя — ход каждого врага.
  private endHeroTurn(): BattleEvent[] {
    this.enemiesToAct.push(...this.battle.enemies);
    return this.battle.endTurn();
  }

  // Во время атаки разыгранные карты уже ушли из стека.
  private shownStack(deck: Deck): readonly CardInstance[] {
    const { attack } = this;
    return attack?.deck === deck ? deck.stack.slice(attack.played) : deck.stack;
  }

  draw(screen: FrameBuffer): void {
    const { resources, battle, deck } = this;
    screen.blit(resources.background, 0, 0);
    this.drawCells(screen);

    // Герой рисуется последним, чтобы в прыжке быть поверх врагов.
    // Погибшие рисуются, пока не проиграна их анимация гибели.
    const { dyingFighters } = this.player;
    const enemies = [...battle.enemies, ...dyingFighters.filter((fighter) => fighter !== battle.hero)].filter(
      (enemy) => !this.player.isHidden(enemy),
    );
    for (const enemy of enemies) {
      const { deck: enemyDeck, aiming } = this.enemyState(enemy);
      this.drawFighterWithStatus(screen, enemy, enemyDeck, aiming);
    }
    if (!battle.hero.health.isDead || dyingFighters.includes(battle.hero)) {
      this.drawFighterWithStatus(screen, battle.hero, deck, false);
    }
    const { strike, arrow } = this.player;
    if (strike) drawStrike(screen, this.layout, strike);
    if (arrow) drawArrow(screen, arrow);

    drawHand(screen, resources, deck.hand, this.mode === 'cards' ? this.selectedCard : null);
    drawItemPanel(screen, this.mode === 'items' ? this.selectedItem : null);
    this.drawHud(screen);
  }

  private drawHud(screen: FrameBuffer): void {
    const { battle } = this;
    const currentWave = battle.isRoomCleared ? battle.waveCount : battle.wave - 1;
    drawWaveTrack(screen, this.resources, currentWave, battle.waveCount);
    const banner = this.player.waveBanner;
    if (banner) drawWaveBanner(screen, banner, this.ticks);
    const stats = [`ROOM ${this.room}`, `TURN ${battle.turnCount}`];
    stats.forEach((line, i) => {
      drawText(screen, STATS_RIGHT - measureText(line).width, STATS_TOP + i * STATS_LINE, line, HUD_TEXT);
    });
  }

  // Боец, его стек над головой и сердечки под плитой. У погибающего — только он сам.
  // Прицелившийся враг держит замах, а его стек светится: удар будет в его следующий ход.
  private drawFighterWithStatus(screen: FrameBuffer, fighter: Fighter, deck: Deck, aiming: boolean): void {
    const { resources } = this;
    const pose = this.player.pose(fighter);
    drawFighter(screen, resources, fighter, pose, aiming);
    if (pose.death) return;
    const x = Math.round(pose.x);
    const feetY = FEET_Y - Math.round(pose.lift);
    drawAttackStack(screen, resources, this.shownStack(deck), deck.stackSize, x, feetY, aiming ? this.ticks : null);
    drawHearts(screen, resources, fighter.health.max, this.player.hearts(fighter), x, HEARTS_TOP);
  }

  private drawCells(screen: FrameBuffer): void {
    for (let i = 0; i < this.battle.lane.cellCount; i++) {
      screen.drawSprite(this.resources.tile, this.layout.cellLeft(i), FLOOR_Y);
    }
  }
}

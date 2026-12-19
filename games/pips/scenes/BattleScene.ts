import {
  Button, ButtonHold, CounterEffect, Random, SCREEN_WIDTH, SpriteFlights, drawCorners, drawGauge, drawPanel, drawText,
  drawTextCentered, easeInOutQuad, wrap,
  type FrameBuffer, type Input, type Rect, type Scene, type SceneContext,
} from 'age';
import {
  ALLY_CARDS, ALLY_IDS, Battle, SET_REWARD, STASH_PLACES, TRAY_PLACES,
  type AllyId, type Place, type StashMove, type Target,
} from '../battle/Battle.ts';
import {
  CURSOR, DEFEAT_PANEL as DEFEAT_STYLE, DEFEAT_TITLE, GAUGE,
  HINT, SLOT, TRAY as TRAY_STYLE,
} from '../palette.ts';
import type { Die } from '../dice/dice.ts';
import { dieSprite, type Resources } from '../resources.ts';
import { DiceThrow } from '../view/DiceThrow.ts';
import { EnemyAttack } from '../view/EnemyAttack.ts';
import { EnemyExit } from '../view/EnemyExit.ts';
import { HeldDie } from '../view/HeldDie.ts';
import { WaveArrival } from '../view/WaveArrival.ts';
import { drawAllyCard, drawDeck, drawEnemyCard, drawFallenAlly, type CardMatch } from '../view/cardView.ts';
import {
  ABILITY_LABEL_Y, ALLY_POSITIONS, DECK, DEFEAT_PANEL, PURSE, SET_COIN, STASH, TRAY, TURN_GAUGE, TURN_LABEL_Y, WAVE_TEXT,
  badgeRect, center, enemyPosition, placeCenter, placeRect, targetCenter,
} from '../view/layout.ts';
import { drawPurse } from '../view/purse.ts';
import { drawSetPanel } from '../view/setPanel.ts';
import { drawSlot, cornersOffset } from '../view/slot.ts';

/** Что выбирает курсор: место с кубиком или заряженную способность героя либо помощника. */
type Spot = Place | AllyId;

/** Порядок перебора влево и вправо — примерно как на экране. */
const SPOTS: readonly Spot[] = [...STASH_PLACES, ...ALLY_IDS, ...TRAY_PLACES];

function isAlly(spot: Spot): spot is AllyId {
  return typeof spot === 'string';
}

function spotRect(spot: Spot): Rect {
  return isAlly(spot) ? badgeRect(ALLY_POSITIONS[spot], 'right') : placeRect(spot);
}

/** Короче паузы между ударами, чтобы «-N» соседних врагов не складывались. */
const DAMAGE_LABEL_TICKS = 30;
/** Выше «+N» ушёл бы под карту врага. */
const HEALTH_LABEL_DRIFT = 5;
const STASH_FLIGHT_TICKS = 20;

function healthCounter(ally: AllyId): CounterEffect {
  return new CounterEffect(ALLY_CARDS[ally].health, ALLY_POSITIONS[ally], {
    deltaTicks: DAMAGE_LABEL_TICKS,
    deltaDrift: HEALTH_LABEL_DRIFT,
  });
}

/**
 * Ход: игрок раскладывает кубики и удерживает X, живые враги бьют по очереди,
 * затем кубики бросаются снова. Правила меняются сразу, анимации идут одна за
 * другой, ввод ждёт их конца.
 */
export class BattleScene implements Scene {
  private readonly resources: Resources;
  private readonly battle = new Battle();
  private readonly purse = new CounterEffect(0, PURSE);
  private readonly health: Readonly<Record<AllyId, CounterEffect>> = {
    hero: healthCounter('hero'),
    helper: healthCounter('helper'),
  };
  /** null до первого броска. */
  private random: Random | null = null;
  /** null — выбирать нечего. */
  private selected: Spot | null = null;
  private readonly endTurnHold = new ButtonHold(Button.X);
  private held: HeldDie | null = null;
  /** Враги, которым ещё предстоит ударить; null — ход игрока. */
  private attackers: number[] | null = null;

  private arrival: WaveArrival | null = null;
  private enemyExit: EnemyExit | null = null;
  private attack: EnemyAttack | null = null;
  /** Неиспользованные кубики летят в запас; новый бросок ждёт, пока они долетят. */
  private readonly stashFlights = new SpriteFlights<Place>();
  /** Бросок: пока кубики летят, их места на подносе рисуются пустыми. */
  private diceThrow: DiceThrow | null = null;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  enter(): void {
    this.startWave();
  }

  update({ input, tick, scenes }: SceneContext): void {
    this.purse.update();
    for (const ally of ALLY_IDS) this.health[ally].update();
    if (this.updateAnimation()) return;

    if (this.battle.isLost) {
      if (input.isPressed(Button.A)) scenes.switchTo(new BattleScene(this.resources));
    } else if (this.attackers) {
      this.continueEnemyTurn(this.attackers);
    } else if (this.held) {
      this.updateHeld(this.held, input);
    } else {
      this.updateSelection(input, tick);
    }
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    screen.blit(this.resources.background, 0, 0);
    drawText(screen, WAVE_TEXT.x, WAVE_TEXT.y, `WAVE ${this.battle.wave}`, HINT);
    const targets = this.selectedTargets;
    const cornersAt = cornersOffset(tick);
    this.drawEnemies(screen, targets, cornersAt);
    // Колода поверх врагов: новые выезжают из-под неё.
    drawDeck(screen, DECK, this.resources);
    const fitsSet = targets.some((target) => target.kind === 'set');
    const match = fitsSet ? this.selectedDie!.value : null;
    drawSetPanel(screen, this.battle.set, { match, cornersAt, hasCoin: !this.purse.isFlying }, this.resources);
    const stashPlace = targets.find((target) => target.kind === 'stash')?.place;
    this.drawPlaces(screen, TRAY, TRAY_PLACES);
    this.drawPlaces(screen, STASH, STASH_PLACES, stashPlace, cornersAt);
    this.drawTurnHint(screen);
    drawPurse(screen, this.purse, this.resources);
    this.diceThrow?.draw(screen, this.resources);
    // Карты поверх кубиков: те вылетают из-за них.
    for (const ally of ALLY_IDS) this.drawAlly(screen, ally, targets, cornersAt);
    this.drawCursor(screen);
    this.stashFlights.draw(screen);
    this.held?.draw(screen, this.resources);
    this.purse.drawFlying(screen, this.resources.coin);
    if (this.attack) {
      drawEnemyCard(screen, this.attack.position, this.battle.enemyAt(this.attack.index), null, this.resources);
    }
    if (this.battle.isLost && !this.attack) this.drawDefeat(screen);
  }

  /** Продвинуть текущую анимацию; false — все закончились. */
  private updateAnimation(): boolean {
    if (this.battle.set.isComplete) {
      // Полный набор остаётся на панели, пока монета не долетит до кошелька.
      if (!this.purse.isFlying) this.battle.claimReward();
    } else if (this.enemyExit) {
      this.updateExit(this.enemyExit);
    } else if (this.arrival) {
      this.arrival.update();
      if (this.arrival.isDone) this.arrival = null;
    } else if (this.attack) {
      this.updateAttack(this.attack);
    } else if (this.stashFlights.isFlying) {
      this.stashFlights.update();
    } else if (this.diceThrow) {
      this.updateThrow(this.diceThrow);
    } else {
      return false;
    }
    return true;
  }

  private updateExit(enemyExit: EnemyExit): void {
    enemyExit.update();
    if (!enemyExit.isDone) return;
    this.battle.removeEnemy(enemyExit.index);
    this.enemyExit = null;
  }

  private updateAttack(attack: EnemyAttack): void {
    attack.update();
    if (attack.isHit) {
      this.health[attack.victim].change(-this.battle.enemyHit(attack.index, attack.victim));
    }
    if (attack.isDone) this.attack = null;
  }

  private updateThrow(diceThrow: DiceThrow): void {
    diceThrow.update();
    if (!diceThrow.isDone) return;
    this.diceThrow = null;
    this.selected = diceThrow.firstPlace;
  }

  /** Следующий удар, а после последнего — новый ход игрока. */
  private continueEnemyTurn(attackers: number[]): void {
    const next = attackers.shift();
    if (next !== undefined) {
      this.attack = new EnemyAttack(next, this.battle.chooseVictim(this.random!));
      return;
    }
    this.attackers = null;
    if (this.battle.enemyPlaces.length === 0) this.startWave();
    this.rollDice(this.random!);
  }

  private startWave(): void {
    this.battle.nextWave();
    this.arrival = new WaveArrival(this.battle.enemyPlaces.length);
  }

  private rollDice(random: Random): void {
    const { stashed, thrown } = this.battle.roll(random);
    for (const move of stashed) this.launchToStash(move);
    this.diceThrow = new DiceThrow(thrown);
  }

  private launchToStash({ from, to, die }: StashMove): void {
    this.stashFlights.launch({
      key: to,
      sprite: dieSprite(this.resources.dice, die),
      from: placeCenter(from),
      to: placeCenter(to),
      ticks: STASH_FLIGHT_TICKS,
      easing: easeInOutQuad,
    });
  }

  private startBattle(tick: number): void {
    // Зерно — момент первого броска: партии разные, но повторяются при том же вводе.
    this.random = new Random(tick);
    this.rollDice(this.random);
  }

  private updateHeld(held: HeldDie, input: Input): void {
    held.update();
    if (held.isReturned) {
      this.held = null;
    } else if (input.isPressed(Button.B)) {
      held.sendBack();
    } else if (input.isPressed(Button.Right) || input.isPressed(Button.Down)) {
      held.switchTarget(1);
    } else if (input.isPressed(Button.Left) || input.isPressed(Button.Up)) {
      held.switchTarget(-1);
    } else if (held.isOverSlot && input.isPressed(Button.A)) {
      this.placeHeld(held);
    }
  }

  private placeHeld({ place, target }: HeldDie): void {
    const healthBefore = { ...this.battle.health };
    this.battle.place(place, target);
    if (target.kind === 'heal') {
      this.health[target.ally].change(this.battle.health[target.ally] - healthBefore[target.ally]);
    }
    this.held = null;
    this.selected = this.selectionAfter(place);
    if (this.battle.set.isComplete) this.purse.launch(SET_COIN, SET_REWARD);
    if (target.kind === 'enemy' && this.battle.enemyAt(target.enemy).isDefeated) {
      this.enemyExit = new EnemyExit(target.enemy);
    }
  }

  private updateSelection(input: Input, tick: number): void {
    if (!this.random) {
      if (input.isPressed(Button.X)) this.startBattle(tick);
      return;
    }
    if (this.endTurnHold.update(input)) this.attackers = this.battle.enemyPlaces;
    if (this.endTurnHold.isHolding || this.attackers) return;

    if (input.isRepeated(Button.Left)) this.selectNext(-1);
    if (input.isRepeated(Button.Right)) this.selectNext(1);
    if (input.isPressed(Button.Up)) this.selectRow(-1);
    if (input.isPressed(Button.Down)) this.selectRow(1);
    if (!input.isPressed(Button.A) || this.selected === null) return;
    if (isAlly(this.selected)) this.useAbility(this.selected, this.random);
    else this.takeDie(this.selected);
  }

  private useAbility(ally: AllyId, random: Random): void {
    this.diceThrow = new DiceThrow(this.battle.useAbility(ally, random));
  }

  private takeDie(place: Place): void {
    const die = this.battle.dieAt(place);
    const targets = this.battle.targetsFor(place);
    if (!die || targets.length === 0) return;
    const drops = targets.map((target) => ({ target, at: targetCenter(target, die.value, this.battle) }));
    this.held = new HeldDie(place, die, drops);
  }

  /** Перейти к соседнему кубику или способности. */
  private selectNext(step: -1 | 1): void {
    if (this.selected === null) return;
    const spots = this.selectableSpots;
    const next = spots.indexOf(this.selected) + step;
    this.selected = spots[wrap(next, spots.length)]!;
  }

  /** Перейти к ближайшему кубику или способности выше или ниже. */
  private selectRow(step: -1 | 1): void {
    if (this.selected === null) return;
    const from = center(spotRect(this.selected));
    // Сначала ближайший ряд, внутри него — ближайший столбец.
    const distance = (spot: Spot): number => {
      const { x, y } = center(spotRect(spot));
      return Math.abs(y - from.y) * SCREEN_WIDTH + Math.abs(x - from.x);
    };
    const [nearest] = this.selectableSpots
      .filter((spot) => Math.sign(center(spotRect(spot)).y - from.y) === step)
      .sort((a, b) => distance(a) - distance(b));
    if (nearest !== undefined) this.selected = nearest;
  }

  private get selectableSpots(): Spot[] {
    return SPOTS.filter((spot) => (isAlly(spot) ? this.battle.canUseAbility(spot) : this.battle.dieAt(spot) !== null));
  }

  private withDice(places: readonly Place[]): Place[] {
    return places.filter((place) => this.battle.dieAt(place) !== null);
  }

  /**
   * Куда встаёт курсор, когда положен кубик с места `placed`: следующий на подносе, потом заряженная
   * способность, потом из запаса — сначала полезный.
   */
  private selectionAfter(placed: Place): Spot | null {
    const tray = this.withDice(TRAY_PLACES);
    return (
      tray.find((place) => place > placed) ??
      tray[0] ??
      ALLY_IDS.find((ally) => this.battle.canUseAbility(ally)) ??
      STASH_PLACES.find((place) => this.battle.targetsFor(place).length > 0) ??
      this.withDice(STASH_PLACES)[0] ??
      null
    );
  }

  private get isWaitingForInput(): boolean {
    const isAnimating = this.arrival || this.enemyExit || this.attack || this.stashFlights.isFlying || this.diceThrow;
    return !isAnimating && !this.attackers && !this.battle.set.isComplete && !this.battle.isLost;
  }

  /** Слоты, куда подходит выбранный или взятый кубик: их подсвечивают. */
  private get selectedTargets(): Target[] {
    if (!this.isWaitingForInput || this.selected === null || isAlly(this.selected)) return [];
    return this.battle.targetsFor(this.selected);
  }

  private get selectedDie(): Die | null {
    return this.selected === null || isAlly(this.selected) ? null : this.battle.dieAt(this.selected);
  }

  private drawAlly(screen: FrameBuffer, ally: AllyId, targets: readonly Target[], cornersAt: number): void {
    const at = ALLY_POSITIONS[ally];
    const counter = this.health[ally];
    // Карту переворачивают, когда потеря здоровья уже показана.
    const isFallen = ally === 'helper' && this.battle.health.helper === 0 && !counter.deltaLabel;
    if (isFallen) {
      drawFallenAlly(screen, at, this.resources);
      return;
    }
    const match: CardMatch = {
      slots: targets.flatMap((item) => (item.kind === 'ability' && item.ally === ally ? [item.slot] : [])),
      badge: targets.some((item) => item.kind === 'heal' && item.ally === ally),
      cornersAt,
    };
    const card = ALLY_CARDS[ally];
    const slots = this.battle.abilities[ally];
    const ability = card.ability && slots
      ? { slots, extraDice: card.ability.extraDice, isReady: this.battle.canUseAbility(ally) }
      : null;
    drawAllyCard(screen, at, card, counter, ability, match, this.resources);
  }

  private drawEnemies(screen: FrameBuffer, targets: readonly Target[], cornersAt: number): void {
    this.battle.enemies.forEach((enemy, index) => {
      // Бьющего врага рисуют последним, поверх карты цели.
      if (!enemy || index === this.attack?.index) return;
      const match: CardMatch = {
        slots: targets.flatMap((item) => (item.kind === 'enemy' && item.enemy === index ? [item.slot] : [])),
        badge: targets.some((item) => item.kind === 'weaken' && item.enemy === index),
        cornersAt,
      };
      const isLeaving = index === this.enemyExit?.index;
      const at = isLeaving ? this.enemyExit!.position : (this.arrival?.position(index) ?? enemyPosition(index));
      drawEnemyCard(screen, at, enemy, match, this.resources);
    });
  }

  /** Панель со слотами под кубики: поднос или запас; `match` — место, куда подходит выбранный кубик. */
  private drawPlaces(screen: FrameBuffer, panel: Rect, places: readonly Place[], match?: Place, cornersAt = 0): void {
    drawPanel(screen, panel.x, panel.y, panel.width, panel.height, TRAY_STYLE);
    for (const place of places) {
      drawSlot(screen, placeRect(place), SLOT, place === match ? cornersAt : null);
      const die = this.battle.dieAt(place);
      if (!die || this.isInFlight(place)) continue;
      const { x, y } = placeCenter(place);
      screen.drawSpriteCentered(dieSprite(this.resources.dice, die), x, y);
    }
  }

  private drawCursor(screen: FrameBuffer): void {
    if (this.selected === null || this.held || !this.isWaitingForInput) return;
    const { x, y, width, height } = spotRect(this.selected);
    drawCorners(screen, x - 2, y - 2, width + 4, height + 4, CURSOR);
  }

  /** Кубик этого места сейчас рисует анимация, а не панель. */
  private isInFlight(place: Place): boolean {
    return Boolean(
      this.held?.place === place || this.stashFlights.isFlyingTo(place) || this.diceThrow?.isHeadingTo(place),
    );
  }

  /**
   * Подпись у кнопки X и шкала: сколько ещё её держать. Первый бросок — простое нажатие, без шкалы.
   * Над ней — подсказка о способности, когда та выбрана.
   */
  private drawTurnHint(screen: FrameBuffer): void {
    if (!this.isWaitingForInput || this.held) return;
    const { hints } = this.resources;
    const label = this.random ? hints.endTurn : hints.roll;
    drawTextCentered(screen, TURN_LABEL_Y, label, HINT, TURN_GAUGE.x, TURN_GAUGE.width);
    if (this.random) {
      const { x, y, width, height } = TURN_GAUGE;
      drawGauge(screen, x, y, width, height, this.endTurnHold.progress, GAUGE);
    }
    if (this.selected !== null && isAlly(this.selected)) {
      drawTextCentered(screen, ABILITY_LABEL_Y, hints.ability, HINT, TURN_GAUGE.x, TURN_GAUGE.width);
    }
  }

  private drawDefeat(screen: FrameBuffer): void {
    const { x, y, width, height } = DEFEAT_PANEL;
    drawPanel(screen, x, y, width, height, DEFEAT_STYLE);
    drawTextCentered(screen, y + 11, 'YOU DIED', DEFEAT_TITLE, x, width);
    drawTextCentered(screen, y + 26, `WAVE ${this.battle.wave}   COINS ${this.battle.coins}`, HINT, x, width);
    drawTextCentered(screen, y + 43, this.resources.hints.playAgain, HINT, x, width);
  }
}

import { Button, DPAD, easeInOutQuad, lerpPoint, pingPong, Random, SpriteAnimator, type FrameBuffer, type Point, type Input, type Scene, type SceneContext } from 'age';
import { compareCards, type Card, type ShotCard } from '../cards/card.ts';
import { Deck } from '../cards/deck.ts';
import { damageCard } from '../cards/pools.ts';
import { enemyType, isInDanger, type Enemy } from '../enemies/enemy.ts';
import { COLUMNS, ROWS, sameCell, type Cell } from '../field/grid.ts';
import { stepTarget } from '../field/targeting.ts';
import { BACKGROUND, FEAR_FILL, HOLD_BAR_FILL } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { goToReward, restartRun } from '../run/flow.ts';
import type { Run } from '../run/run.ts';
import { cardInfo, type InfoText } from '../ui/infoText.ts';
import { ACTIONS_PER_TURN, Battle, FEAR_LIMIT } from './battle.ts';
import { ENEMY_SHOT, launchBullet, moveBullet, SPLIT_DIRECTIONS, type Bullet } from './bullets.ts';
import { drawField, type BulletView, type EnemyView, type FieldHighlight } from './view/field.ts';
import { drawHand } from './view/hand.ts';
import { drawEndTurn, drawRedraw } from './view/holdButtons.ts';
import { drawInfo, enemyInfo } from './view/info.ts';
import { cellX, cellY, FEAR_Y, MOVES_Y } from './view/layout.ts';
import { drawMeter } from './view/meter.ts';
import { drawPileList, PILE_LIST_ROWS, type PileKind } from './view/pileList.ts';
import { drawResult, type BattleResult } from './view/result.ts';

/** Сколько тиков держать Y, чтобы закончить ход: случайное нажатие ход не заканчивает. */
const END_TURN_HOLD_TICKS = 45;
/** Сколько тиков держать X для пересброса руки — как конец хода. */
const REDRAW_HOLD_TICKS = 45;
/**
 * Период пульсации делений: MOVES — сколько потратит выбранная карта, FEAR — сколько добавят
 * враги. Деление плавно гаснет до пустого и разгорается обратно.
 */
const PENDING_PULSE_TICKS = 50;
/** Сколько тиков враги спускаются на клетку. */
const ENEMY_STEP_TICKS = 14;
/** Сколько тиков мех перелетает на клетку; дальше — дольше, по большему из сдвигов. */
const SHIP_STEP_TICKS = 8;
/** На сколько пикселей мех подпрыгивает в середине перелёта. */
const SHIP_HOP = 4;
/** Сколько тиков мех светится белым после попадания стрелка. */
const SHIP_HIT_TICKS = 10;
/** На сколько тиков сдвинута анимация каждого следующего врага: рой шевелится вразнобой. */
const ENEMY_ANIMATION_SHIFT = 17;

type Focus =
  | { readonly kind: 'hand' }
  /** Осмотр поля: курсор ходит по клеткам, о враге под ним — описание. */
  | { readonly kind: 'inspect'; readonly cell: Cell }
  /** Окно стопки: список карт добора или сброса, о карте под курсором — описание. */
  | { readonly kind: 'pile'; readonly pile: PileKind; readonly cards: readonly Card[]; selected: number; scroll: number }
  /** Выбор клетки для карты движения. */
  | { readonly kind: 'move'; readonly cells: readonly Cell[]; target: Cell }
  /** Линия выстрела подсвечена (у SPLIT — и пути осколков), A — выстрел. */
  | { readonly kind: 'aim'; readonly card: ShotCard; readonly cells: readonly Cell[]; readonly targets: readonly Cell[] }
  /** Мех перелетает в выбранную клетку (модель уже там), кнопки не действуют. */
  | { readonly kind: 'shipMove'; readonly from: Cell; readonly duration: number; ticks: number }
  /** Пули летят, кнопки не действуют. Долетели все — снова рука. */
  | { readonly kind: 'bullets'; readonly bullets: Bullet[] }
  /** Конец хода: стрелки стреляют вниз. Долетели все выстрелы — страх и ход врагов. */
  | { readonly kind: 'enemyShots'; readonly bullets: Bullet[] }
  /** Ход врагов после конца хода: откуда идёт каждый сдвинувшийся враг. Кнопки не действуют. */
  | { readonly kind: 'enemies'; readonly from: ReadonlyMap<Enemy, Cell>; ticks: number }
  /** Бой окончен: враги уничтожены или страх дошёл до предела. A — заново. */
  | { readonly kind: 'over'; readonly result: BattleResult };

type FocusOf<Kind extends Focus['kind']> = Extract<Focus, { kind: Kind }>;

export class BattleScene implements Scene {
  private readonly deck: Deck;
  private readonly battle: Battle;
  private selected = 0;
  private focus: Focus = { kind: 'hand' };
  /** Сколько тиков уже держат Y для конца хода; 0 — не держат или ход уже закончен этим удержанием. */
  private endTurnHeld = 0;
  /** То же для пересброса руки по X. */
  private redrawHeld = 0;
  /**
   * Общая пульсация MOVES и FEAR, чтобы полосы мигали в такт: что пульсирует — стоимость
   * выбранной карты (и её место в руке) и страх от врагов в опасной зоне — и сколько тиков.
   * Сменилось что-то одно — обе начинают заново, с залитой фазы.
   */
  private pending = { card: null as Card | null, index: 0, fear: 0, ticks: 0 };

  private readonly resources: Resources;
  /** Забег: колода, с которой начат бой; после победы в неё добавится награда. */
  private readonly run: Run;
  private readonly seed: number;
  /** Мех в покое: анимация идёт всегда, и в ход врагов, и после конца боя. */
  private readonly mech: SpriteAnimator;
  /** Сколько тиков ещё мех светится после попадания. */
  private shipHit = 0;
  /** Анимация покоя у каждого живого врага своя; исчезнувшего убирает `vanish`. */
  private readonly bugs = new Map<Enemy, SpriteAnimator>();
  /** Исчезающие враги: где стояли и их анимация гибели. Модель о них уже забыла. */
  private dying: { readonly x: number; readonly y: number; readonly animator: SpriteAnimator }[] = [];

  constructor(resources: Resources, run: Run, seed: number) {
    this.resources = resources;
    this.run = run;
    this.seed = seed;
    const random = new Random(seed);
    this.battle = new Battle(random);
    this.deck = new Deck(run.deck, random);
    this.deck.drawHand();
    this.mech = new SpriteAnimator(resources.mechIdle);
    this.battle.enemies.forEach((enemy, i) => {
      this.bugs.set(enemy, new SpriteAnimator(resources.enemies[enemy.kind].idle, i * ENEMY_ANIMATION_SHIFT));
    });
  }

  update({ input, scenes, tick }: SceneContext): void {
    this.mech.update();
    this.shipHit = Math.max(0, this.shipHit - 1);
    this.updatePending();
    for (const animator of this.bugs.values()) animator.update();
    for (const { animator } of this.dying) animator.update();
    this.dying = this.dying.filter(({ animator }) => !animator.isDone);
    if (this.focus.kind === 'over') {
      if (!input.isPressed(Button.A) && !input.isPressed(Button.Start)) return;
      // Новое зерно — от момента нажатия, как при старте игры. Победа — выбор награды, поражение — забег заново.
      const seed = this.seed + tick;
      if (this.focus.result === 'won') goToReward(scenes, this.resources, this.run, seed);
      else restartRun(scenes, this.resources, seed);
      return;
    }
    if (this.updateEndTurn(input)) return;
    if (this.updateRedraw(input)) return;
    switch (this.focus.kind) {
      case 'hand':
        return this.updateHand(input);
      case 'inspect':
        return this.updateInspect(input, this.focus);
      case 'pile':
        return this.updatePile(input, this.focus);
      case 'move':
        return this.updateMove(input, this.focus);
      case 'aim':
        return this.updateAim(input, this.focus);
      case 'shipMove':
        return this.updateShipMove(this.focus);
      case 'bullets':
        return this.updateBullets(this.focus);
      case 'enemyShots':
        return this.updateEnemyShots(this.focus);
      case 'enemies':
        return this.updateEnemies(this.focus);
    }
  }

  private updatePending(): void {
    const card = this.costPreviewCard();
    const fear = this.battle.threatenedFear;
    const { pending } = this;
    // Копии карты в колоде — один объект, поэтому сравнивается и место в руке.
    if (card !== pending.card || this.selected !== pending.index || fear !== pending.fear) {
      this.pending = { card, index: this.selected, fear, ticks: 0 };
    } else {
      pending.ticks++;
    }
  }

  /**
   * Карта, чью стоимость показать пульсацией в MOVES: под курсором в руке, если на неё хватает
   * очков, или уже разыгрываемая (выбор клетки, прицел).
   */
  private costPreviewCard(): Card | null {
    const kind = this.focus.kind;
    if (kind !== 'hand' && kind !== 'move' && kind !== 'aim') return null;
    const card = this.deck.hand[this.selected];
    return card && this.battle.canAfford(card.cost) ? card : null;
  }

  /** Конец хода по удержанию Y — в любой момент, кроме полёта пули. Возвращает, закончился ли ход. */
  private updateEndTurn(input: Input): boolean {
    const kind = this.focus.kind;
    const busy = kind === 'shipMove' || kind === 'bullets' || kind === 'enemyShots' || kind === 'enemies';
    const held = busy ? 0 : input.heldTicks(Button.Y);
    // После конца хода кнопку надо отпустить: дальнейшее удержание не считается.
    this.endTurnHeld = held <= END_TURN_HOLD_TICKS ? held : 0;
    if (held !== END_TURN_HOLD_TICKS) return false;
    this.endTurn();
    return true;
  }

  /**
   * Пересброс по удержанию X: рука уходит в сброс, добирается столько же карт. Можно, пока есть
   * пересбросы и карты в руке, — с руки, при осмотре поля, выборе клетки и прицеле (их
   * отменяет). Возвращает, был ли пересброс.
   */
  private updateRedraw(input: Input): boolean {
    const kind = this.focus.kind;
    const allowed =
      (kind === 'hand' || kind === 'inspect' || kind === 'move' || kind === 'aim') &&
      this.battle.redrawsLeft > 0 &&
      this.deck.hand.length > 0;
    const held = allowed ? input.heldTicks(Button.X) : 0;
    // Как с концом хода: для следующего пересброса X надо отпустить.
    this.redrawHeld = held <= REDRAW_HOLD_TICKS ? held : 0;
    if (held !== REDRAW_HOLD_TICKS) return false;
    this.redrawHeld = 0;
    this.battle.spendRedraw();
    this.deck.redrawHand();
    this.selected = 0;
    this.focus = { kind: 'hand' };
    return true;
  }

  /** Рука уходит в сброс; стрелки стреляют вниз, затем — страх и ход врагов (`swarmTurn`). */
  private endTurn(): void {
    this.deck.discardHand();
    this.endTurnHeld = 0;
    const bullets: Bullet[] = [];
    for (const shooter of this.battle.shooters) {
      const bullet = launchBullet(this.battle, shooter.cell, 'down', this.battle.enemyFire(shooter), ENEMY_SHOT);
      if (bullet) bullets.push(bullet);
    }
    if (bullets.length === 0) {
      this.swarmTurn();
      return;
    }
    this.focus = { kind: 'enemyShots', bullets };
  }

  private updateEnemyShots(focus: FocusOf<'enemyShots'>): void {
    this.flyBullets(focus.bullets);
    if (focus.bullets.length === 0) this.swarmTurn();
  }

  /**
   * Враги, пережившие ход в опасной зоне, добавляют страх; враги ходят; когда дошли — новый
   * ход. Страх на пределе — поражение, враги уже не ходят. Последние враги ушли, добавив
   * страх, а предел не достигнут — победа.
   */
  private swarmTurn(): void {
    for (const enemy of this.battle.applyFear()) this.vanish(enemy);
    if (this.checkOver()) return;
    const steps = this.battle.advanceEnemies();
    if (steps.length === 0) {
      this.startTurn();
      return;
    }
    this.focus = { kind: 'enemies', from: new Map(steps.map((step) => [step.enemy, step.from])), ticks: 0 };
  }

  private updateEnemies(focus: FocusOf<'enemies'>): void {
    focus.ticks++;
    if (focus.ticks >= ENEMY_STEP_TICKS) this.startTurn();
  }

  private startTurn(): void {
    this.deck.drawHand();
    this.battle.startTurn();
    this.selected = 0;
    this.focus = { kind: 'hand' };
  }

  private updateHand(input: Input): void {
    // Осмотр поля и стопок доступен и с пустой рукой.
    if (input.isPressed(Button.Up)) {
      this.focus = { kind: 'inspect', cell: this.battle.ship };
      return;
    }
    if (input.isPressed(Button.L)) return this.openPile('draw');
    if (input.isPressed(Button.R)) return this.openPile('discard');
    const count = this.deck.hand.length;
    if (count === 0) return;
    if (input.isRepeated(Button.Left)) this.selected = (this.selected + count - 1) % count;
    if (input.isRepeated(Button.Right)) this.selected = (this.selected + 1) % count;
    if (!input.isPressed(Button.A)) return;
    const card = this.deck.hand[this.selected]!;
    // Не хватает очков действия — карту можно только смотреть.
    if (this.battle.canAfford(card.cost)) this.playCard(card);
  }

  /**
   * Что делает карта при розыгрыше: движение — выбор клетки, выстрел — прицел, повреждение —
   * сразу уходит. Новая карта — ветка здесь (виды карт — cards/card.ts).
   */
  private playCard(card: Card): void {
    if (card.kind === 'move' || card.kind === 'slant') {
      const cells = card.kind === 'move' ? this.battle.moveTargets(card.range) : this.battle.diagonalMoveTargets();
      if (cells.length === 0) return;
      const ship = this.battle.ship;
      const up = stepTarget(cells, ship, 'up');
      this.focus = { kind: 'move', cells, target: up === ship ? cells[0]! : up };
    } else if (card.kind === 'damage') {
      this.playSelected();
    } else {
      this.aim(card);
    }
  }

  /** Добор показывается отсортированным: порядок, в котором придут карты, игрок не видит. */
  private openPile(pile: PileKind): void {
    const cards = pile === 'draw' ? [...this.deck.drawCards].sort(compareCards) : [...this.deck.discardCards].reverse();
    this.focus = { kind: 'pile', pile, cards, selected: 0, scroll: 0 };
  }

  /**
   * ↑/↓ — курсор по списку; когда он уходит за край окна, список прокручивается. L и R —
   * другая стопка, та же кнопка или B — закрыть.
   */
  private updatePile(input: Input, focus: FocusOf<'pile'>): void {
    const other: PileKind = focus.pile === 'draw' ? 'discard' : 'draw';
    const own = focus.pile === 'draw' ? Button.L : Button.R;
    if (input.isPressed(Button.B) || input.isPressed(own)) {
      this.focus = { kind: 'hand' };
      return;
    }
    if (input.isPressed(other === 'draw' ? Button.L : Button.R)) return this.openPile(other);
    const last = focus.cards.length - 1;
    if (input.isRepeated(Button.Up)) focus.selected = Math.max(0, focus.selected - 1);
    if (input.isRepeated(Button.Down)) focus.selected = Math.max(0, Math.min(last, focus.selected + 1));
    if (focus.selected < focus.scroll) focus.scroll = focus.selected;
    if (focus.selected >= focus.scroll + PILE_LIST_ROWS) focus.scroll = focus.selected - PILE_LIST_ROWS + 1;
  }

  /** Курсор по всем клеткам поля. B или вниз с нижнего ряда — обратно в руку. */
  private updateInspect(input: Input, focus: FocusOf<'inspect'>): void {
    const { column, row } = focus.cell;
    if (input.isPressed(Button.B) || (input.isPressed(Button.Down) && row === ROWS - 1)) {
      this.focus = { kind: 'hand' };
      return;
    }
    let next = focus.cell;
    if (input.isRepeated(Button.Up) && row > 0) next = { column, row: row - 1 };
    if (input.isRepeated(Button.Down) && row < ROWS - 1) next = { column, row: row + 1 };
    if (input.isRepeated(Button.Left) && column > 0) next = { column: column - 1, row };
    if (input.isRepeated(Button.Right) && column < COLUMNS - 1) next = { column: column + 1, row };
    this.focus = { kind: 'inspect', cell: next };
  }

  private updateMove(input: Input, focus: FocusOf<'move'>): void {
    if (input.isPressed(Button.B)) {
      this.focus = { kind: 'hand' };
      return;
    }
    for (const { button, direction } of DPAD) {
      if (input.isRepeated(button)) focus.target = stepTarget(focus.cells, focus.target, direction);
    }
    if (input.isPressed(Button.A)) {
      const from = this.battle.ship;
      const to = focus.target;
      this.battle.ship = to;
      this.playSelected();
      const distance = Math.max(Math.abs(to.column - from.column), Math.abs(to.row - from.row));
      this.focus = { kind: 'shipMove', from, duration: distance * SHIP_STEP_TICKS, ticks: 0 };
    }
  }

  private updateShipMove(focus: FocusOf<'shipMove'>): void {
    focus.ticks++;
    if (focus.ticks >= focus.duration) this.focus = { kind: 'hand' };
  }

  /**
   * Подсветить линию выстрела. У SPLIT, если пуля попадёт во врага, — ещё пути осколков из его
   * клетки влево и вправо; в рамке все клетки, куда попадут пули.
   */
  private aim(card: ShotCard): void {
    const cells = this.battle.lineOfFire();
    // Корабль в верхнем ряду: стрелять некуда.
    if (cells.length === 0) return;
    const target = cells[cells.length - 1]!;
    const targets = [target];
    const all = [...cells];
    if (card.kind === 'split' && this.battle.enemyAt(target)) {
      for (const direction of SPLIT_DIRECTIONS) {
        const side = this.battle.line(target, direction);
        all.push(...side);
        if (side.length > 0) targets.push(side[side.length - 1]!);
      }
    }
    this.focus = { kind: 'aim', card, cells: all, targets };
  }

  private updateAim(input: Input, focus: FocusOf<'aim'>): void {
    if (input.isPressed(Button.B)) {
      this.focus = { kind: 'hand' };
      return;
    }
    if (!input.isPressed(Button.A)) return;
    const ship = this.battle.ship;
    const shot = { damage: focus.card.damage, splits: focus.card.kind === 'split', hostile: false };
    const bullet = launchBullet(this.battle, ship, 'up', this.battle.lineOfFire(), shot);
    // Линия выстрела не пуста, поэтому пуля есть; без неё полёт закончится на следующем тике.
    this.focus = { kind: 'bullets', bullets: bullet ? [bullet] : [] };
    this.playSelected();
  }

  private updateBullets(focus: FocusOf<'bullets'>): void {
    this.flyBullets(focus.bullets);
    if (focus.bullets.length > 0) return;
    this.focus = { kind: 'hand' };
    this.checkOver();
  }

  /**
   * Пули летят; долетевшая убирается из `bullets`. Пуля меха бьёт врага, разделяющаяся —
   * добавляет две боковые из его клетки. Выстрел стрелка, попав в мех, кладёт в сброс карту
   * повреждения; мимо — улетает за край.
   */
  private flyBullets(bullets: Bullet[]): void {
    const landed: Bullet[] = [];
    for (const bullet of bullets) {
      if (moveBullet(bullet)) landed.push(bullet);
    }
    for (const bullet of landed) {
      bullets.splice(bullets.indexOf(bullet), 1);
      if (!bullet.target) continue;
      if (bullet.hostile) {
        if (sameCell(bullet.target, this.battle.ship)) this.hitShip();
        continue;
      }
      const killed = this.battle.hit(bullet.target, bullet.damage);
      if (killed) this.vanish(killed);
      if (!bullet.splits) continue;
      for (const direction of SPLIT_DIRECTIONS) {
        const shard = launchBullet(this.battle, bullet.target, direction, this.battle.line(bullet.target, direction), { damage: bullet.damage, splits: false, hostile: false });
        if (shard) bullets.push(shard);
      }
    }
  }

  /** В мех попал стрелок: вспышка и карта повреждения в сброс. */
  private hitShip(): void {
    this.shipHit = SHIP_HIT_TICKS;
    this.deck.addToDiscard(damageCard());
  }

  /** Враг исчез из модели: на его клетке проигрывается гибель. */
  private vanish(enemy: Enemy): void {
    this.bugs.delete(enemy);
    const animator = new SpriteAnimator(this.resources.enemies[enemy.kind].death);
    this.dying.push({ x: cellX(enemy.cell.column), y: cellY(enemy.cell.row), animator });
  }

  /** Бой окончен — показать итог. Возвращает, окончен ли. */
  private checkOver(): boolean {
    if (this.battle.isLost) this.focus = { kind: 'over', result: 'lost' };
    else if (this.battle.isWon) this.focus = { kind: 'over', result: 'won' };
    else return false;
    return true;
  }

  /** Выбранная карта разыграна: стоимость списана, карта ушла в сброс (повреждение — из колоды). */
  private playSelected(): void {
    const card = this.deck.play(this.selected);
    this.battle.spendActions(card.cost);
    this.selected = Math.max(0, Math.min(this.selected, this.deck.hand.length - 1));
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BACKGROUND);
    const focus = this.focus;
    drawField(screen, {
      ship: this.shipPosition(),
      shipFrame: this.shipHit > 0 ? this.resources.mechHit : this.mech.frame,
      enemies: this.battle.enemies.map((enemy) => this.enemyView(enemy)),
      dying: this.dying.map(({ x, y, animator }) => ({ x, y, frame: animator.frame })),
      threat: this.threat(),
      highlight: this.highlight(),
      cursor: focus.kind === 'inspect' ? focus.cell : null,
      bullets: this.bulletViews(),
    });
    drawEndTurn(screen, this.resources, this.endTurnHeld / END_TURN_HOLD_TICKS);
    drawRedraw(screen, this.resources, this.battle.redrawsLeft, this.redrawHeld / REDRAW_HOLD_TICKS);
    const { card: costCard, fear: threatened } = this.pending;
    const glow = pulse(this.pending.ticks);
    const costPending = costCard ? { count: costCard.cost, glow } : null;
    const spent = ACTIONS_PER_TURN - this.battle.actionsLeft;
    drawMeter(screen, MOVES_Y, 'MOVES', spent, ACTIONS_PER_TURN, HOLD_BAR_FILL, costPending);
    // Бой окончен — угрозы больше нет, полоса не пульсирует.
    const fearPending = focus.kind === 'over' ? null : { count: threatened, glow };
    drawMeter(screen, FEAR_Y, 'FEAR', this.battle.fear, FEAR_LIMIT, FEAR_FILL, fearPending);
    const handless = focus.kind === 'shipMove' || focus.kind === 'bullets' || focus.kind === 'inspect' || focus.kind === 'pile' || this.deck.hand.length === 0;
    const selected = handless ? null : this.selected;
    drawInfo(screen, this.info(selected));
    drawHand(screen, this.resources, {
      cards: this.deck.hand,
      selected,
      armed: focus.kind === 'move' || focus.kind === 'aim',
      actionsLeft: this.battle.actionsLeft,
      drawCount: this.deck.drawCount,
      discardCount: this.deck.discardCount,
    });
    if (focus.kind === 'pile') drawPileList(screen, this.resources, focus);
    if (focus.kind === 'over') drawResult(screen, this.resources, focus.result);
  }

  /** Блок описания: враг под курсором осмотра или карта под курсором в руке. */
  private info(selected: number | null): InfoText | null {
    // Пока кнопку держат, блок объясняет, что она сделает: на самой кнопке только значок.
    if (this.endTurnHeld > 0) {
      return { title: 'END TURN', text: 'THE HAND IS DISCARDED, GUNNERS SHOOT, ENEMIES IN THE RED ZONE ADD FEAR, THE SWARM MOVES, A NEW HAND IS DRAWN.' };
    }
    if (this.redrawHeld > 0) {
      return { title: 'REDRAW', text: `DISCARD THE HAND AND DRAW AS MANY NEW CARDS. ${this.battle.redrawsLeft} LEFT THIS TURN.` };
    }
    if (this.focus.kind === 'inspect') {
      const enemy = this.battle.enemyAt(this.focus.cell);
      return enemy ? enemyInfo(enemy) : null;
    }
    const card = selected === null ? undefined : this.deck.hand[selected];
    return card ? cardInfo(card) : null;
  }

  private enemyView(enemy: Enemy): EnemyView {
    return { ...this.enemyPosition(enemy), frame: this.bugs.get(enemy)!.frame, fear: isInDanger(enemy) ? enemyType(enemy).fear : null };
  }

  /** Где рисовать врага: в его клетке или на пути к ней, пока враги ходят. */
  private enemyPosition(enemy: Enemy): Point {
    const to = { x: cellX(enemy.cell.column), y: cellY(enemy.cell.row) };
    const from = this.focus.kind === 'enemies' ? this.focus.from.get(enemy) : undefined;
    if (!from || this.focus.kind !== 'enemies') return to;
    const { x, y } = lerpPoint({ x: cellX(from.column), y: cellY(from.row) }, to, easeInOutQuad(this.focus.ticks / ENEMY_STEP_TICKS));
    return { x: Math.round(x), y: Math.round(y) };
  }

  /**
   * Где рисовать мех: в его клетке или в перелёте к ней — плавный разгон и остановка, в середине
   * пути подпрыгивает на ранце на `SHIP_HOP` пикселей.
   */
  private shipPosition(): Point {
    const { ship } = this.battle;
    const to = { x: cellX(ship.column), y: cellY(ship.row) };
    if (this.focus.kind !== 'shipMove') return to;
    const { from, ticks, duration } = this.focus;
    const t = ticks / duration;
    const { x, y } = lerpPoint({ x: cellX(from.column), y: cellY(from.row) }, to, easeInOutQuad(t));
    // Парабола: 0 в начале и в конце, 1 в середине.
    const hop = SHIP_HOP * 4 * t * (1 - t);
    return { x: Math.round(x), y: Math.round(y - hop) };
  }

  private bulletViews(): BulletView[] {
    const { focus } = this;
    if (focus.kind !== 'bullets' && focus.kind !== 'enemyShots') return [];
    return focus.bullets.map(({ x, y, direction, hostile }) => ({ x, y, hostile, horizontal: direction === 'left' || direction === 'right' }));
  }

  /**
   * Куда выстрелят стрелки в конце хода — видно всегда, кроме самого хода врагов и итога боя;
   * в рамке — мех, если в него попадут.
   */
  private threat(): FieldHighlight | null {
    const kind = this.focus.kind;
    if (kind === 'enemyShots' || kind === 'enemies' || kind === 'over') return null;
    const cells = this.battle.shooters.flatMap((shooter) => this.battle.enemyFire(shooter));
    const ship = this.battle.ship;
    return { tone: 'threat', cells, targets: cells.filter((cell) => sameCell(cell, ship)) };
  }

  private highlight(): FieldHighlight | null {
    switch (this.focus.kind) {
      case 'move':
        return { tone: 'move', cells: this.focus.cells, targets: [this.focus.target] };
      case 'aim':
        return { tone: 'fire', cells: this.focus.cells, targets: this.focus.targets };
      default:
        return null;
    }
  }
}

/** Яркость пульсирующего деления: с 1 плавно до 0 и обратно за `PENDING_PULSE_TICKS`. */
function pulse(ticks: number): number {
  return easeInOutQuad(1 - pingPong(ticks, PENDING_PULSE_TICKS));
}

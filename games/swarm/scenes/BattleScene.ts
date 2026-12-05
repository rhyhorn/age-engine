import { Button, easeInOutQuad, lerp, Random, type FrameBuffer, type Point, type Input, type Scene, type SceneContext } from 'age';
import { ACTIONS_PER_TURN, Battle, FEAR_LIMIT, isInDanger, type Enemy } from '../battle/battle.ts';
import type { Resources } from '../resources.ts';
import { COLUMNS, ROWS, type Cell } from '../battle/field.ts';
import { stepTarget, type Direction } from '../battle/targeting.ts';
import { compareCards, starterDeck, type Card } from '../cards/card.ts';
import { Deck } from '../cards/deck.ts';
import { BACKGROUND, FEAR_FILL, HOLD_BAR_FILL } from '../palette.ts';
import { BULLET_HEIGHT, BULLET_WIDTH, drawField, type EnemyView, type FieldHighlight } from '../view/field.ts';
import { drawHand } from '../view/hand.ts';
import { cardInfo, drawInfo, enemyInfo, type InfoText } from '../view/info.ts';
import { drawEndTurn } from '../view/endTurn.ts';
import { drawResult, type BattleResult } from '../view/result.ts';
import { drawMeter } from '../view/meter.ts';
import { drawPileList, PILE_LIST_ROWS, type PileKind } from '../view/pileList.ts';
import { CELL_SIZE, FEAR_Y, FIELD_Y, MOVES_Y, cellX, cellY } from '../view/layout.ts';

/** Сколько тиков держать Y, чтобы закончить ход: случайное нажатие ход не заканчивает. */
const END_TURN_HOLD_TICKS = 45;
/** Сколько тиков враги спускаются на клетку. */
const ENEMY_STEP_TICKS = 14;
/** Сколько пикселей пуля пролетает за тик. */
const BULLET_SPEED = 6;
/** Пуля попадает во врага, долетев до его нижнего края: враг нарисован с отступом от клетки. */
const ENEMY_BOTTOM_INSET = 3;

type Focus =
  | { readonly kind: 'hand' }
  /** Осмотр поля: курсор ходит по клеткам, о враге под ним — описание. */
  | { readonly kind: 'inspect'; readonly cell: Cell }
  /** Окно стопки: список карт добора или сброса, о карте под курсором — описание. */
  | { readonly kind: 'pile'; readonly pile: PileKind; readonly cards: readonly Card[]; selected: number; scroll: number }
  /** Выбор клетки для карты движения. */
  | { readonly kind: 'move'; readonly cells: readonly Cell[]; target: Cell }
  /** Линия выстрела подсвечена, A — выстрел. */
  | { readonly kind: 'aim'; readonly cells: readonly Cell[]; readonly damage: number }
  /** Пуля летит, кнопки не действуют. */
  | { readonly kind: 'bullet'; readonly x: number; y: number; readonly stopY: number; readonly target: Cell; readonly damage: number }
  /** Ход врагов после конца хода: откуда идёт каждый сдвинувшийся враг. Кнопки не действуют. */
  | { readonly kind: 'enemies'; readonly from: ReadonlyMap<Enemy, Cell>; ticks: number }
  /** Бой окончен: враги уничтожены или страх дошёл до предела. A — заново. */
  | { readonly kind: 'over'; readonly result: BattleResult };

type FocusOf<Kind extends Focus['kind']> = Extract<Focus, { kind: Kind }>;

const DIRECTIONS: readonly [number, Direction][] = [
  [Button.Up, 'up'],
  [Button.Down, 'down'],
  [Button.Left, 'left'],
  [Button.Right, 'right'],
];

export class BattleScene implements Scene {
  private readonly deck: Deck;
  private readonly battle: Battle;
  private selected = 0;
  private focus: Focus = { kind: 'hand' };
  /** Сколько тиков уже держат Y для конца хода; 0 — не держат или ход уже закончен этим удержанием. */
  private endTurnHeld = 0;

  private readonly resources: Resources;
  private readonly seed: number;

  constructor(resources: Resources, seed: number) {
    this.resources = resources;
    this.seed = seed;
    const random = new Random(seed);
    this.battle = new Battle(random);
    this.deck = new Deck(starterDeck(), random);
    this.deck.drawHand();
  }

  update({ input, scenes, tick }: SceneContext): void {
    if (this.focus.kind === 'over') {
      // Новое зерно — от момента нажатия, как при старте игры.
      if (input.isPressed(Button.A) || input.isPressed(Button.Start)) scenes.switchTo(new BattleScene(this.resources, this.seed + tick));
      return;
    }
    if (this.updateEndTurn(input)) return;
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
      case 'bullet':
        return this.updateBullet(this.focus);
      case 'enemies':
        return this.updateEnemies(this.focus);
    }
  }

  /** Конец хода по удержанию Y — в любой момент, кроме полёта пули. Возвращает, закончился ли ход. */
  private updateEndTurn(input: Input): boolean {
    const busy = this.focus.kind === 'bullet' || this.focus.kind === 'enemies';
    const held = busy ? 0 : input.heldTicks(Button.Y);
    // После конца хода кнопку надо отпустить: дальнейшее удержание не считается.
    this.endTurnHeld = held <= END_TURN_HOLD_TICKS ? held : 0;
    if (held !== END_TURN_HOLD_TICKS) return false;
    this.endTurn();
    return true;
  }

  /**
   * Рука уходит в сброс; враги, пережившие ход в опасной зоне, добавляют страх; враги ходят;
   * когда дошли — новый ход. Страх на пределе — поражение, враги уже не ходят. Последние
   * враги ушли, добавив страх, а предел не достигнут — победа.
   */
  private endTurn(): void {
    this.deck.discardHand();
    this.endTurnHeld = 0;
    this.battle.applyFear();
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
    if (!this.battle.canAfford(card.cost)) return;
    if (card.kind === 'move') {
      const cells = this.battle.moveTargets(card.range);
      if (cells.length === 0) return;
      const ship = this.battle.ship;
      const up = stepTarget(cells, ship, 'up');
      this.focus = { kind: 'move', cells, target: up === ship ? cells[0]! : up };
    } else {
      const cells = this.battle.lineOfFire();
      // Корабль в верхнем ряду: стрелять некуда.
      if (cells.length === 0) return;
      this.focus = { kind: 'aim', cells, damage: card.damage };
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
    for (const [button, direction] of DIRECTIONS) {
      if (input.isRepeated(button)) focus.target = stepTarget(focus.cells, focus.target, direction);
    }
    if (input.isPressed(Button.A)) {
      this.battle.ship = focus.target;
      this.playSelected();
      this.focus = { kind: 'hand' };
    }
  }

  private updateAim(input: Input, focus: FocusOf<'aim'>): void {
    if (input.isPressed(Button.B)) {
      this.focus = { kind: 'hand' };
      return;
    }
    if (!input.isPressed(Button.A)) return;

    const target = focus.cells[focus.cells.length - 1]!;
    const hitsEnemy = this.battle.enemyAt(target) !== undefined;
    const ship = this.battle.ship;
    this.focus = {
      kind: 'bullet',
      x: cellX(ship.column) + (CELL_SIZE - BULLET_WIDTH) / 2,
      y: cellY(ship.row),
      // Мимо врагов пуля улетает за верхний край поля.
      stopY: hitsEnemy ? cellY(target.row) + CELL_SIZE - ENEMY_BOTTOM_INSET : FIELD_Y - BULLET_HEIGHT,
      target,
      damage: focus.damage,
    };
    this.playSelected();
  }

  private updateBullet(focus: FocusOf<'bullet'>): void {
    focus.y -= BULLET_SPEED;
    if (focus.y > focus.stopY) return;
    this.battle.hit(focus.target, focus.damage);
    this.focus = { kind: 'hand' };
    this.checkOver();
  }

  /** Бой окончен — показать итог. Возвращает, окончен ли. */
  private checkOver(): boolean {
    if (this.battle.isLost) this.focus = { kind: 'over', result: 'lost' };
    else if (this.battle.isWon) this.focus = { kind: 'over', result: 'won' };
    else return false;
    return true;
  }

  /** Выбранная карта уходит в сброс. */
  private playSelected(): void {
    const card = this.deck.play(this.selected);
    this.battle.spendActions(card.cost);
    this.selected = Math.max(0, Math.min(this.selected, this.deck.hand.length - 1));
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BACKGROUND);
    const focus = this.focus;
    drawField(screen, {
      ship: this.battle.ship,
      enemies: this.battle.enemies.map((enemy) => this.enemyView(enemy)),
      highlight: this.highlight(),
      cursor: focus.kind === 'inspect' ? focus.cell : null,
      // Пуля видна только над полем: улетая за край, она не рисуется поверх рамки.
      bullet: focus.kind === 'bullet' && focus.y >= FIELD_Y ? { x: focus.x, y: focus.y } : null,
    });
    drawEndTurn(screen, this.endTurnHeld / END_TURN_HOLD_TICKS);
    drawMeter(screen, MOVES_Y, 'MOVES', ACTIONS_PER_TURN - this.battle.actionsLeft, ACTIONS_PER_TURN, HOLD_BAR_FILL);
    drawMeter(screen, FEAR_Y, 'FEAR', this.battle.fear, FEAR_LIMIT, FEAR_FILL);
    const handless = focus.kind === 'bullet' || focus.kind === 'inspect' || focus.kind === 'pile' || this.deck.hand.length === 0;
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
    if (focus.kind === 'over') drawResult(screen, focus.result);
  }

  /** Блок описания: враг под курсором осмотра или карта под курсором в руке. */
  private info(selected: number | null): InfoText | null {
    if (this.focus.kind === 'inspect') {
      const enemy = this.battle.enemyAt(this.focus.cell);
      return enemy ? enemyInfo(enemy) : null;
    }
    const card = selected === null ? undefined : this.deck.hand[selected];
    return card ? cardInfo(card) : null;
  }

  private enemyView(enemy: Enemy): EnemyView {
    return { ...this.enemyPosition(enemy), fear: isInDanger(enemy) ? enemy.fear : null };
  }

  /** Где рисовать врага: в его клетке или на пути к ней, пока враги ходят. */
  private enemyPosition(enemy: Enemy): Point {
    const to = { x: cellX(enemy.cell.column), y: cellY(enemy.cell.row) };
    const from = this.focus.kind === 'enemies' ? this.focus.from.get(enemy) : undefined;
    if (!from || this.focus.kind !== 'enemies') return to;
    const t = easeInOutQuad(this.focus.ticks / ENEMY_STEP_TICKS);
    return {
      x: Math.round(lerp(cellX(from.column), to.x, t)),
      y: Math.round(lerp(cellY(from.row), to.y, t)),
    };
  }

  private highlight(): FieldHighlight | null {
    switch (this.focus.kind) {
      case 'move':
        return { tone: 'move', cells: this.focus.cells, target: this.focus.target };
      case 'aim':
        return { tone: 'fire', cells: this.focus.cells, target: this.focus.cells[this.focus.cells.length - 1]! };
      default:
        return null;
    }
  }
}

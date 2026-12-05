import {
  blink,
  easeInOutQuad,
  easeInQuad,
  lerp,
  Tween,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import type { Point } from 'age';
import { HeroCounters } from '../hud/heroCounters.ts';
import { slotCenter } from '../hud/inventoryPanel.ts';
import { drawLeftSidebar } from '../hud/leftSidebar.ts';
import { DOOR_CENTER, drawGoldCounterOnTop, drawRightSidebar, PORTRAIT_CENTER } from '../hud/rightSidebar.ts';
import type { ItemType } from '../items/items.ts';
import { BACKGROUND } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { goToDefeat, goToNextRoom } from '../run/rooms.ts';
import type { Run } from '../run/run.ts';
import { REQUIRED_MOVES } from './board.ts';
import { cellCenter, drawBoard, KILL_POP_TICKS, type BoardViewState, type KillPop } from './boardView.ts';
import { cellHint } from './cellHint.ts';
import { Dungeon } from './dungeon.ts';
import { DungeonCursor } from './dungeonInput.ts';
import { RoomClearedOverlay } from './roomCleared.ts';

const APPEAR_TICKS = 42;
const MOVE_TICKS = 27;
/** Сколько мигает герой после удара, который он пережил. */
const HIT_TICKS = 36;
/** Сколько мигает погибший герой, прежде чем появится экран конца игры. */
const DEATH_TICKS = 72;
/** Сколько трясётся только что открывшаяся дверь. */
const DOOR_OPENING_TICKS = 36;
const EXIT_TICKS = 36;
/** Пауза после того, как в комнате не осталось врагов и предметов, перед надписью о зачистке. */
const CLEAR_SETTLE_TICKS = 42;
const THROW_TICKS = 33;
const BLINK_PERIOD = 4;

/** Герой идёт из `from` в `to`; что случится, когда он дойдёт, — `arrive`. */
interface Walk {
  readonly from: Point;
  readonly to: Point;
  readonly progress: Tween;
  readonly arrive: (scenes: SceneContext['scenes']) => void;
}

/** Предмет летит из слота в клетку врага и сработает, когда долетит. */
interface Throw {
  readonly slot: number;
  readonly item: ItemType;
  readonly target: number;
  readonly from: Point;
  readonly progress: Tween;
}

/** Что было до действия — чтобы показать, что изменилось. */
interface Snapshot {
  readonly health: number;
  readonly gold: number;
  readonly isExitOpen: boolean;
}

/**
 * Бой. Сцена держит то, что длится во времени: ход героя, полёт предмета, мигание, зачистку —
 * и показывает, что изменилось после хода или предмета. Куда смотрит курсор — `DungeonCursor`
 * (dungeonInput.ts), как рисуется поле — `drawBoard` (boardView.ts), правила — `Dungeon`.
 */
export class DungeonScene implements Scene {
  private readonly dungeon: Dungeon;
  private readonly cursor: DungeonCursor;
  private readonly counters: HeroCounters;
  private ticks = 0;
  private walk: Walk | null = null;
  private throw: Throw | null = null;
  /** Тиков осталось мигать герою: после удара или перед концом игры. */
  private flashTicks = 0;
  private doorOpeningTicks = 0;
  private readonly killPops: KillPop[] = [];
  /**
   * Комната зачищена: сначала пауза `settleTicks`, потом надпись с наградой, после неё — переход
   * в следующую комнату. null — комната ещё не зачищена.
   */
  private clearing: { settleTicks: number; overlay: RoomClearedOverlay | null } | null = null;

  constructor(
    private readonly resources: Resources,
    private readonly run: Run,
  ) {
    this.dungeon = new Dungeon(run);
    this.counters = new HeroCounters(run.hero);
    this.cursor = new DungeonCursor(this.dungeon, {
      enterRow: (row) => this.enterRow(row),
      leaveThroughDoor: () => this.startWalk(DOOR_CENTER, EXIT_TICKS, (scenes) => this.leave(scenes)),
      applyItem: (slot, target) => this.applyItem(slot, target),
      throwItem: (slot, target) => this.startThrow(slot, target),
    });
  }

  update({ input, scenes }: SceneContext): void {
    this.ticks++;
    if (this.flashTicks > 0) this.flashTicks--;
    if (this.doorOpeningTicks > 0) this.doorOpeningTicks--;
    this.counters.update();
    this.updateKillPops();

    if (this.walk) {
      this.walk.progress.update();
      if (this.walk.progress.isDone) {
        const { arrive } = this.walk;
        this.walk = null;
        arrive(scenes);
      }
      return;
    }

    if (this.throw) {
      this.throw.progress.update();
      if (this.throw.progress.isDone) {
        const { slot, target } = this.throw;
        this.throw = null;
        this.applyItem(slot, target);
      }
      return;
    }

    if (this.dungeon.hero.isDead) {
      if (this.flashTicks === 0) goToDefeat(scenes, this.resources, this.run);
      return;
    }

    if (this.clearing) {
      this.updateClearing(this.clearing, scenes);
      return;
    }

    this.cursor.handle(input);
  }

  draw(screen: FrameBuffer): void {
    screen.clear(BACKGROUND);
    this.drawLeftSidebar(screen);
    const { board } = this.dungeon;
    drawRightSidebar(
      screen,
      this.dungeon.hero,
      this.counters,
      {
        level: this.run.level,
        moves: board.moves,
        requiredMoves: REQUIRED_MOVES,
        // Смертельный ход мог открыть дверь, но уйти в неё погибший уже не может.
        isOpen: board.isExitOpen && !this.dungeon.hero.isDead,
        isSelected: this.canChoose() && this.cursor.focus.kind === 'door',
        openingTicks: this.doorOpeningTicks,
        tick: this.ticks,
      },
      this.resources,
    );
    drawBoard(screen, this.boardViewState(), this.resources);
    if (this.clearing?.overlay) {
      this.clearing.overlay.draw(screen, this.resources.icons.coin);
      drawGoldCounterOnTop(screen, this.counters.gold, this.resources);
    }
    this.counters.drawFlying(screen, this.resources);
  }

  /** Игрок может выбирать: герой стоит и жив, ничего не летит, комната не зачищена. */
  private canChoose(): boolean {
    return this.walk === null && this.throw === null && !this.dungeon.hero.isDead && this.clearing === null;
  }

  private isChoosingRow(): boolean {
    return this.canChoose() && this.cursor.focus.kind === 'board' && this.dungeon.board.hasFreeCells();
  }

  private enterRow(row: number): void {
    const destination = this.dungeon.pickEntryCell(row);
    if (destination === undefined) return;
    const ticks = this.dungeon.board.playerIndex === null ? APPEAR_TICKS : MOVE_TICKS;
    this.startWalk(cellCenter(destination), ticks, () => this.arrive(destination));
  }

  private startWalk(to: Point, ticks: number, arrive: Walk['arrive']): void {
    const { playerIndex } = this.dungeon.board;
    this.walk = {
      from: playerIndex === null ? PORTRAIT_CENTER : cellCenter(playerIndex),
      to,
      progress: new Tween(0, 1, ticks, easeInOutQuad),
      arrive,
    };
  }

  private arrive(destination: number): void {
    const before = this.snapshot();
    this.dungeon.enterCell(destination);
    this.react(before, cellCenter(destination));
  }

  /**
   * Уйти из комнаты: с последнего уровня — победа, иначе следующий уровень; герой, золото и
   * генератор переходят в него.
   */
  private leave(scenes: SceneContext['scenes']): void {
    goToNextRoom(scenes, this.resources, this.run);
  }

  private startThrow(slot: number, target: number): void {
    const item = this.dungeon.hero.itemAt(slot);
    if (item === null) return;
    this.throw = { slot, item, target, from: slotCenter(slot), progress: new Tween(0, 1, THROW_TICKS, easeInQuad) };
  }

  /** Предмет сработал: убитые враги показывают череп, остальное — как после хода. */
  private applyItem(slot: number, target?: number): void {
    const before = this.snapshot();
    const killed = this.dungeon.useItem(slot, target);
    if (killed === null) return;
    for (const cell of killed) this.killPops.push({ cell, ticks: KILL_POP_TICKS });
    this.react(before, slotCenter(slot));
  }

  private snapshot(): Snapshot {
    const { hero, board } = this.dungeon;
    return { health: hero.health, gold: hero.gold, isExitOpen: board.isExitOpen };
  }

  /**
   * Показать, что изменилось после хода или предмета. Золото и лечение прилетают иконками из
   * `origin`, урон бьёт по счётчику сразу. Дальше — дверь, удар или смерть, зачистка.
   */
  private react(before: Snapshot, origin: Point): void {
    const { hero, board } = this.dungeon;
    if (!before.isExitOpen && board.isExitOpen) this.doorOpeningTicks = DOOR_OPENING_TICKS;
    const { health, gold } = this.counters;
    if (hero.gold > before.gold) gold.launch(origin, hero.gold - before.gold);
    if (hero.health > before.health) health.launch(origin, hero.health - before.health);
    else health.change(hero.health - before.health);
    if (hero.isDead) this.flashTicks = DEATH_TICKS;
    else if (hero.health < before.health) this.flashTicks = HIT_TICKS;
    if (!hero.isDead && this.dungeon.isCleared) {
      this.clearing = { settleTicks: CLEAR_SETTLE_TICKS, overlay: null };
    }
    this.cursor.keepOnFreeRow();
  }

  /**
   * Зачистка, как в прототипе: пауза, награда и надпись, монеты летят к счётчику, потом герой
   * сам уходит в следующую комнату — даже если дверь ещё закрыта.
   */
  private updateClearing(clearing: NonNullable<DungeonScene['clearing']>, scenes: SceneContext['scenes']): void {
    if (!clearing.overlay) {
      clearing.settleTicks--;
      if (clearing.settleTicks <= 0) clearing.overlay = new RoomClearedOverlay(this.dungeon.rewardClear());
      return;
    }
    const { overlay } = clearing;
    overlay.update();
    if (overlay.isLaunchingCoins) this.counters.gold.launch(overlay.coinCenter, overlay.reward);
    if (overlay.isDone) this.leave(scenes);
  }

  private updateKillPops(): void {
    for (const pop of this.killPops) pop.ticks--;
    for (let index = this.killPops.length - 1; index >= 0; index--) {
      if (this.killPops[index]!.ticks <= 0) this.killPops.splice(index, 1);
    }
  }

  private drawLeftSidebar(screen: FrameBuffer): void {
    const { focus } = this.cursor;
    const canChoose = this.canChoose();
    drawLeftSidebar(
      screen,
      this.run,
      {
        focusedSlot: canChoose && focus.kind === 'inventory' ? focus.slot : null,
        aimingSlot: this.cursor.aimingSlot,
        hiddenSlots: new Set(this.throw ? [this.throw.slot] : []),
        canUse: (slot) => {
          const item = this.dungeon.hero.itemAt(slot);
          return item !== null && this.dungeon.canUseItem(item);
        },
      },
      this.resources,
      { slots: this.run.mouth, glow: null, focusedSlot: canChoose && focus.kind === 'mouth' ? focus.slot : null },
      this.isChoosingRow() ? cellHint(this.dungeon, this.cursor.selectedCell) : null,
    );
  }

  /** Снимок для `drawBoard`: что выбирает курсор, где герой, что летит. */
  private boardViewState(): BoardViewState {
    const { focus } = this.cursor;
    const canChoose = this.canChoose();
    let aim: BoardViewState['aim'] = null;
    if (canChoose && focus.kind === 'aimRow') aim = { kind: 'row', row: focus.row };
    else if (canChoose && focus.kind === 'aimEnemy') aim = { kind: 'enemy', cell: focus.cell };

    return {
      dungeon: this.dungeon,
      ticks: this.ticks,
      choosing: this.isChoosingRow() ? { row: this.cursor.selectedRow, cell: this.cursor.selectedCell } : null,
      aim,
      hero: this.heroView(),
      killPops: this.killPops,
      flight: this.throw && {
        item: this.throw.item,
        from: this.throw.from,
        to: cellCenter(this.throw.target),
        progress: this.throw.progress.value,
      },
    };
  }

  /** Где герой: идёт — между точками хода, стоит — в своей клетке; до первого хода его нет. */
  private heroView(): BoardViewState['hero'] {
    const isVisible = this.flashTicks === 0 || blink(this.flashTicks, BLINK_PERIOD);
    if (this.walk) {
      const { from, to, progress } = this.walk;
      return { center: { x: lerp(from.x, to.x, progress.value), y: lerp(from.y, to.y, progress.value) }, isVisible };
    }
    const { playerIndex } = this.dungeon.board;
    return playerIndex === null ? null : { center: cellCenter(playerIndex), isVisible };
  }
}

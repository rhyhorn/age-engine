import {
  Button,
  SCREEN_HEIGHT,
  CounterEffect,
  drawCounter,
  drawText,
  drawTextRight,
  measureText,
  easeInOutQuad,
  slideLeft,
  SpriteFlights,
  type CounterStyle,
  type FrameBuffer,
  type Scene,
  type SceneContext,
  type SoundPlayer,
  type Sprite,
  type TextSpan,
} from 'age';
import { CoinChime } from './CoinChime.ts';
import { pressButton } from '../../audio/pressButton.ts';
import { ReelRattle } from './ReelRattle.ts';
import type { Run } from '../../rules/Run.ts';
import { STAGE_SPINS } from '../../rules/savedGame.ts';
import { REEL_COUNT, type Cell, type CellPosition, type Payout, type SlotMachine } from '../../rules/SlotMachine.ts';
import type { SymbolId } from '../../entities/symbols/definition.ts';
import { SYMBOLS, waterRows } from '../../entities/symbols/symbols.ts';
import { BUTTON_OFF_TEXT, COINS, COINS_GAIN, COINS_LOSS, COINS_ZERO, HINT, TEXT_SPINS } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { ArtifactChoice } from './ArtifactChoice.ts';
import { drawArtifacts, nicheCenter } from '../../ui/artifactColumn.ts';
import { BonusGlow } from './BonusGlow.ts';
import { drawCabinet, drawColumns, drawReelBackgrounds, drawMachineButton } from '../../ui/cabinet.ts';
import { InventoryPanel } from '../../ui/InventoryPanel.ts';
import {
  CELL_HEIGHT,
  cellCenter,
  COIN_ICON,
  COIN_TEXT,
  HINT_RIGHT,
  HINT_Y,
  INVENTORY_TARGET,
  MENU_HINT_Y,
  reelX,
  SPINS_TEXT,
} from '../../ui/layout.ts';
import { markup } from '../../ui/markup.ts';
import { OfferPanel } from './OfferPanel.ts';
import { Outlines } from './outline.ts';
import { PauseMenu } from '../../ui/PauseMenu.ts';
import { MenuShade } from '../../ui/MenuShade.ts';
import { BLANK, Removals, type RemovalCause } from './Removals.ts';
import { ReelShifts } from './ReelShifts.ts';
import { drawResult, RESULT_CENTER, type ResultMessage } from '../../ui/ResultPanel.ts';
import { ReelSpin } from './ReelSpin.ts';
import { ShiftCounter } from '../../ui/ShiftCounter.ts';
import { SkyGaze } from './SkyGaze.ts';
import { LABEL_Y, SkipHold } from './SkipHold.ts';
import { drawSinkingArrows, Sinking } from './Sinking.ts';
import { idleSprite } from '../../entities/symbols/symbolSprites.ts';
import { drawVictimMarks } from './victimMarks.ts';
import { drawSky } from './sky.ts';
import { drawWater } from './water.ts';
import { MapScene } from '../map/MapScene.ts';

const PAYOUT_INTERVAL = 8;
/** После выплаты с прибавкой подсчёт задерживается, чтобы подсветку успели заметить. */
const BONUS_PAYOUT_INTERVAL = 28;
const TAKE_TICKS = 24;
/** Забранный символ летит к тому, кто его забрал. */
const CONSUME_TICKS = 18;
const LEAVE_TICKS = 40;
/** Отступ прогноза выплаты от счётчика монет. */
const PREVIEW_GAP = 6;
/** Под число монет всегда отведено столько цифр, чтобы текст справа не прыгал. */
const COIN_DIGITS = 3;

/** Подсказки под выбором символа: слева «пропустить», справа «заменить». */
const SKIP_HINT_CENTER = 102;
const REROLL_HINT_X = 176;

const COUNTER_STYLE: CounterStyle = { color: COINS, flash: { gain: COINS_GAIN, loss: COINS_LOSS } };

interface StageOutcome extends ResultMessage {
  readonly passed: boolean;
}

/** Точка карты: несколько пусков, за которые нужно набрать её сумму. */
export class MachineScene implements Scene {
  private readonly resources: Resources;
  private readonly run: Run;
  private readonly machine: SlotMachine;
  private readonly target: number;
  private readonly counter: CounterEffect;
  private readonly coinChime: CoinChime;
  private readonly reelRattle: ReelRattle;
  /** Прокрутка барабанов; пусто, когда они стоят. */
  private spins: ReelSpin[] = [];
  /** Выплаты, которые ещё не показаны: монеты вылетают из клеток по очереди, когда барабаны встанут. */
  private payouts: Payout[] = [];
  private payoutDelay = 0;
  /** Погружение символов между нажатием A и выплатами. */
  private sinking: Sinking | null = null;
  /** Поле, каким его посчитали. Меняется вслед за показанными выплатами, а в автомате уже изменилось. */
  private counted: Cell[][] = [];
  private readonly bonusGlow = new BonusGlow();
  /** Перестановка барабанов между остановкой и подсчётом. */
  private readonly shifts = new ReelShifts();
  private readonly shiftCounter: ShiftCounter;
  /** Открытый выбор символа: появляется, когда долетят монеты. */
  private offer: OfferPanel | null = null;
  /** Открытый выбор символа, от которого игрок избавляется, — награда за точку. */
  private removal: InventoryPanel | null = null;
  /** Открытый выбор артефакта — последнее, что даёт точка. */
  private artifactChoice: ArtifactChoice | null = null;
  private readonly skipHold = new SkipHold();
  /** Выбранный символ летит в инвентарь, убранный — тонет в реке, артефакт встаёт в колонну. */
  private readonly taken = new SpriteFlights<'inventory' | 'river' | 'column'>();
  /** Символы, которые забирает сосед; ключ — номер клетки. */
  private readonly consumed = new SpriteFlights<number>();
  /** Символы, которые пропадают на своём месте: по анимации видно, кто их убрал. */
  private readonly removals = new Removals();
  private readonly skyGaze = new SkyGaze();
  private readonly outlines = new Outlines();
  /** Открытый инвентарь; пока он открыт, автомат стоит на паузе. */
  private inventory: InventoryPanel | null = null;
  /** Меню паузы; под ним автомат тоже стоит. */
  private pause: PauseMenu | null = null;
  private readonly shade = new MenuShade();
  /** Итог точки, когда пуски кончились и символ выбран. */
  private outcome: StageOutcome | null = null;

  /** `run` — партия, в которой игрок уже зашёл в точку карты. */
  constructor(resources: Resources, run: Run) {
    this.resources = resources;
    this.run = run;
    const { machine, node } = run.stage!;
    this.machine = machine;
    this.target = node.target;
    const { coin, sounds } = resources;
    this.coinChime = new CoinChime(sounds.coin);
    this.reelRattle = new ReelRattle(sounds);
    this.shiftCounter = new ShiftCounter(resources.shiftIcon, run.shifts);
    this.counter = new CounterEffect(this.machine.coins, {
      x: COIN_ICON.x + coin.width / 2,
      y: COIN_ICON.y + coin.height / 2,
    });
  }

  private get isReady(): boolean {
    const { spins, payouts, machine } = this;
    return (
      spins.length === 0 &&
      payouts.length === 0 &&
      !machine.offer &&
      !machine.isArranging &&
      machine.spins < STAGE_SPINS
    );
  }

  update(ctx: SceneContext): void {
    const { input, save, audio } = ctx;
    if (this.pause) {
      this.pause.update(input);
      return;
    }
    if (this.inventory) {
      if (input.isPressed(Button.B) || input.isPressed(Button.X)) this.inventory = null;
      else this.inventory.update(input);
      return;
    }
    if (input.isPressed(Button.X)) {
      this.inventory = new InventoryPanel(this.run);
      return;
    }
    if (input.isPressed(Button.Start)) {
      this.pause = this.createPauseMenu(ctx);
      return;
    }
    this.counter.update();
    this.coinChime.update(audio, this.counter.landed);
    this.shiftCounter.update(this.shownShifts);
    this.taken.update();
    this.consumed.update();
    this.removals.update();
    this.skyGaze.update(this.spins.length > 0 ? null : this.machine.field);
    this.outlines.update();
    this.bonusGlow.update();
    if (this.outcome) {
      if (pressButton(ctx, this.resources.sounds)) this.finish(ctx, this.outcome);
      return;
    }
    if (this.offer) {
      this.offer.update(input);
      if (this.offer.isRolling) return;
      if (input.isPressed(Button.Y) && this.run.canReroll) {
        this.run.reroll();
        this.offer.replace(this.machine.offer!);
        save.write(this.run.state);
      } else if (pressButton(ctx, this.resources.sounds)) {
        this.takeSymbol(this.offer);
        save.write(this.run.state);
      } else if (this.skipHold.update(input)) {
        this.machine.skipOffer();
        this.closeOffer();
        save.write(this.run.state);
      }
      return;
    }
    if (this.removal) {
      this.removal.update(input);
      const isRemoved = pressButton(ctx, this.resources.sounds);
      if (isRemoved) this.removeSymbol(this.removal);
      if (isRemoved || this.skipHold.update(input)) {
        this.closeOffer();
        save.write(this.run.state);
      }
      return;
    }
    if (this.artifactChoice) {
      this.artifactChoice.update(input);
      if (pressButton(ctx, this.resources.sounds)) {
        this.takeArtifact(this.artifactChoice);
        save.write(this.run.state);
      }
      return;
    }
    if (this.isReady && pressButton(ctx, this.resources.sounds)) {
      this.startSpin();
      save.write(this.run.state);
    }
    this.updateSpins(audio);
    this.updateArranging(ctx);
    this.updateSinking();
    this.updatePayouts();
    this.updateOffer();
  }

  /** Сдвиги на счётчике: принесённые символами появятся, когда до них дойдёт подсчёт. */
  private get shownShifts(): number {
    if (this.isArranging) return this.run.shiftsLeft;
    return this.run.shifts - this.payouts.reduce((sum, { shifts }) => sum + shifts, 0);
  }

  private get isArranging(): boolean {
    return this.spins.length === 0 && this.machine.isArranging;
  }

  /** Барабаны встали: игрок проворачивает их и считает по A. Если проворачивать нечем, счёт сразу. */
  private updateArranging(ctx: SceneContext): void {
    const { input, save, audio } = ctx;
    if (!this.isArranging) return;
    if (this.run.canArrange && !pressButton(ctx, this.resources.sounds)) {
      if (this.shifts.update(input, this.run)) this.reelRattle.click(audio);
      return;
    }
    this.startSinking();
    this.counted = this.machine.sunkField.map((cells) => [...cells]);
    this.payouts = this.run.count();
    this.payoutDelay = PAYOUT_INTERVAL;
    if (this.payouts.length === 0) this.launchBurntOut();
    save.write(this.run.state);
  }

  private startSinking(): void {
    const { field, sunkRows, sinking } = this.machine;
    if (sinking.length === 0) return;
    this.sinking = new Sinking(field, sunkRows, sinking);
    for (const symbol of sinking) this.bonusGlow.launch(symbol, symbol.causes);
  }

  private updateSinking(): void {
    this.sinking?.update();
    if (this.sinking?.isDone) this.sinking = null;
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    const menu = this.pause ?? this.inventory;
    if (menu) {
      this.shade.draw(screen, this.resources, (image) => this.drawMachine(image, tick));
      menu.draw(screen, this.resources, tick);
      return;
    }
    this.shade.clear();
    this.drawMachine(screen, tick);
    if (this.outcome) drawResult(screen, this.outcome);
    this.offer?.draw(screen, this.resources, tick);
    this.removal?.draw(screen, this.resources, tick);
    this.artifactChoice?.draw(screen, this.resources, tick);
    if (this.offer) this.drawOfferHints(screen);
    if (this.removal) this.skipHold.draw(screen, this.resources);
    this.consumed.draw(screen);
    this.counter.drawFlying(screen, this.resources.coin);
    this.shiftCounter.drawFlying(screen);
    this.taken.draw(screen);
  }

  /** Под выбором символа — «пропустить» и «заменить»; без сдвигов замена погашена. */
  private drawOfferHints(screen: FrameBuffer): void {
    const { hints } = this.resources;
    this.skipHold.draw(screen, this.resources, SKIP_HINT_CENTER);
    const { canReroll } = this.run;
    const label = canReroll ? hints.reroll : hints.rerollOff;
    // Значок сдвига выше букв, поэтому строка начинается раньше.
    drawText(screen, REROLL_HINT_X, LABEL_Y - 1, label, canReroll ? HINT : BUTTON_OFF_TEXT);
  }

  /** Автомат без того, что открывается поверх поля. */
  private drawMachine(screen: FrameBuffer, tick: number): void {
    const { symbols, coin, hints } = this.resources;
    drawReelBackgrounds(screen);
    drawSky(screen, tick);
    drawWater(screen, waterRows(this.run.rules), tick);
    this.bonusGlow.draw(screen);
    const field = this.payouts.length > 0 ? this.counted : this.machine.field;
    const wellPlaced = this.isArranging ? this.machine.wellPlaced : [];
    this.machine.reels.forEach((_, reel) => {
      const spin = this.spins[reel];
      if (spin) {
        spin.draw(screen, reelX(reel), symbols.still);
        return;
      }
      const spriteOf = (symbol: SymbolId, row: number): Sprite => {
        if (this.removals.covers({ reel, row })) return BLANK;
        const awake = row === 0 ? this.skyGaze.sprite(symbols, symbol, reel) : null;
        const sprite = awake ?? idleSprite(symbols, symbol, row * REEL_COUNT + reel, tick);
        const place = wellPlaced.find((cell) => cell.reel === reel && cell.row === row);
        return place ? this.outlines.sprite(sprite, place.gain) : sprite;
      };
      if (this.sinking) this.sinking.drawReel(screen, reel, spriteOf);
      else this.shifts.drawReel(screen, reel, field[reel]!, spriteOf);
    });
    this.removals.draw(screen);
    drawCabinet(screen, this.resources.bones);
    drawColumns(screen, this.resources.columns, tick);
    const { artifacts } = this.run;
    // Новый артефакт ещё летит к своей нише.
    const standing = this.taken.isFlyingTo('column') ? artifacts.slice(0, -1) : artifacts;
    drawArtifacts(screen, this.resources.artifacts, standing);
    this.drawButton(screen);
    const isCovered = this.inventory !== null || this.pause !== null;
    if (!isCovered) {
      drawTextRight(screen, HINT_RIGHT, HINT_Y, hints.openInventory, HINT);
      drawTextRight(screen, HINT_RIGHT, MENU_HINT_Y, hints.menu, HINT);
    }
    screen.drawSprite(coin, COIN_ICON.x, COIN_ICON.y);
    const coinsText = [...padCoins(this.counter.shown), { text: ' / ' }, ...padCoins(this.target)];
    drawCounter(screen, COIN_TEXT.x, COIN_TEXT.y, this.counter, COUNTER_STYLE, coinsText);
    drawText(screen, SPINS_TEXT.x, SPINS_TEXT.y, `SPINS ${this.machine.spins}/${STAGE_SPINS}`, TEXT_SPINS);
    this.drawShiftInfo(screen, coinsText, isCovered, tick);
  }

  /** Сколько осталось сдвигов; пока барабаны можно проворачивать — курсор и прогноз выплаты. */
  private drawShiftInfo(screen: FrameBuffer, coinsText: readonly TextSpan[], isCovered: boolean, tick: number): void {
    const isPreviewShown = this.isArranging && !isCovered;
    this.shiftCounter.draw(screen, isPreviewShown ? this.run.gainedShifts : 0);
    if (!isPreviewShown) return;
    // Что в могиле, до подсчёта неизвестно.
    const hasSurprise = this.machine.digsPreview > 0;
    const previewX = COIN_TEXT.x + measureText(coinsText).width + PREVIEW_GAP;
    drawText(screen, previewX, COIN_TEXT.y, `+${this.machine.preview}${hasSurprise ? '?' : ''}`, COINS_GAIN);
    if (!this.run.canArrange) return;
    drawSinkingArrows(screen, this.machine.sinking, tick);
    drawVictimMarks(screen, this.machine.victims, this.resources.victimMarks, tick);
    this.shifts.drawCursor(screen, this.run, tick);
  }

  private drawButton(screen: FrameBuffer): void {
    const { spin, spinOff, take, remove, count, toMap, newGame } = this.resources.buttonLabels;
    if (this.inventory || this.pause) drawMachineButton(screen, spinOff, false);
    else if (this.outcome) drawMachineButton(screen, this.outcome.passed ? toMap : newGame, true);
    else if (this.isArranging) drawMachineButton(screen, count, true);
    else if (this.offer || this.artifactChoice) drawMachineButton(screen, take, true);
    else if (this.removal) drawMachineButton(screen, remove, true);
    else drawMachineButton(screen, this.isReady ? spin : spinOff, this.isReady);
  }

  private createPauseMenu(ctx: SceneContext): PauseMenu {
    return new PauseMenu(this.run, {
      onContinue: () => {
        this.pause = null;
      },
      onNewGame: () => this.startNewRun(ctx),
    });
  }

  private startNewRun({ scenes, save }: SceneContext): void {
    save.clear();
    scenes.switchTo(MapScene.newRun(this.resources), slideLeft());
  }

  /** Пройденная точка уже отмечена в партии и сохранена — остаётся вернуться на карту. */
  private finish(ctx: SceneContext, outcome: StageOutcome): void {
    if (outcome.passed) ctx.scenes.switchTo(new MapScene(this.resources, this.run), slideLeft());
    else this.startNewRun(ctx);
  }

  private stageOutcome(passed: boolean): StageOutcome {
    const coins = `{coins:${this.machine.coins} of ${this.target} coins}`;
    return passed
      ? { passed, title: 'STOP CLEARED', note: markup(coins) }
      : { passed, title: 'OUT OF SPINS', note: markup(`${coins}. {loss:Run over}`) };
  }

  private startSpin(): void {
    const before = this.machine.field;
    this.machine.spin();
    this.shifts.resetCursor();
    this.spins = this.machine.reels.map((stop, reel) => new ReelSpin(reel, before[reel]!, stop));
    const symbols = this.machine.field.flat().filter((symbol) => symbol !== null);
    this.outlines.prepare(symbols, this.run.rules, this.resources.symbols);
  }

  private updateSpins(audio: SoundPlayer): void {
    if (this.spins.length === 0) return;
    for (const spin of this.spins) spin.update();
    this.reelRattle.update(audio, this.spins);
    if (this.spins.every((spin) => spin.isDone)) this.spins = [];
  }

  private updatePayouts(): void {
    if (this.spins.length > 0 || this.sinking || this.removals.isPlaying || this.payouts.length === 0) return;
    if (this.payoutDelay > 0) {
      this.payoutDelay--;
      return;
    }
    const payout = this.payouts.shift()!;
    // Золото из могилы вылетает из неё самой, а не из могильщика.
    const found = payout.finds.reduce((sum, { coins }) => sum + coins, 0);
    this.counter.launch(cellCenter(payout.reel, payout.row), payout.amount - found);
    for (const { reel, row, coins } of payout.finds) this.counter.launch(cellCenter(reel, row), coins);
    this.shiftCounter.launchGain(cellCenter(payout.reel, payout.row), payout.shifts);
    const { hasBonus } = payout;
    if (hasBonus) this.bonusGlow.launch(payout, this.glowingNeighbours(payout));
    if (payout.taken.length > 0) this.launchConsumed(payout);
    if (this.leaves(payout)) this.launchLeaving(payout);
    this.launchRemovals(payout);
    this.settle(payout);
    if (this.payouts.length === 0) this.launchBurntOut();
    this.payoutDelay = hasBonus ? BONUS_PAYOUT_INTERVAL : PAYOUT_INTERVAL;
  }

  private leaves({ reel, row }: Payout): boolean {
    return SYMBOLS[this.counted[reel]![row]!].leaves === true;
  }

  /** Показать, что стало с символом и забранными соседями после выплаты: свеча короче, оболов нет, из могилы вышел призрак, у плакальщицы лежит обол. */
  private settle(payout: Payout): void {
    // Обол после своей выплаты остаётся на месте: его ещё заберёт могильщик.
    const isBurning = SYMBOLS[this.counted[payout.reel]![payout.row]!].burning !== undefined;
    const changed: CellPosition[] = [...payout.taken];
    if (isBurning || this.leaves(payout)) changed.push(payout);
    if (payout.placed) changed.push(payout.placed);
    changed.push(...payout.converted);
    for (const { reel, row } of changed) this.counted[reel]![row] = this.machine.field[reel]![row]!;
  }

  /** Оболы летят к могильщику; могилы и мотыльки пропадают на месте (`launchRemovals`). */
  private launchConsumed(payout: Payout): void {
    if (this.burnsNeighbours(payout)) return;
    for (const { reel, row } of payout.taken.filter((cell) => !includesCell(payout.digs, cell))) {
      this.consumed.launch({
        key: row * REEL_COUNT + reel,
        sprite: this.resources.symbols.still[this.counted[reel]![row]!],
        from: cellCenter(reel, row),
        to: cellCenter(payout.reel, payout.row),
        ticks: CONSUME_TICKS,
        easing: easeInOutQuad,
      });
    }
  }

  private burnsNeighbours({ reel, row }: Payout): boolean {
    return SYMBOLS[this.counted[reel]![row]!].burnsNeighbour !== undefined;
  }

  /** Соседи, которые вспыхнут от прибавки: на белой вспышке исчезновение было бы не разглядеть. */
  private glowingNeighbours(payout: Payout): CellPosition[] {
    const vanishing = [...payout.digs, ...payout.converted, ...(this.burnsNeighbours(payout) ? payout.taken : [])];
    if (payout.placed) vanishing.push(payout.placed);
    return payout.bonusFrom.filter((cell) => !includesCell(vanishing, cell));
  }

  /** Показать, как символ убирает соседей; вызывается до `settle`, пока они ещё на поле. */
  private launchRemovals(payout: Payout): void {
    for (const cell of payout.digs) this.launchRemoval('dug', cell, payout);
    if (this.burnsNeighbours(payout)) for (const cell of payout.taken) this.launchRemoval('burnt', cell, payout);
    // Превращать живых умеют двое: водоворот — в утопленников, жнец — в призраков.
    for (const cell of payout.converted) this.launchRemoval(cell.symbol === 'drowned' ? 'drowned' : 'slain', cell, payout);
    if (payout.placed) this.launchRemoval('replaced', payout.placed, payout);
    const isBurntOut = SYMBOLS[this.counted[payout.reel]![payout.row]!].burning?.next === null;
    if (isBurntOut && this.machine.field[payout.reel]![payout.row] === null) this.launchRemoval('burntOut', payout, null);
  }

  /** Свечи, которые догорели, ничего не принеся: своей выплаты у них нет, поэтому они гаснут в конце подсчёта. */
  private launchBurntOut(): void {
    this.counted.forEach((cells, reel) =>
      cells.forEach((symbol, row) => {
        if (symbol && this.machine.field[reel]![row] === null) this.launchRemoval('burntOut', { reel, row }, null);
      }),
    );
  }

  private launchRemoval(cause: RemovalCause, { reel, row }: CellPosition, culprit: CellPosition | null): void {
    const { still } = this.resources.symbols;
    const spriteOf = (symbol: Cell): Sprite | null => symbol && still[symbol];
    this.removals.launch({
      cause,
      cell: { reel, row },
      victim: spriteOf(this.counted[reel]![row]!),
      next: spriteOf(this.machine.field[reel]![row]!),
      culprit: culprit && { cell: culprit, sprite: still[this.counted[culprit.reel]![culprit.row]!] },
    });
  }

  /** Призрак улетает вверх за край экрана. */
  private launchLeaving({ reel, row }: Payout): void {
    const from = cellCenter(reel, row);
    this.consumed.launch({
      key: row * REEL_COUNT + reel,
      sprite: this.resources.symbols.still[this.counted[reel]![row]!],
      from,
      to: { x: from.x, y: -CELL_HEIGHT },
      ticks: LEAVE_TICKS,
      easing: easeInOutQuad,
    });
  }

  private updateOffer(): void {
    const isCounting = this.spins.length > 0 || this.sinking !== null || this.removals.isPlaying || this.payouts.length > 0 || this.counter.isFlying || this.shiftCounter.isFlying;
    if (isCounting) return;
    // Провал виден сразу после подсчёта последнего пуска: символ за него уже ни к чему.
    const { stageResult } = this.run;
    const isRewarding = stageResult === 'rewarding';
    if (stageResult === 'failed') this.outcome = this.stageOutcome(false);
    else if (this.machine.offer) {
      const title = isRewarding ? markup('{rare:RARE SYMBOL}') : 'ADD A SYMBOL';
      this.offer = new OfferPanel(title, this.machine.offer, this.run.rules);
    } else if (isRewarding) this.removal = new InventoryPanel(this.run, 'removal');
    else if (stageResult === 'choosingArtifact') this.artifactChoice = new ArtifactChoice(this.run.stage!.artifactOffer!);
  }

  private takeSymbol(offer: OfferPanel): void {
    this.machine.take(offer.selected);
    this.taken.launch({
      key: 'inventory',
      sprite: this.resources.symbols.still[offer.selected],
      from: offer.selectedCenter,
      to: INVENTORY_TARGET,
      ticks: TAKE_TICKS,
      easing: easeInOutQuad,
    });
    this.closeOffer();
  }

  private removeSymbol(removal: InventoryPanel): void {
    const symbol = removal.selectedSymbol;
    if (!symbol) return;
    this.run.removeSymbol(symbol);
    const from = removal.selectedCenter;
    this.taken.launch({
      key: 'river',
      sprite: this.resources.symbols.still[symbol],
      from,
      to: { x: from.x, y: SCREEN_HEIGHT + CELL_HEIGHT },
      ticks: TAKE_TICKS,
      easing: easeInOutQuad,
    });
  }

  /** Выбор сделан или пропущен; после последнего пуска — награда за точку, если её выбирают, и артефакт. */
  private closeOffer(): void {
    this.offer = null;
    this.removal = null;
    if (this.run.stageResult === 'rewarding') this.run.finishReward();
    else if (this.run.stageResult === 'passed') this.run.startReward();
    if (this.run.stageResult === 'passed') this.run.offerArtifacts();
    if (this.run.stageResult === 'passed') this.completeStop();
  }

  private takeArtifact(choice: ArtifactChoice): void {
    this.taken.launch({
      key: 'column',
      sprite: this.resources.artifacts[choice.selected],
      from: choice.selectedCenter,
      to: nicheCenter(this.run.artifacts.length),
      ticks: TAKE_TICKS,
      easing: easeInOutQuad,
    });
    this.run.takeArtifact(choice.selected);
    this.artifactChoice = null;
    this.completeStop();
  }

  /** Всё выбрано: показать итог и отметить точку пройденной. */
  private completeStop(): void {
    this.outcome = this.stageOutcome(true);
    const before = this.run.shifts;
    this.run.leave();
    this.shiftCounter.launchGain(RESULT_CENTER, this.run.shifts - before);
  }
}

function includesCell(cells: readonly CellPosition[], { reel, row }: CellPosition): boolean {
  return cells.some((cell) => cell.reel === reel && cell.row === row);
}

/** Число монет с тусклыми нулями впереди. */
function padCoins(coins: number): TextSpan[] {
  const digits = String(coins);
  return [{ text: '0'.repeat(Math.max(0, COIN_DIGITS - digits.length)), color: COINS_ZERO }, { text: digits }];
}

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
  type Sprite,
  type TextSpan,
} from 'age';
import type { Run } from '../machine/Run.ts';
import { STAGE_SPINS } from '../machine/savedGame.ts';
import { REEL_COUNT, type Cell, type CellPosition, type Payout, type SlotMachine } from '../machine/SlotMachine.ts';
import { SYMBOLS, waterRows, type SymbolId } from '../machine/symbols.ts';
import { COINS, COINS_GAIN, COINS_LOSS, COINS_ZERO, HINT, TEXT_SPINS } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { ArtifactChoice } from '../view/ArtifactChoice.ts';
import { drawArtifacts, nicheCenter } from '../view/artifactColumn.ts';
import { BonusGlow } from '../view/BonusGlow.ts';
import { drawCabinet, drawColumns, drawReelBackgrounds, drawMachineButton } from '../view/cabinet.ts';
import { InventoryPanel } from '../view/InventoryPanel.ts';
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
} from '../view/layout.ts';
import { markup } from '../view/markup.ts';
import { OfferPanel } from '../view/OfferPanel.ts';
import { PauseMenu } from '../view/PauseMenu.ts';
import { MenuShade } from '../view/MenuShade.ts';
import { ReelShifts } from '../view/ReelShifts.ts';
import { drawResult, RESULT_CENTER, type ResultMessage } from '../view/ResultPanel.ts';
import { ReelSpin } from '../view/ReelSpin.ts';
import { ShiftCounter } from '../view/ShiftCounter.ts';
import { SkipHold } from '../view/SkipHold.ts';
import { drawSinkingArrows, Sinking } from '../view/Sinking.ts';
import { idleSprite } from '../view/symbolSprites.ts';
import { drawConvertMarks } from '../view/convertMarks.ts';
import { drawSky } from '../view/sky.ts';
import { drawWater } from '../view/water.ts';
import { MapScene } from './MapScene.ts';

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
    const { coin } = resources;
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
    const { input, save } = ctx;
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
    this.shiftCounter.update(this.shownShifts);
    this.taken.update();
    this.consumed.update();
    this.bonusGlow.update();
    if (this.outcome) {
      if (input.isPressed(Button.A)) this.finish(ctx, this.outcome);
      return;
    }
    if (this.offer) {
      this.offer.update(input);
      if (input.isPressed(Button.A)) {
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
      const isRemoved = input.isPressed(Button.A);
      if (isRemoved) this.removeSymbol(this.removal);
      if (isRemoved || this.skipHold.update(input)) {
        this.closeOffer();
        save.write(this.run.state);
      }
      return;
    }
    if (this.artifactChoice) {
      this.artifactChoice.update(input);
      if (input.isPressed(Button.A)) {
        this.takeArtifact(this.artifactChoice);
        save.write(this.run.state);
      }
      return;
    }
    if (this.isReady && input.isPressed(Button.A)) {
      this.startSpin();
      save.write(this.run.state);
    }
    this.updateSpins();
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
  private updateArranging({ input, save }: SceneContext): void {
    if (!this.isArranging) return;
    if (this.run.canArrange && !input.isPressed(Button.A)) {
      this.shifts.update(input, this.run);
      return;
    }
    this.startSinking();
    this.counted = this.machine.sunkField.map((cells) => [...cells]);
    this.payouts = this.run.count();
    this.payoutDelay = PAYOUT_INTERVAL;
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
    if (this.offer || this.removal) this.skipHold.draw(screen, this.resources);
    this.consumed.draw(screen);
    this.counter.drawFlying(screen, this.resources.coin);
    this.shiftCounter.drawFlying(screen);
    this.taken.draw(screen);
  }

  /** Автомат без того, что открывается поверх поля. */
  private drawMachine(screen: FrameBuffer, tick: number): void {
    const { symbols, coin, hints } = this.resources;
    drawReelBackgrounds(screen);
    drawSky(screen, tick);
    drawWater(screen, waterRows(this.run.rules), tick);
    this.bonusGlow.draw(screen);
    const field = this.payouts.length > 0 ? this.counted : this.machine.field;
    this.machine.reels.forEach((_, reel) => {
      const spin = this.spins[reel];
      if (spin) {
        spin.draw(screen, reelX(reel), symbols.still);
        return;
      }
      const spriteOf = (symbol: SymbolId, row: number): Sprite =>
        idleSprite(symbols, symbol, row * REEL_COUNT + reel, tick);
      if (this.sinking) this.sinking.drawReel(screen, reel, spriteOf);
      else this.shifts.drawReel(screen, reel, field[reel]!, spriteOf);
    });
    drawCabinet(screen);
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
    drawConvertMarks(screen, this.machine.converting, this.resources.convertMarks, tick);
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
  }

  private updateSpins(): void {
    if (this.spins.length === 0) return;
    for (const spin of this.spins) spin.update();
    if (this.spins.every((spin) => spin.isDone)) this.spins = [];
  }

  private updatePayouts(): void {
    if (this.spins.length > 0 || this.sinking || this.payouts.length === 0) return;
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
    if (hasBonus) this.bonusGlow.launch(payout, payout.bonusFrom);
    if (payout.taken.length > 0) this.launchConsumed(payout);
    if (this.leaves(payout)) this.launchLeaving(payout);
    this.settle(payout);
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

  private launchConsumed(payout: Payout): void {
    const isDug = (cell: CellPosition): boolean =>
      payout.digs.some(({ reel, row }) => reel === cell.reel && row === cell.row);
    for (const { reel, row } of payout.taken.filter((cell) => !isDug(cell))) {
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
    const isCounting = this.spins.length > 0 || this.sinking !== null || this.payouts.length > 0 || this.counter.isFlying || this.shiftCounter.isFlying;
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

/** Число монет с тусклыми нулями впереди. */
function padCoins(coins: number): TextSpan[] {
  const digits = String(coins);
  return [{ text: '0'.repeat(Math.max(0, COIN_DIGITS - digits.length)), color: COINS_ZERO }, { text: digits }];
}

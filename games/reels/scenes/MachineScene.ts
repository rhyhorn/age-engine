import {
  Button,
  CounterEffect,
  drawCounter,
  drawTextRight,
  easeInOutQuad,
  slideLeft,
  Random,
  randomSeed,
  SpriteFlights,
  type CounterStyle,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import type { SavedGame } from '../machine/savedGame.ts';
import { REEL_COUNT, SlotMachine, type Payout } from '../machine/SlotMachine.ts';
import { COINS, COINS_GAIN, COINS_LOSS, HINT } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { BonusGlow } from '../view/BonusGlow.ts';
import { drawCabinet, drawReelBackgrounds, drawMachineButton } from '../view/cabinet.ts';
import { InventoryPanel } from '../view/InventoryPanel.ts';
import { cellCenter, COIN_ICON, COIN_TEXT, HINT_RIGHT, HINT_Y, INVENTORY_TARGET, MENU_HINT_Y, reelX } from '../view/layout.ts';
import { OfferPanel } from '../view/OfferPanel.ts';
import { PauseMenu } from '../view/PauseMenu.ts';
import { drawCells, ReelSpin, visibleCells } from '../view/ReelSpin.ts';
import { idleSprite } from '../view/symbolSprites.ts';

const PAYOUT_INTERVAL = 8;
/** После выплаты с прибавкой подсчёт задерживается, чтобы подсветку успели заметить. */
const BONUS_PAYOUT_INTERVAL = 28;
const TAKE_TICKS = 24;

const COUNTER_STYLE: CounterStyle = { color: COINS, flash: { gain: COINS_GAIN, loss: COINS_LOSS } };

export class MachineScene implements Scene {
  private readonly resources: Resources;
  private readonly machine: SlotMachine;
  private readonly counter: CounterEffect;
  /** Прокрутка барабанов; пусто, когда они стоят. */
  private spins: ReelSpin[] = [];
  /** Выплаты, которые ещё не показаны: монеты вылетают из клеток по очереди, когда барабаны встанут. */
  private payouts: Payout[] = [];
  private payoutDelay = 0;
  private readonly bonusGlow = new BonusGlow();
  /** Открытый выбор символа: появляется, когда долетят монеты. */
  private offer: OfferPanel | null = null;
  /** Выбранный символ летит в инвентарь. */
  private readonly taken = new SpriteFlights<'inventory'>();
  /** Открытый инвентарь; пока он открыт, автомат стоит на паузе. */
  private inventory: InventoryPanel | null = null;
  /** Меню паузы; под ним автомат тоже стоит. */
  private pause: PauseMenu | null = null;

  /** `saved` — с какого места продолжить; null — новая игра. */
  constructor(resources: Resources, saved: SavedGame | null) {
    this.resources = resources;
    this.machine = new SlotMachine(new Random(randomSeed()), saved ?? undefined);
    const { coin } = resources;
    this.counter = new CounterEffect(this.machine.coins, {
      x: COIN_ICON.x + coin.width / 2,
      y: COIN_ICON.y + coin.height / 2,
    });
  }

  private get isReady(): boolean {
    return this.spins.length === 0 && this.payouts.length === 0 && !this.machine.offer;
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
      this.inventory = new InventoryPanel(this.machine.inventory);
      return;
    }
    if (input.isPressed(Button.Start)) {
      this.pause = this.createPauseMenu(ctx);
      return;
    }
    this.counter.update();
    this.taken.update();
    this.bonusGlow.update();
    if (this.offer) {
      this.offer.update(input);
      if (input.isPressed(Button.A)) {
        this.takeSymbol(this.offer);
        save.write(this.machine.state);
      }
      return;
    }
    if (this.isReady && input.isPressed(Button.A)) {
      this.startSpin();
      save.write(this.machine.state);
    }
    this.updateSpins();
    this.updatePayouts();
    this.updateOffer();
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    const { symbols, coin, hints } = this.resources;
    drawReelBackgrounds(screen);
    this.bonusGlow.draw(screen);
    this.machine.reels.forEach((stop, reel) => {
      const spin = this.spins[reel];
      if (spin) {
        spin.draw(screen, reelX(reel), symbols.still);
        return;
      }
      drawCells(screen, reelX(reel), visibleCells(stop), 0, (symbol, row) =>
        idleSprite(symbols, symbol, row * REEL_COUNT + reel, tick),
      );
    });
    drawCabinet(screen);
    this.drawButton(screen);
    const isCovered = this.inventory !== null || this.pause !== null;
    drawTextRight(screen, HINT_RIGHT, HINT_Y, isCovered ? hints.close : hints.openInventory, HINT);
    if (!isCovered) drawTextRight(screen, HINT_RIGHT, MENU_HINT_Y, hints.menu, HINT);
    screen.drawSprite(coin, COIN_ICON.x, COIN_ICON.y);
    drawCounter(screen, COIN_TEXT.x, COIN_TEXT.y, this.counter, COUNTER_STYLE);
    if (this.pause) {
      this.pause.draw(screen);
      return;
    }
    if (this.inventory) {
      this.inventory.draw(screen, symbols.still, tick);
      return;
    }
    this.offer?.draw(screen, symbols.still, tick);
    this.counter.drawFlying(screen, coin);
    this.taken.draw(screen);
  }

  private drawButton(screen: FrameBuffer): void {
    const { spin, spinOff, take } = this.resources.buttonLabels;
    if (this.inventory || this.pause) drawMachineButton(screen, spinOff, false);
    else if (this.offer) drawMachineButton(screen, take, true);
    else drawMachineButton(screen, this.isReady ? spin : spinOff, this.isReady);
  }

  private createPauseMenu({ scenes, save }: SceneContext): PauseMenu {
    return new PauseMenu({
      onContinue: () => {
        this.pause = null;
      },
      onNewGame: () => {
        save.clear();
        scenes.switchTo(new MachineScene(this.resources, null), slideLeft());
      },
    });
  }

  private startSpin(): void {
    const before = this.machine.reels;
    this.payouts = this.machine.spin();
    this.payoutDelay = PAYOUT_INTERVAL;
    this.spins = this.machine.reels.map((stop, reel) => new ReelSpin(reel, before[reel]!, stop));
  }

  private updateSpins(): void {
    if (this.spins.length === 0) return;
    for (const spin of this.spins) spin.update();
    if (this.spins.every((spin) => spin.isDone)) this.spins = [];
  }

  private updatePayouts(): void {
    if (this.spins.length > 0 || this.payouts.length === 0) return;
    if (this.payoutDelay > 0) {
      this.payoutDelay--;
      return;
    }
    const payout = this.payouts.shift()!;
    this.counter.launch(cellCenter(payout.reel, payout.row), payout.amount);
    const hasBonus = payout.bonusFrom.length > 0;
    if (hasBonus) this.bonusGlow.launch(payout, payout.bonusFrom);
    this.payoutDelay = hasBonus ? BONUS_PAYOUT_INTERVAL : PAYOUT_INTERVAL;
  }

  private updateOffer(): void {
    const isCounting = this.spins.length > 0 || this.payouts.length > 0 || this.counter.isFlying;
    if (this.machine.offer && !isCounting) this.offer = new OfferPanel(this.machine.offer);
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
    this.offer = null;
  }
}

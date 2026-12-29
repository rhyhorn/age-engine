import {
  blink,
  drawPanel,
  drawText,
  drawTextCentered,
  easeOutCubic,
  lerp,
  measureText,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  type FrameBuffer,
  type PanelStyle,
  type Sprite,
} from 'age';
import type { Point } from 'age';
import { BOARD_WIDTH, BOARD_X } from '../../ui/layout.ts';
import {
  CLEARED_SHADE,
  GOLD_TEXT,
  PORTRAIT_FILL,
  ROW_CURSOR,
  ROW_CURSOR_SHADOW,
  SIDEBAR_EDGE,
  VICTORY_TITLE,
} from '../../palette.ts';

/** Сколько надпись держится на экране, пока герой не перейдёт в следующую комнату. */
const SHOW_TICKS = 168;
/** Затемнение нарастает и спадает ступенями: сначала каждая 4-я строка, потом каждая 2-я. */
const SHADE_STEP_TICKS = 6;
const PANEL_IN_TICKS = 20;
/** Когда монеты награды вылетают из панели к счётчику. */
const COINS_AT_TICK = 30;
const GLOW_PERIOD = 15;

const PANEL_WIDTH = 120;
const PANEL_HEIGHT = 44;
const PANEL_X = BOARD_X + (BOARD_WIDTH - PANEL_WIDTH) / 2;
const PANEL_Y = (SCREEN_HEIGHT - PANEL_HEIGHT) / 2;
/** Панель въезжает сверху на столько пикселей. */
const PANEL_DROP = 24;
const REWARD_Y = PANEL_Y + 26;

const PANEL: PanelStyle = { borders: [SIDEBAR_EDGE, ROW_CURSOR, SIDEBAR_EDGE], fill: PORTRAIT_FILL };
const PANEL_DIM: PanelStyle = {
  borders: [SIDEBAR_EDGE, ROW_CURSOR_SHADOW, SIDEBAR_EDGE],
  fill: PORTRAIT_FILL,
};

/**
 * Комната зачищена: экран темнеет, сверху въезжает панель ROOM CLEARED с наградой, её рамка
 * пульсирует, монеты награды улетают к счётчику золота. Потом всё гаснет, и сцена уводит героя
 * в следующую комнату.
 */
export class RoomClearedOverlay {
  private ticks = 0;

  constructor(readonly reward: number) {}

  get isDone(): boolean {
    return this.ticks >= SHOW_TICKS;
  }

  /** Сейчас тот самый тик, когда монеты награды вылетают из панели. */
  get isLaunchingCoins(): boolean {
    return this.ticks === COINS_AT_TICK;
  }

  /** Откуда вылетают монеты награды: иконка монеты в панели. */
  get coinCenter(): Point {
    const { x } = this.rewardLayout();
    return { x: x + 3, y: REWARD_Y + 4 };
  }

  update(): void {
    if (!this.isDone) this.ticks++;
  }

  draw(screen: FrameBuffer, coin: Sprite): void {
    this.drawShade(screen);
    if (this.shadeLevel() < 2) return;

    const t = Math.min(1, this.ticks / PANEL_IN_TICKS);
    const offset = Math.round(lerp(-PANEL_DROP, 0, easeOutCubic(t)));
    drawPanel(
      screen,
      PANEL_X,
      PANEL_Y + offset,
      PANEL_WIDTH,
      PANEL_HEIGHT,
      blink(this.ticks, GLOW_PERIOD) ? PANEL : PANEL_DIM,
    );
    drawTextCentered(screen, PANEL_Y + 10 + offset, 'ROOM CLEARED', VICTORY_TITLE);

    const { x, label } = this.rewardLayout();
    // Монета в панели гаснет, когда из неё вылетают монеты к счётчику.
    if (this.ticks < COINS_AT_TICK) screen.drawSprite(coin, x, REWARD_Y + offset + 1);
    drawText(screen, x + coin.width + 3, REWARD_Y + offset, label, GOLD_TEXT);
  }

  private rewardLayout(): { x: number; label: string } {
    const label = `+${this.reward}`;
    const width = 7 + 3 + measureText(label).width;
    return { x: Math.floor((SCREEN_WIDTH - width) / 2), label };
  }

  /** 0 — без затемнения, 1 — каждая 4-я строка, 2 — каждая 2-я. */
  private shadeLevel(): number {
    const fromEdge = Math.min(this.ticks, SHOW_TICKS - this.ticks);
    return Math.min(2, Math.floor(fromEdge / SHADE_STEP_TICKS) + 1);
  }

  /**
   * Смешивания цветов нет, поэтому затемнение — тёмные строки через одну (или через три):
   * пиксель-арт «сетка», которая к тому же дешёвая — по одному `fillRect` на строку.
   */
  private drawShade(screen: FrameBuffer): void {
    const step = this.shadeLevel() === 2 ? 2 : 4;
    for (let y = 0; y < SCREEN_HEIGHT; y += step) {
      screen.fillRect(0, y, SCREEN_WIDTH, 1, CLEARED_SHADE);
    }
  }
}

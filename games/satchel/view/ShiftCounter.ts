import { CounterEffect, drawCounter, drawText, measureText, type CounterStyle, type FrameBuffer, type Point, type Sprite } from 'age';
import { COINS, COINS_LOSS, GHOST } from '../palette.ts';
import { FIELD_X, MENU_HINT_Y } from './layout.ts';

const ICON: Point = { x: FIELD_X, y: MENU_HINT_Y - 2 };
const NUMBER: Point = { x: FIELD_X + 18, y: MENU_HINT_Y + 2 };
const PREVIEW_GAP = 5;
const STYLE: CounterStyle = { color: COINS, flash: { gain: GHOST, loss: COINS_LOSS }, gap: 9 };

/** Иконка сдвига барабана: обычная, вспыхнувшая и погасшая, когда сдвигов нет. */
export interface ShiftIcon {
  readonly normal: Sprite;
  readonly bright: Sprite;
  readonly empty: Sprite;
}

/** Запас сдвигов слева от кнопки, на карте и в автомате: вспыхивает при каждом изменении. */
export class ShiftCounter {
  private readonly icon: ShiftIcon;
  private readonly effect: CounterEffect;

  constructor(icon: ShiftIcon, count: number) {
    this.icon = icon;
    const { width, height } = icon.normal;
    this.effect = new CounterEffect(count, { x: ICON.x + width / 2, y: ICON.y + height / 2 });
  }

  /** `count` — сколько сдвигов сейчас. Пока иконка в полёте, её прибавка на счётчике ещё не видна. */
  update(count: number): void {
    this.effect.update();
    if (!this.effect.isFlying) this.effect.change(count - this.effect.shown);
  }

  get isFlying(): boolean {
    return this.effect.isFlying;
  }

  /** Полученный сдвиг вылетает из точки `from` к счётчику. */
  launchGain(from: Point, amount: number): void {
    this.effect.launch(from, amount);
  }

  /** `preview` — сколько сдвигов принесёт поле; пока видна надпись о трате, прогноз ждёт. */
  draw(screen: FrameBuffer, preview = 0): void {
    const { normal, bright, empty } = this.icon;
    const icon = this.effect.flash ? bright : this.effect.shown > 0 ? normal : empty;
    screen.drawSprite(icon, ICON.x, ICON.y);
    drawCounter(screen, NUMBER.x, NUMBER.y, this.effect, STYLE);
    if (preview === 0 || this.effect.deltaLabel) return;
    const x = NUMBER.x + measureText(String(this.effect.shown)).width + PREVIEW_GAP;
    drawText(screen, x, NUMBER.y, `+${preview}`, GHOST);
  }

  /** Отдельно от счётчика: летящая иконка — поверх поля. */
  drawFlying(screen: FrameBuffer): void {
    this.effect.drawFlying(screen, this.icon.normal);
  }
}

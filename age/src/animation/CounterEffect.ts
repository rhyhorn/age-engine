import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import type { Sprite } from '../graphics/Sprite.ts';
import type { Point } from '../math/Point.ts';
import { easeInOutQuad } from './easing.ts';
import { Tween, lerp } from './Tween.ts';

export type CounterChange = 'gain' | 'loss';

/** Настройки `CounterEffect`; время — в тиках. Недостающие берутся из `DEFAULT_COUNTER_EFFECT_OPTIONS`. */
export interface CounterEffectOptions {
  /** Больше иконок в полёте не выпускается: сумма делится между ними. */
  readonly maxFlying: number;
  readonly flightTicks: number;
  /** Иконки вылетают не разом, а друг за другом. */
  readonly launchInterval: number;
  /** Насколько высоко иконки подлетают над точкой вылета, прежде чем повернуть к счётчику. */
  readonly arcHeight: number;
  /** Разлёт иконок в стороны. */
  readonly spread: number;
  /** Сколько число подсвечено после прибавки и после потери. */
  readonly gainFlashTicks: number;
  readonly lossFlashTicks: number;
  /** Сколько видна надпись «+N» / «-N» и на сколько пикселей она уплывает. */
  readonly deltaTicks: number;
  readonly deltaDrift: number;
}

export const DEFAULT_COUNTER_EFFECT_OPTIONS: CounterEffectOptions = {
  maxFlying: 8,
  flightTicks: 40,
  launchInterval: 5,
  arcHeight: 34,
  spread: 7,
  gainFlashTicks: 10,
  lossFlashTicks: 24,
  deltaTicks: 50,
  deltaDrift: 6,
};

// Соседние иконки поднимаются на разную высоту, чтобы не лететь одной кучей.
const ARC_STAGGER = 8;

interface FlyingIcon {
  readonly from: Point;
  /** Контрольная точка кривой: дуга вверх и чуть в сторону. */
  readonly control: Point;
  /** Сколько иконка прибавит к счётчику, когда долетит. */
  readonly amount: number;
  delay: number;
  readonly flight: Tween;
}

/**
 * Счётчик (золото, здоровье, фишки) со своим показанным числом. Модель игры меняется сразу,
 * а счётчик — когда до него долетят иконки (`launch`) или сразу (`change`). Каждое изменение
 * подсвечивает число и показывает рядом «+N» или «-N». Рисует число `drawCounter`.
 */
export class CounterEffect {
  /** Число, которое показывает счётчик. */
  shown: number;
  readonly options: CounterEffectOptions;
  private readonly target: Point;
  private readonly flying: FlyingIcon[] = [];
  private flashTicks = 0;
  private flashKind: CounterChange = 'gain';
  private deltaTicks = 0;
  private delta = 0;
  private landedCount = 0;

  /** `target` — куда летят иконки: центр счётчика на экране. */
  constructor(initial: number, target: Point, options?: Partial<CounterEffectOptions>) {
    this.shown = initial;
    this.target = target;
    this.options = { ...DEFAULT_COUNTER_EFFECT_OPTIONS, ...options };
  }

  /** Как счётчик подсвечен сейчас, или null, если не подсвечен. */
  get flash(): CounterChange | null {
    return this.flashTicks > 0 ? this.flashKind : null;
  }

  /** Сдвиг по x при потере: счётчик дрожит, по пикселю влево-вправо. */
  get shakeX(): number {
    if (this.flash !== 'loss') return 0;
    return Math.floor(this.flashTicks / 2) % 2 === 0 ? 1 : -1;
  }

  /** Сдвиг по y при прибавке: счётчик подпрыгивает на пиксель. */
  get jumpY(): number {
    return this.flash === 'gain' ? -1 : 0;
  }

  /**
   * Надпись «+N» / «-N» и её смещение по y: прибавка уплывает вверх, потеря — вниз. null, если
   * надписи не видно.
   */
  get deltaLabel(): { text: string; offsetY: number; kind: CounterChange } | null {
    if (this.deltaTicks === 0) return null;
    const { deltaTicks, deltaDrift } = this.options;
    const drift = Math.round(deltaDrift * (1 - this.deltaTicks / deltaTicks));
    const kind: CounterChange = this.delta > 0 ? 'gain' : 'loss';
    return {
      text: this.delta > 0 ? `+${this.delta}` : String(this.delta),
      offsetY: kind === 'gain' ? -drift : drift,
      kind,
    };
  }

  /** Летят ли к счётчику иконки. */
  get isFlying(): boolean {
    return this.flying.length > 0;
  }

  /** Сколько иконок долетело за последний `update` — например, чтобы озвучить каждую. */
  get landed(): number {
    return this.landedCount;
  }

  /** Выпустить `amount` из точки `from` иконками, которые долетят до счётчика. */
  launch(from: Point, amount: number): void {
    if (amount <= 0) return;
    const { maxFlying, spread, arcHeight, launchInterval, flightTicks } = this.options;
    const count = Math.min(amount, maxFlying);
    for (let index = 0; index < count; index++) {
      const share = Math.floor(amount / count) + (index < amount % count ? 1 : 0);
      this.flying.push({
        from,
        control: {
          x: from.x + (index - (count - 1) / 2) * spread,
          y: from.y - arcHeight - (index % 2) * ARC_STAGGER,
        },
        amount: share,
        delay: index * launchInterval,
        flight: new Tween(0, 1, flightTicks, easeInOutQuad),
      });
    }
  }

  /** Изменить показанное число сразу, без полёта. */
  change(amount: number): void {
    if (amount === 0) return;
    this.shown += amount;
    const kind: CounterChange = amount > 0 ? 'gain' : 'loss';
    this.flashKind = kind;
    this.flashTicks = kind === 'gain' ? this.options.gainFlashTicks : this.options.lossFlashTicks;
    // Пока надпись видна, изменения того же знака складываются в ней, а не начинают новую.
    const sameSign = this.deltaTicks > 0 && Math.sign(this.delta) === Math.sign(amount);
    this.delta = sameSign ? this.delta + amount : amount;
    this.deltaTicks = this.options.deltaTicks;
  }

  /** Убрать иконки в полёте и показать `value` без анимации — например, в новой партии. */
  reset(value: number): void {
    this.flying.length = 0;
    this.landedCount = 0;
    this.shown = value;
    this.flashTicks = 0;
    this.deltaTicks = 0;
  }

  update(): void {
    if (this.flashTicks > 0) this.flashTicks--;
    if (this.deltaTicks > 0) this.deltaTicks--;
    this.landedCount = 0;

    for (const icon of this.flying) {
      if (icon.delay > 0) icon.delay--;
      else icon.flight.update();
    }
    for (let index = this.flying.length - 1; index >= 0; index--) {
      const icon = this.flying[index]!;
      if (!icon.flight.isDone) continue;
      this.flying.splice(index, 1);
      this.landedCount++;
      this.change(icon.amount);
    }
  }

  /** Иконки в полёте: центр спрайта идёт по квадратичной кривой от точки вылета к счётчику. */
  drawFlying(screen: FrameBuffer, sprite: Sprite): void {
    for (const { from, control, delay, flight } of this.flying) {
      if (delay > 0) continue;
      const t = flight.value;
      const x = lerp(lerp(from.x, control.x, t), lerp(control.x, this.target.x, t), t);
      const y = lerp(lerp(from.y, control.y, t), lerp(control.y, this.target.y, t), t);
      screen.drawSprite(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));
    }
  }
}

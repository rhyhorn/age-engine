import { clamp, FrameBuffer, mixColor, Sprite, type Color } from 'age';

/** Кадров в исчезновении. Каждый рисуется один раз, когда впервые понадобится. */
const STEP_COUNT = 10;
/** Какая доля рисунка светится на границе исчезнувшего. */
const EDGE = 0.18;
/** Доля случайности в порядке, в котором пропадают пиксели; остальное — направление. */
const NOISE = 0.35;

export interface VanishStyle {
  /** Откуда рисунок начинает пропадать; 'everywhere' — рассыпается весь сразу. */
  readonly from: 'top' | 'bottom' | 'everywhere';
  /** Цвет границы. */
  readonly edge: Color;
  /** Цвет, в который темнеет ещё целая часть рисунка; без него она не меняется. */
  readonly fade?: Color;
  /** Рисунок разрезан наискось, и половины расходятся на столько пикселей в каждую сторону. */
  readonly split?: number;
}

/** Исчезновение символа по пикселям: смешивания цветов на экране нет, поэтому рисунок редеет, а не бледнеет. */
export class Vanish {
  private readonly width: number;
  private readonly height: number;
  /**
   * Непрозрачные пиксели символа: место, цвет и когда пропадёт (от 0 до 1). Считаются один раз: на каждый
   * кадр заново — заметная доля времени кадра в QuickJS.
   */
  private readonly places: number[] = [];
  private readonly colors: Color[] = [];
  private readonly orders: number[] = [];
  private readonly style: VanishStyle;
  private readonly steps: Sprite[] = [];

  constructor(sprite: Sprite, style: VanishStyle) {
    const { width, height } = sprite;
    this.width = width;
    this.height = height;
    this.style = style;
    const source = transparentBuffer(width, height);
    source.drawSprite(sprite, 0, 0);
    source.pixels.forEach((color, place) => {
      if (color === 0) return;
      this.places.push(place);
      this.colors.push(color);
      this.orders.push(this.orderAt(place % width, Math.floor(place / width)));
    });
  }

  /** `progress`: 0 — символ целый, 1 — его нет. Кадры одного размера, центр — на месте символа. */
  frame(progress: number): Sprite {
    const step = Math.round(clamp(progress, 0, 1) * STEP_COUNT);
    return (this.steps[step] ??= this.render(step / STEP_COUNT));
  }

  private render(progress: number): Sprite {
    const { width, height, places, colors, orders, style } = this;
    const margin = style.split ?? 0;
    const image = transparentBuffer(width + margin * 2, height + margin * 2);
    const { pixels } = image;
    const stride = image.width;
    const shift = Math.round(margin * progress) * (stride + 1);
    const corner = margin * (stride + 1);
    // Граница доходит до последних пикселей раньше конца, чтобы они успели посветиться.
    const edgeEnd = progress === 0 ? 0 : progress * (1 + EDGE);
    const goneEnd = edgeEnd - EDGE;
    const intact = this.intactColors(progress);
    for (let i = 0; i < places.length; i++) {
      const order = orders[i]!;
      if (order < goneEnd) continue;
      const place = places[i]!;
      const x = place % width;
      const y = (place - x) / width;
      let target = corner + y * stride + x;
      // Разрез идёт из правого верхнего угла в левый нижний.
      if (shift > 0) target += x * height + y * width < width * height ? -shift : shift;
      pixels[target] = order < edgeEnd ? style.edge : intact.get(colors[i]!)!;
    }
    return new Sprite(image);
  }

  /** Цвета ещё целой части рисунка. Разных цветов в символе мало, поэтому каждый смешивается один раз. */
  private intactColors(progress: number): Map<Color, Color> {
    const { fade } = this.style;
    const intact = new Map<Color, Color>();
    for (const color of this.colors) {
      if (!intact.has(color)) intact.set(color, fade === undefined ? color : mixColor(color, fade, progress));
    }
    return intact;
  }

  /** Когда пропадёт пиксель: от 0 до 1. */
  private orderAt(x: number, y: number): number {
    const noise = ((x * 73 + y * 151 + x * y * 31) % 97) / 97;
    if (this.style.from === 'everywhere') return noise;
    const depth = y / this.height;
    return NOISE * noise + (1 - NOISE) * (this.style.from === 'top' ? depth : 1 - depth);
  }
}

function transparentBuffer(width: number, height: number): FrameBuffer {
  const buffer = new FrameBuffer(width, height);
  buffer.pixels.fill(0);
  return buffer;
}

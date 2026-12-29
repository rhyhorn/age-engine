import { FrameBuffer, Sprite, type Point } from 'age';
import { CRACK, CRACK_SHADE } from '../../palette.ts';
import { DOME_CENTER, DOME_RADIUS } from '../../entities/dome.ts';
import type { View } from '../../entities/View.ts';

type Line = readonly Point[];

/** Трещины, которые добавляются на стадии к прежним. */
interface Stage {
  /** Стадия наступает, когда прочности осталось столько или меньше. */
  readonly threshold: number;
  readonly cracks: readonly Line[];
}

/** Точки — смещения от центра купола, в координатах мира. */
const STAGES: readonly Stage[] = [
  {
    threshold: 0.75,
    cracks: [
      line([41, -42], [33, -36], [35, -28], [26, -22]),
      line([33, -36], [24, -38], [19, -33]),
      line([-52, -27], [-42, -24], [-38, -16]),
    ],
  },
  {
    threshold: 0.5,
    cracks: [
      line([26, -22], [28, -12], [20, -6]),
      line([26, -22], [14, -20]),
      line([-23, -54], [-18, -42], [-24, -33], [-14, -26], [-16, -16]),
      line([-24, -33], [-34, -30]),
      line([-14, -26], [-4, -28]),
    ],
  },
  {
    threshold: 0.25,
    cracks: [
      line([2, -58], [5, -46], [-1, -38], [4, -30], [1, -20]),
      line([5, -46], [14, -42]),
      line([-38, -16], [-28, -14], [-30, -6], [-20, -3]),
      line([56, -16], [46, -13], [47, -4]),
      line([35, -28], [44, -24], [46, -13]),
      line([19, -33], [12, -31], [4, -30]),
      line([-18, -42], [-9, -44], [-1, -38]),
      line([-34, -30], [-42, -24]),
      line([-16, -16], [-9, -10], [-12, -3]),
      line([20, -6], [10, -8], [6, -2]),
    ],
  },
];

/** Трещины на стекле купола. Картинки стадий готовятся заранее под масштаб вида. */
export class DomeDamage {
  private readonly sprites: readonly Sprite[];

  constructor(scale: number) {
    this.sprites = STAGES.map((_, last) => createStageSprite(STAGES.slice(0, last + 1), scale));
  }

  /** `health` — оставшаяся доля прочности базы. */
  draw(screen: FrameBuffer, view: View, health: number): void {
    const stage = STAGES.filter(({ threshold }) => health <= threshold).length;
    if (stage === 0) return;
    const { x, y } = view.camera.toScreen({ x: DOME_CENTER.x - DOME_RADIUS, y: DOME_CENTER.y - DOME_RADIUS });
    screen.drawSprite(this.sprites[stage - 1]!, x, y);
  }
}

function createStageSprite(stages: readonly Stage[], scale: number): Sprite {
  const image = new FrameBuffer(DOME_RADIUS * 2 * scale, DOME_RADIUS * scale);
  const toImage = (points: Line): Line =>
    points.map(({ x, y }) => ({ x: (x + DOME_RADIUS) * scale, y: (y + DOME_RADIUS) * scale }));

  for (const crack of stages.flatMap(({ cracks }) => cracks)) drawCrack(image, toImage(crack));
  return new Sprite(image);
}

/** Светлая линия с тенью снизу: читается и на светлом, и на тёмном стекле. */
function drawCrack(image: FrameBuffer, points: Line): void {
  const pixels = linePixels(points);
  for (const { x, y } of pixels) image.setPixel(x, y + 1, CRACK_SHADE);
  for (const { x, y } of pixels) image.setPixel(x, y, CRACK);
}

function linePixels(points: Line): Point[] {
  const pixels: Point[] = [];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!;
    const to = points[i]!;
    const steps = Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      pixels.push({
        x: Math.round(from.x + (to.x - from.x) * t),
        y: Math.round(from.y + (to.y - from.y) * t),
      });
    }
  }
  return pixels;
}

function line(...points: readonly (readonly [x: number, y: number])[]): Line {
  return points.map(([x, y]) => ({ x, y }));
}

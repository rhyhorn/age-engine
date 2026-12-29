import { clamp, mixColor, type Color, type FrameBuffer } from 'age';
import { GLASS_LIGHT, GLASS_RIB, GLASS_SHADOW, GLASS_SHINE, PLINTH, PLINTH_SHADE, PLINTH_SHADOW, RAIL, RAIL_SHADE } from '../../palette.ts';
import { DOME_CENTER, DOME_RADIUS, PLINTH_BOTTOM } from '../../entities/dome.ts';
import type { View } from '../../entities/View.ts';

// Размеры — в координатах мира.
const RAIL_WIDTH = 2;
const RAIL_SHADE_WIDTH = 2;
const GLASS_RADIUS = DOME_RADIUS - RAIL_WIDTH - RAIL_SHADE_WIDTH;
const SHINE_INNER_RADIUS = 47;
const SHINE_OUTER_RADIUS = 50;
/** Откуда светит: слева, сверху и спереди. Единичный вектор. */
const LIGHT = { x: -0.5, y: -0.6, z: 0.62 };
/** Сколько ступеней яркости у стекла и у цоколя. */
const GLASS_TONES = 8;
const PLINTH_TONES = 6;
/** Рёбра каркаса: синусы углов, на которые они повёрнуты от середины купола. */
const RIBS = [-0.82, -0.34, 0.34, 0.82];
/** Стыки плит цоколя, от его середины; к краям чаще, как на круглой стене. */
const SEAMS = [-53, -33, -11, 11, 33, 53];
const LEDGE_HEIGHT = 3;
const PLINTH_HEIGHT = PLINTH_BOTTOM - DOME_CENTER.y;

export function drawDome(image: FrameBuffer, view: View): void {
  const { scale } = view.camera;
  const center = view.camera.toScreen(DOME_CENTER);
  const radius = DOME_RADIUS * scale;
  for (let y = center.y - radius; y < center.y; y++) {
    for (let x = center.x - radius; x < center.x + radius; x++) {
      // От центра пикселя, иначе левая и правая половины купола не симметричны.
      const dx = (x + 0.5 - center.x) / scale;
      const dy = (y + 0.5 - center.y) / scale;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance <= DOME_RADIUS) image.setPixel(x, y, domeColor(dx, dy, distance, scale));
    }
  }
}

/** Цвет точки купола; смещение от центра и расстояние — в координатах мира. */
function domeColor(dx: number, dy: number, distance: number, scale: number): Color {
  // Рельс светлее с той стороны, откуда светит.
  if (distance > DOME_RADIUS - RAIL_WIDTH) return mixColor(RAIL, RAIL_SHADE, clamp(dx / DOME_RADIUS, 0, 1));
  if (distance > GLASS_RADIUS) return RAIL_SHADE;
  // Блик — отрезок дуги слева сверху.
  const onShineArc = distance > SHINE_INNER_RADIUS && distance < SHINE_OUTER_RADIUS;
  if (onShineArc && dx < -14 && dy < -18) return GLASS_SHINE;

  const glass = mixColor(GLASS_SHADOW, GLASS_LIGHT, inTones(sphereLight(dx, dy), GLASS_TONES));
  return isRib(dx, dy, scale) ? mixColor(glass, GLASS_RIB, 0.45) : glass;
}

/** Освещённость точки стекла как на шаре, от 0 до 1. */
function sphereLight(dx: number, dy: number): number {
  const x = dx / GLASS_RADIUS;
  const y = dy / GLASS_RADIUS;
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  return clamp(x * LIGHT.x + y * LIGHT.y + z * LIGHT.z, 0, 1);
}

/** Рёбра сходятся к вершине, как меридианы. */
function isRib(dx: number, dy: number, scale: number): boolean {
  const halfWidth = Math.sqrt(Math.max(0, GLASS_RADIUS * GLASS_RADIUS - dy * dy));
  return RIBS.some((rib) => Math.abs(dx - rib * halfWidth) < 0.5 / scale);
}

/** Цоколь — круглая стена: светлее слева от середины и темнее к краям. */
export function drawPlinth(image: FrameBuffer, view: View): void {
  const { scale } = view.camera;
  const { x: centerX, y: top } = view.camera.toScreen(DOME_CENTER);
  const left = centerX - DOME_RADIUS * scale;
  const ledge = Math.round(LEDGE_HEIGHT * scale);
  const height = PLINTH_HEIGHT * scale;
  for (let x = left; x < centerX + DOME_RADIUS * scale; x++) {
    const dx = (x + 0.5 - centerX) / scale;
    const light = plinthLight(dx);
    image.fillRect(x, top, 1, height, plinthColor(dx));
    image.fillRect(x, top, 1, ledge, mixColor(PLINTH_SHADE, PLINTH, light));
    // Тень от выступа.
    image.fillRect(x, top + ledge, 1, 1, PLINTH_SHADOW);
  }
  for (const seam of SEAMS) image.fillRect(centerX + seam * scale, top + ledge, 1, height - ledge, PLINTH_SHADOW);
}

/** Цвет стены цоколя на расстоянии `dx` от его середины, в координатах мира. */
export function plinthColor(dx: number): Color {
  return mixColor(PLINTH_SHADOW, PLINTH_SHADE, plinthLight(dx));
}

function plinthLight(dx: number): number {
  const side = dx / DOME_RADIUS;
  return inTones(clamp(side * LIGHT.x + Math.sqrt(1 - side * side) * (1 + LIGHT.x), 0, 1), PLINTH_TONES);
}

/** Округлить яркость 0–1 до ступеней: в пиксельной графике плавный переход грязнит. */
function inTones(light: number, tones: number): number {
  return Math.round(light * (tones - 1)) / (tones - 1);
}

import { easeInOutQuad, FrameBuffer, lerp, Random, SCREEN_HEIGHT, SCREEN_WIDTH, wrap, type Point, type Sprite } from 'age';
import type { MapNode, RunMap } from '../../rules/RunMap.ts';
import { CABINET, LAND, LAND_DARK, LAND_LIGHT, SHORE, WATER, WATER_DEEP, WATER_LIGHT } from '../../palette.ts';

const TOP = 26;
const BOTTOM = 180;
const START: Point = { x: 20, y: 98 };
const FIRST_ROW_X = 60;
const ROW_STEP = 40;
const FIRST_LANE_Y = 48;
const LANE_STEP = 50;

const SHORE_RADIUS = 9;
const WATER_RADIUS = 7;
const DEEP_RADIUS = 3;
const LAKE_RADIUS = 17;
/** Точек в одном рукаве: по ним рисуется русло и плывёт лодка. */
const CHANNEL_STEPS = 20;
/** Изгиб рукава поверх плавного перехода между дорожками, в пикселях. */
const MEANDER = 2.5;

const DECOR_ATTEMPTS = 260;
/** Деревья и надгробия не заслоняют причал и табличку под ним. */
const DECOR_STOP_DISTANCE = 26;
const GRASS_COUNT = 260;

const RIPPLE_TICKS = 150;
const RIPPLE_LENGTH = 4;

const MIST_COUNT = 6;
/** Туман сносит на пиксель за столько тиков. */
const MIST_TICKS = 9;

export type Channel = readonly Point[];

/**
 * Карта партии как река: точки — места на воде, пути между ними — рукава. Русло и берега
 * рисуются один раз при создании, на каждом кадре поверх — только рябь.
 */
export class River {
  private readonly map: RunMap;
  private readonly background: FrameBuffer;
  private readonly channels: readonly Channel[];

  constructor(map: RunMap, decor: readonly Sprite[]) {
    this.map = map;
    const branches = map.flatMap((row, rowIndex) =>
      row.flatMap((node, index) => node.next.map((next) => this.channel(rowIndex, index, next))),
    );
    this.channels = [...map[0]!.map((_, index) => this.channelFromStart(index)), ...branches];
    this.background = this.paint(decor);
  }

  /** Где на экране точка карты. */
  stop(row: number, index: number): Point {
    return stopPoint(row, this.map[row]![index]!);
  }

  /** Рукав, которым лодка попадает в точку `index` следующего ряда после пройденных. */
  route(path: readonly number[], index: number): Channel {
    if (path.length === 0) return this.channelFromStart(index);
    return this.channel(path.length - 1, path[path.length - 1]!, index);
  }

  /** Где стоит лодка, когда точки `path` пройдены. */
  mooring(path: readonly number[]): Point {
    return path.length === 0 ? START : this.stop(path.length - 1, path[path.length - 1]!);
  }

  draw(screen: FrameBuffer, tick: number): void {
    // Фон непрозрачный и во весь экран: копия обходится без разбора прозрачности, который заметен рывком.
    screen.pixels.set(this.background.pixels);
    this.channels.forEach((channel, index) => {
      // Рябь в разных рукавах идёт вразнобой и чуть выше или ниже середины русла.
      const progress = (((tick + index * 47) % RIPPLE_TICKS) / RIPPLE_TICKS);
      const { x, y } = pointAlong(channel, progress);
      screen.fillRect(x - RIPPLE_LENGTH / 2, y + (index % 2 === 0 ? -3 : 3), RIPPLE_LENGTH, 1, WATER_LIGHT);
    });
  }

  /** Клочья тумана ползут по течению, каждый на своей высоте; уплывшие справа появляются слева. */
  drawMist(screen: FrameBuffer, mist: readonly Sprite[], tick: number): void {
    for (let i = 0; i < MIST_COUNT; i++) {
      const sprite = mist[i % mist.length]!;
      const x = wrap(i * 131 + Math.floor(tick / MIST_TICKS), SCREEN_WIDTH + sprite.width) - sprite.width;
      const y = TOP + 6 + wrap(i * 53, BOTTOM - TOP - sprite.height - 8);
      screen.drawSprite(sprite, x, y);
    }
  }

  private channelFromStart(index: number): Channel {
    return bend(START, this.stop(0, index), index);
  }

  private channel(row: number, from: number, to: number): Channel {
    return bend(this.stop(row, from), this.stop(row + 1, to), row + from);
  }

  private paint(decor: readonly Sprite[]): FrameBuffer {
    const image = new FrameBuffer(SCREEN_WIDTH, SCREEN_HEIGHT);
    image.clear(LAND);
    // Зерно постоянное: берега одной и той же карты не меняются от захода к заходу.
    const random = new Random(1);
    for (let i = 0; i < GRASS_COUNT; i++) {
      const color = i % 3 === 0 ? LAND_LIGHT : LAND_DARK;
      image.fillRect(random.int(0, SCREEN_WIDTH), random.int(TOP, BOTTOM), 2, 1, color);
    }

    const final = this.stop(this.map.length - 1, 0);
    const source: Channel = [{ x: -8, y: START.y }, { x: 2, y: START.y }, { x: 11, y: START.y }];
    const mouth: Channel = [final, { x: final.x + 12, y: final.y }, { x: SCREEN_WIDTH + 4, y: final.y }];
    const water = [source, ...this.channels].flat();
    // Слоями по всей реке сразу, иначе берег одного рукава перечеркнул бы воду соседнего.
    const layers = [
      { color: SHORE, radius: SHORE_RADIUS, lake: LAKE_RADIUS + 2 },
      { color: WATER, radius: WATER_RADIUS, lake: LAKE_RADIUS },
      { color: WATER_DEEP, radius: DEEP_RADIUS, lake: LAKE_RADIUS - 5 },
    ];
    for (const { color, radius, lake } of layers) {
      for (const { x, y } of water) image.fillCircle(x, y, radius, color);
      for (const { x, y } of mouth) image.fillCircle(x, y, lake, color);
    }
    this.placeDecor(image, decor, random);
    image.fillRect(0, 0, SCREEN_WIDTH, TOP, CABINET);
    image.fillRect(0, BOTTOM, SCREEN_WIDTH, SCREEN_HEIGHT - BOTTOM, CABINET);
    return image;
  }

  private placeDecor(image: FrameBuffer, decor: readonly Sprite[], random: Random): void {
    const stops = this.map.flatMap((row, rowIndex) => row.map((_, index) => this.stop(rowIndex, index)));
    const places = Array.from({ length: DECOR_ATTEMPTS }, () => ({
      x: random.int(4, SCREEN_WIDTH - 4),
      y: random.int(TOP + 14, BOTTOM - 1),
      kind: random.int(0, decor.length - 1),
    }));
    const placed: Point[] = [];
    // Сверху вниз: ближние закрывают дальние.
    for (const { x, y, kind } of places.sort((a, b) => a.y - b.y)) {
      const sprite = decor[kind]!;
      const nearStop = stops.some((stop) => Math.hypot(stop.x - x, stop.y + 6 - y) < DECOR_STOP_DISTANCE);
      const nearOther = placed.some((other) => Math.abs(other.x - x) < 12 && Math.abs(other.y - y) < 10);
      if (nearStop || nearOther || !isOnLand(image, x - sprite.width / 2, y - sprite.height, sprite)) continue;
      image.drawSprite(sprite, x - sprite.width / 2, y - sprite.height);
      placed.push({ x, y });
    }
  }
}

/** Точка рукава на доле пути `progress` от 0 до 1. */
export function pointAlong(channel: Channel, progress: number): Point {
  const position = progress * (channel.length - 1);
  const index = Math.min(Math.floor(position), channel.length - 2);
  const from = channel[index]!;
  const to = channel[index + 1]!;
  return { x: lerp(from.x, to.x, position - index), y: lerp(from.y, to.y, position - index) };
}

function stopPoint(row: number, { lane }: MapNode): Point {
  return { x: FIRST_ROW_X + row * ROW_STEP, y: FIRST_LANE_Y + lane * LANE_STEP };
}

/** Плавный рукав между двумя местами; у соседних `variant` изгиб в разные стороны. */
function bend(from: Point, to: Point, variant: number): Channel {
  const side = variant % 2 === 0 ? 1 : -1;
  return Array.from({ length: CHANNEL_STEPS + 1 }, (_, step) => {
    const t = step / CHANNEL_STEPS;
    const meander = Math.sin(t * Math.PI * 2) * MEANDER * side;
    return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, easeInOutQuad(t)) + meander };
  });
}

/** Под спрайтом нет воды и берега: проверяются углы, середины сторон и центр. */
function isOnLand(image: FrameBuffer, left: number, top: number, { width, height }: Sprite): boolean {
  const water = [SHORE, WATER, WATER_DEEP];
  return [0, 0.5, 1].every((dx) =>
    [0, 0.5, 1].every((dy) => {
      const x = Math.floor(left + dx * (width - 1));
      const y = Math.floor(top + dy * (height - 1));
      return !water.includes(image.pixels[y * image.width + x]!);
    }),
  );
}

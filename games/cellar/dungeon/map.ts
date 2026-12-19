import { DPAD, type DpadDirection, type DpadEntry, type Random } from 'age';

export interface Room {
  readonly gx: number;
  readonly gy: number;
  readonly isStart: boolean;
  /** Сколько врагов появится при первом входе. */
  readonly enemyCount: number;
  visited: boolean;
  cleared: boolean;
}

/** Сетка карты: координаты комнат лежат в [-MAP_RADIUS, MAP_RADIUS]. */
export const MAP_RADIUS = 2;

export class DungeonMap {
  readonly start: Room;
  private readonly rooms = new Map<string, Room>();

  constructor(rng: Random, roomCount: number) {
    this.start = this.add(0, 0, true);
    const list = [this.start];
    // Новая клетка должна касаться ровно одной комнаты, иначе комнаты
    // слипаются в сплошной блок и карта теряет коридорную форму.
    for (let attempt = 0; attempt < 1000 && list.length < roomCount; attempt++) {
      const from = rng.pick(list);
      const dir = rng.pick(DPAD);
      const gx = from.gx + dir.dx;
      const gy = from.gy + dir.dy;
      if (Math.abs(gx) > MAP_RADIUS || Math.abs(gy) > MAP_RADIUS) continue;
      if (this.at(gx, gy) || this.neighbourCount(gx, gy) !== 1) continue;
      list.push(this.add(gx, gy, false));
    }
  }

  get all(): IterableIterator<Room> {
    return this.rooms.values();
  }

  at(gx: number, gy: number): Room | undefined {
    return this.rooms.get(`${gx},${gy}`);
  }

  neighbour(room: Room, dir: DpadEntry): Room | undefined {
    return this.at(room.gx + dir.dx, room.gy + dir.dy);
  }

  hasDoor(room: Room, direction: DpadDirection): boolean {
    const dir = DPAD.find((d) => d.direction === direction)!;
    return this.neighbour(room, dir) !== undefined;
  }

  private add(gx: number, gy: number, isStart: boolean): Room {
    const room: Room = { gx, gy, isStart, enemyCount: isStart ? 0 : 1, visited: false, cleared: isStart };
    this.rooms.set(`${gx},${gy}`, room);
    return room;
  }

  private neighbourCount(gx: number, gy: number): number {
    return DPAD.filter((d) => this.at(gx + d.dx, gy + d.dy)).length;
  }
}

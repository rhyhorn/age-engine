import { DPAD, overlaps, type DpadDirection, type DpadEntry, type FrameBuffer, type Input, type Random } from 'age';
import type { DungeonMap, Room } from '../../rules/map.ts';
import { drawRoom } from './drawRoom.ts';
import { Enemy } from '../../entities/Enemy.ts';
import { entryPoint, exitedThrough, INNER } from '../../entities/geometry.ts';
import { Player, PLAYER_SIZE } from '../../entities/Player.ts';
import type { Projectile } from '../../entities/Projectile.ts';

/** Враг не появляется ближе к стене, чем это: у дверей стоит игрок. */
const SPAWN_MARGIN = 56;

/** Текущая комната: игрок, враги и снаряды в ней. */
export class Arena {
  room: Room;
  private readonly map: DungeonMap;
  private readonly rng: Random;
  private readonly player: Player;
  private enemies: Enemy[] = [];
  private tears: Projectile[] = [];
  private bullets: Projectile[] = [];
  private doors: DpadDirection[] = [];

  constructor(map: DungeonMap, rng: Random, player: Player) {
    this.map = map;
    this.rng = rng;
    this.player = player;
    this.room = map.start;
    this.enter(map.start);
  }

  get locked(): boolean {
    return this.enemies.length > 0;
  }

  update(input: Input): void {
    const openDoors = this.locked ? [] : this.doors;
    this.player.update(input, openDoors, this.tears);

    for (const enemy of this.enemies) enemy.update(this.player.center, this.bullets);
    for (const tear of this.tears) tear.update();
    for (const bullet of this.bullets) bullet.update();

    for (const tear of this.tears) {
      const target = this.enemies.find((enemy) => !enemy.dead && overlaps(tear.bounds, enemy.bounds));
      if (!target) continue;
      target.hit();
      tear.alive = false;
    }
    for (const bullet of this.bullets) {
      if (overlaps(bullet.bounds, this.player.bounds)) {
        this.player.hit();
        bullet.alive = false;
      }
    }
    if (this.enemies.some((enemy) => !enemy.dead && overlaps(enemy.bounds, this.player.bounds))) {
      this.player.hit();
    }

    this.enemies = this.enemies.filter((enemy) => !enemy.dead);
    this.tears = this.tears.filter((tear) => tear.alive);
    this.bullets = this.bullets.filter((bullet) => bullet.alive);
    if (!this.locked) this.room.cleared = true;

    for (const door of openDoors) {
      if (exitedThrough(door, this.player.centerX, this.player.centerY)) {
        this.goThrough(DPAD.find((d) => d.direction === door)!);
        return;
      }
    }
  }

  draw(screen: FrameBuffer, tick: number): void {
    drawRoom(screen, this.doors, this.locked);
    for (const enemy of this.enemies) enemy.draw(screen, tick);
    for (const tear of this.tears) tear.draw(screen);
    this.player.draw(screen, tick);
    for (const bullet of this.bullets) bullet.draw(screen);
  }

  private goThrough(dir: DpadEntry): void {
    const next = this.map.neighbour(this.room, dir)!;
    const opposite = DPAD.find((d) => d.dx === -dir.dx && d.dy === -dir.dy)!;
    const spawn = entryPoint(opposite.direction, PLAYER_SIZE);
    this.player.x = spawn.x;
    this.player.y = spawn.y;
    this.enter(next);
  }

  private enter(room: Room): void {
    this.room = room;
    room.visited = true;
    this.doors = DPAD.filter((d) => this.map.neighbour(room, d)).map((d) => d.direction);
    this.tears = [];
    this.bullets = [];
    this.enemies = [];
    if (room.cleared) return;
    for (let i = 0; i < room.enemyCount; i++) {
      const x = this.rng.int(INNER.x + SPAWN_MARGIN, INNER.x + INNER.width - SPAWN_MARGIN - Enemy.SIZE);
      const y = this.rng.int(INNER.y + SPAWN_MARGIN, INNER.y + INNER.height - SPAWN_MARGIN - Enemy.SIZE);
      this.enemies.push(new Enemy(x, y, this.rng));
    }
  }
}

import {
  Button, DIAGONAL, DPAD, blink, contains, type DpadDirection, type DpadEntry, type FrameBuffer, type Input, type Point, type Rect,
} from 'age';
import { PLAYER, PLAYER_EYE, TEAR } from '../palette.ts';
import { doorLane, INNER } from './geometry.ts';
import { Projectile } from './Projectile.ts';

export const PLAYER_SIZE = 12;
export const PLAYER_MAX_HP = 6;
const SPEED = 1.5;
const FIRE_COOLDOWN = 18;
const TEAR_SPEED = 3;
const TEAR_LIFE = 50;
const INVULNERABLE_TICKS = 60;

/** Стрельба — ромб кнопок: кнопка стреляет в ту сторону, где она лежит на ромбе. */
const SHOOT_BUTTONS: readonly DpadEntry[] = DPAD.map((dir) => ({
  ...dir,
  button: { up: Button.Y, down: Button.A, left: Button.X, right: Button.B }[dir.direction],
}));

export class Player {
  x: number;
  y: number;
  hp = PLAYER_MAX_HP;
  private facing: DpadEntry = DPAD[1]!;
  private moveFacing: DpadEntry | null = null;
  private shootFacing: DpadEntry | null = null;
  private cooldown = 0;
  private invulnerable = 0;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  get bounds(): Rect {
    return { x: this.x, y: this.y, width: PLAYER_SIZE, height: PLAYER_SIZE };
  }

  get centerX(): number {
    return this.x + PLAYER_SIZE / 2;
  }

  get centerY(): number {
    return this.y + PLAYER_SIZE / 2;
  }

  get center(): Point {
    return { x: this.centerX, y: this.centerY };
  }

  get dead(): boolean {
    return this.hp <= 0;
  }

  /** Двигает игрока; openDoors — стороны, через которые можно выйти. */
  update(input: Input, openDoors: readonly DpadDirection[], tears: Projectile[]): void {
    const dx = input.axis(Button.Left, Button.Right);
    const dy = input.axis(Button.Up, Button.Down);
    const speed = dx !== 0 && dy !== 0 ? SPEED * DIAGONAL : SPEED;
    this.moveAxis(dx * speed, 0, openDoors);
    this.moveAxis(0, dy * speed, openDoors);

    this.moveFacing = pickHeld(input, DPAD, this.moveFacing);
    this.shootFacing = pickHeld(input, SHOOT_BUTTONS, this.shootFacing);
    if (this.shootFacing) this.facing = this.shootFacing;
    else if (this.moveFacing) this.facing = this.moveFacing;

    if (this.cooldown > 0) this.cooldown--;
    if (this.invulnerable > 0) this.invulnerable--;
    if (this.shootFacing && this.cooldown === 0) {
      this.cooldown = FIRE_COOLDOWN;
      tears.push(
        new Projectile(
          this.centerX,
          this.centerY,
          this.shootFacing.dx * TEAR_SPEED,
          this.shootFacing.dy * TEAR_SPEED,
          2,
          TEAR_LIFE,
          TEAR,
        ),
      );
    }
  }

  hit(): void {
    if (this.invulnerable > 0 || this.dead) return;
    this.hp--;
    this.invulnerable = INVULNERABLE_TICKS;
  }

  draw(screen: FrameBuffer, tick: number): void {
    if (this.invulnerable > 0 && !blink(tick, 4)) return;
    const r = PLAYER_SIZE / 2;
    const cx = this.x + r;
    const cy = this.y + r;
    screen.fillCircle(cx, cy, r - 1, PLAYER);
    // Глаза смотрят туда, куда стреляет игрок, а если не стреляет — куда идёт.
    const ex = cx + this.facing.dx * 3;
    const ey = cy + this.facing.dy * 3;
    const px = this.facing.dy !== 0 ? 2 : 0;
    const py = this.facing.dx !== 0 ? 2 : 0;
    screen.fillRect(ex - px - 1, ey - py - 1, 2, 2, PLAYER_EYE);
    screen.fillRect(ex + px - 1, ey + py - 1, 2, 2, PLAYER_EYE);
  }

  private moveAxis(dx: number, dy: number, openDoors: readonly DpadDirection[]): void {
    if (dx === 0 && dy === 0) return;
    const next = { x: this.x + dx, y: this.y + dy, width: PLAYER_SIZE, height: PLAYER_SIZE };
    if (this.walkable(next, openDoors)) {
      this.x = next.x;
      this.y = next.y;
      return;
    }
    this.slideIntoDoor(dx, dy, openDoors);
  }

  // Упёрся в стену рядом с дверью — сдвигаем вбок к проёму, чтобы не
  // приходилось целиться в него до пикселя.
  private slideIntoDoor(dx: number, dy: number, openDoors: readonly DpadDirection[]): void {
    const dir = DPAD.find((d) => d.dx === Math.sign(dx) && d.dy === Math.sign(dy));
    if (!dir || !openDoors.includes(dir.direction)) return;
    const lane = doorLane(dir.direction);
    const alongX = dir.dy !== 0;
    const laneCenter = alongX ? lane.x + lane.width / 2 : lane.y + lane.height / 2;
    const own = alongX ? this.centerX : this.centerY;
    const reach = (alongX ? lane.width : lane.height) / 2 + PLAYER_SIZE / 2;
    if (Math.abs(laneCenter - own) >= reach) return;
    const step = Math.sign(laneCenter - own) * Math.min(SPEED, Math.abs(laneCenter - own));
    const next = alongX
      ? { x: this.x + step, y: this.y, width: PLAYER_SIZE, height: PLAYER_SIZE }
      : { x: this.x, y: this.y + step, width: PLAYER_SIZE, height: PLAYER_SIZE };
    if (this.walkable(next, openDoors)) {
      this.x = next.x;
      this.y = next.y;
    }
  }

  private walkable(rect: Rect, openDoors: readonly DpadDirection[]): boolean {
    return contains(INNER, rect) || openDoors.some((door) => contains(doorLane(door), rect));
  }
}

// Новое нажатие поворачивает сразу; если текущее направление отпущено,
// берётся любое ещё удерживаемое, а если ничего не держат — null.
function pickHeld(input: Input, dirs: readonly DpadEntry[], current: DpadEntry | null): DpadEntry | null {
  const pressed = dirs.find((dir) => input.isPressed(dir.button));
  if (pressed) return pressed;
  if (current && input.isDown(current.button)) return current;
  return dirs.find((dir) => input.isDown(dir.button)) ?? null;
}

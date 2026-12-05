import { CounterEffect, drawText, measureText, type FrameBuffer, type Point, type Sprite } from 'age';
import { GOLD, RED, STACK_FLASH, STACK_GAIN } from '../palette.ts';
import type { Table } from '../table/table.ts';
import { BOT_SEATS, HUMAN, HUMAN_SEAT, PANEL_STACK, POT_POINT } from './layout.ts';

const DELTA_GAP = 4;

/** Левый верхний угол стека места на экране. */
export function stackPosition(seat: number): Point {
  if (seat === HUMAN_SEAT) return { x: HUMAN.nameX, y: HUMAN.nameY + 10 };
  const { panel } = BOT_SEATS[seat]!;
  return { x: panel.x + PANEL_STACK.x, y: panel.y + PANEL_STACK.y };
}

/**
 * Стеки игроков на экране. Модель стола меняется сразу, а показанное число —
 * с анимацией: ставки списываются сразу с «-N», выигрыш прилетает фишками из
 * банка и прибавляется с «+N».
 */
export class StackCounters {
  private readonly counters: CounterEffect[];
  /** Стеки модели, которые счётчики уже получили (сразу или фишками в полёте). */
  private readonly synced: number[];

  constructor(table: Table) {
    this.synced = table.players.map((p) => p.stack);
    this.counters = table.players.map((p, seat) => {
      const at = stackPosition(seat);
      return new CounterEffect(p.stack, { x: at.x + 8, y: at.y + 4 });
    });
  }

  /** Сравнить с моделью и запустить анимацию изменений. Прибавка бывает только из банка. */
  sync(table: Table): void {
    table.players.forEach((p, seat) => {
      const diff = p.stack - this.synced[seat]!;
      if (diff > 0) this.counters[seat]!.launch(POT_POINT, diff);
      else this.counters[seat]!.change(diff);
      this.synced[seat] = p.stack;
    });
  }

  update(): void {
    for (const counter of this.counters) counter.update();
  }

  /** Стек места: «$N», при изменении вспыхивает цветом, справа уплывает «+N» / «-N». Без дрожания `shakeX`: ставки частые, стек не должен дёргаться. */
  draw(screen: FrameBuffer, seat: number): void {
    const counter = this.counters[seat]!;
    const at = stackPosition(seat);
    const { flash } = counter;
    const text = `$${counter.shown}`;
    const color = flash === 'loss' ? RED : flash === 'gain' ? STACK_FLASH : GOLD;
    drawText(screen, at.x, at.y, text, color);
    const delta = counter.deltaLabel;
    if (delta) {
      const x = at.x + measureText(text).width + DELTA_GAP;
      drawText(screen, x, at.y + delta.offsetY, delta.text, delta.kind === 'gain' ? STACK_GAIN : RED);
    }
  }

  drawFlying(screen: FrameBuffer, chip: Sprite): void {
    for (const counter of this.counters) counter.drawFlying(screen, chip);
  }
}

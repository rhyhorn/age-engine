import { TICKS_PER_SECOND, easeInQuad } from 'age';

export type EnemyKind = 'walker' | 'flyer';

interface Spawn {
  readonly kind: EnemyKind;
  /** Тиков после предыдущего появления (для первого — после начала волны). */
  readonly delay: number;
}

/** Состав волны. Пока все волны одинаковые. */
const WAVE: readonly Spawn[] = [
  { kind: 'walker', delay: 0 },
  { kind: 'flyer', delay: 180 },
  { kind: 'walker', delay: 240 },
  { kind: 'flyer', delay: 180 },
  { kind: 'walker', delay: 240 },
];

/** Пауза перед волной, в том числе перед первой. */
const PAUSE_TICKS = 30 * TICKS_PER_SECOND;
/** Сколько после волны держится сообщение о её конце. */
const CLEARED_NOTICE_TICKS = 180;
/** За сколько после волны светает. */
const DAWN_TICKS = 180;

/** Расписание волн: пауза → враги выходят по одному → все убиты → снова пауза. */
export class Waves {
  private phase: 'pause' | 'wave' = 'pause';
  private ticks = 0;
  /** Сколько врагов текущей волны уже вышло. */
  private spawned = 0;
  private cleared = 0;

  /** Сколько волн отбито полностью. */
  get clearedCount(): number {
    return this.cleared;
  }

  get isWaveActive(): boolean {
    return this.phase === 'wave';
  }

  /** Доля прошедшего показа сообщения о конце волны от 0 до 1; null — показывать нечего. */
  get clearedNoticeProgress(): number | null {
    const isShown = this.phase === 'pause' && this.cleared > 0 && this.ticks < CLEARED_NOTICE_TICKS;
    return isShown ? this.ticks / CLEARED_NOTICE_TICKS : null;
  }

  /** Время суток от 0 (день) до 1 (ночь): темнеет к началу волны, светает после неё. */
  get night(): number {
    if (this.phase === 'wave') return 1;
    const dusk = easeInQuad(this.ticks / PAUSE_TICKS);
    const dawn = this.cleared > 0 ? 1 - this.ticks / DAWN_TICKS : 0;
    return Math.max(dusk, dawn);
  }

  /** Доля прошедшей паузы от 0 до 1; null — идёт волна. */
  get pauseProgress(): number | null {
    return this.phase === 'pause' ? this.ticks / PAUSE_TICKS : null;
  }

  /** `enemiesAlive` — сколько врагов на сцене. Возвращает врага, который выходит в этот тик. */
  update(enemiesAlive: number): EnemyKind | null {
    if (this.phase === 'wave' && this.spawned === WAVE.length) {
      if (enemiesAlive === 0) {
        this.cleared++;
        this.enter('pause');
      }
      return null;
    }

    this.ticks++;
    if (this.phase === 'pause') {
      if (this.ticks >= PAUSE_TICKS) this.enter('wave');
      return null;
    }

    const next = WAVE[this.spawned]!;
    if (this.ticks < next.delay) return null;
    this.spawned++;
    this.ticks = 0;
    return next.kind;
  }

  private enter(phase: 'pause' | 'wave'): void {
    this.phase = phase;
    this.ticks = 0;
    this.spawned = 0;
  }
}

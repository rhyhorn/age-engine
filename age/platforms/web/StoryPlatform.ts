import { TICKS_PER_SECOND } from 'age';
import { WebPlatform } from './WebPlatform.ts';

// Чуть больше шага: иначе из-за округления движок иногда не досчитал бы до целого шага.
const ONE_STEP_MS = 1000 / TICKS_PER_SECOND + 0.001;

/** Платформа для историй: время можно замедлить, остановить и двигать по шагу, сохранения не пишутся. */
export class StoryPlatform extends WebPlatform {
  speed = 1;
  isPaused = false;
  private time = 0;

  /** Продвинуть остановленную историю на один шаг логики. */
  stepOnce(): void {
    this.time += ONE_STEP_MS;
  }

  override now(): number {
    return this.time;
  }

  override run(step: () => void): void {
    let last = performance.now();
    super.run(() => {
      const now = performance.now();
      if (!this.isPaused) this.time += (now - last) * this.speed;
      last = now;
      step();
    });
  }

  // Замедленный звук приходил бы с разрывами.
  override submitAudio(samples: Float32Array): void {
    if (this.speed === 1 && !this.isPaused) super.submitAudio(samples);
  }

  // Истории запускают настоящие сцены, а те сохраняются: партию игрока они трогать не должны.
  override readSave(): string | null {
    return null;
  }

  override writeSave(): void {}
}

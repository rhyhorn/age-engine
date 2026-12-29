import { SAMPLE_RATE } from 'age';

/** Запас перед первым сэмплом: кадры приходят неровно, без него звук рвётся. */
const LEAD_SECONDS = 0.04;
/** Если звук накопился сильнее, он заметно отстаёт от картинки — лишнее пропускаем. */
const MAX_QUEUED_SECONDS = 0.15;

/** Проигрывает сэмплы движка: каждая порция встаёт на шкалу времени сразу за предыдущей. */
export class AudioOutput {
  private context: AudioContext | null = null;
  private playedUntil = 0;

  constructor() {
    // До первого действия пользователя браузер звук не включает.
    const unlock = () => this.unlock();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
  }

  submit(samples: Float32Array): void {
    const { context } = this;
    if (context?.state !== 'running') return;
    const { currentTime } = context;
    if (this.playedUntil < currentTime) this.playedUntil = currentTime + LEAD_SECONDS;
    if (this.playedUntil - currentTime > MAX_QUEUED_SECONDS) return;

    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start(this.playedUntil);
    this.playedUntil += buffer.duration;
  }

  private unlock(): void {
    try {
      this.context ??= new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' });
    } catch (e) {
      console.warn('Звук недоступен:', e);
      return;
    }
    if (this.context.state !== 'running') this.context.resume().catch((e: unknown) => console.warn('Звук не включился:', e));
  }
}

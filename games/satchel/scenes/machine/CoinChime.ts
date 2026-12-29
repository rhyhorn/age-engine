import type { Sound, SoundPlayer } from 'age';

/** Монеты одна за другой звенят всё выше — по нотам минорной пентатоники, в полутонах. */
const STEPS = [0, 3, 5, 7, 10, 12];
/** После такой паузы (в тиках) следующая монета снова звенит снизу. */
const SERIES_GAP = 30;
/** Чаще отдельные монеты уже не различить. */
const MIN_INTERVAL = 3;
const VOLUME = 0.5;

/** Звон монет, которые долетают до счётчика. */
export class CoinChime {
  private readonly sound: Sound;
  private step = 0;
  private quietTicks = SERIES_GAP;

  constructor(sound: Sound) {
    this.sound = sound;
  }

  /** `landed` — сколько монет долетело на этом тике. */
  update(audio: SoundPlayer, landed: number): void {
    this.quietTicks++;
    if (landed === 0 || this.quietTicks < MIN_INTERVAL) return;
    if (this.quietTicks > SERIES_GAP) this.step = 0;
    audio.play(this.sound, { volume: VOLUME, pitch: 2 ** (STEPS[this.step]! / 12) });
    this.step = Math.min(this.step + 1, STEPS.length - 1);
    this.quietTicks = 0;
  }
}

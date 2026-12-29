import type { SoundPlayer } from 'age';
import type { ReelSpin } from './ReelSpin.ts';
import type { Sounds } from '../../audio/sounds.ts';

const CLICK_VOLUME = 0.3;
const STOP_VOLUME = 0.6;
/** Каждый следующий барабан встаёт чуть глуше. */
const STOP_PITCH_STEP = 0.05;

/**
 * Прокрутка на слух: ряды щёлкают, вставший барабан стучит. Щёлкает только последний: он
 * крутится дольше всех, и трещотка замедляется до самого конца, а все пять слились бы в шум.
 */
export class ReelRattle {
  private readonly sounds: Sounds;
  private stopped = 0;

  constructor(sounds: Sounds) {
    this.sounds = sounds;
  }

  /** Вызывать после того, как барабаны продвинулись на тик. */
  update(audio: SoundPlayer, spins: readonly ReelSpin[]): void {
    const stopped = spins.filter((spin) => spin.isDone).length;
    if (stopped > this.stopped) {
      audio.play(this.sounds.reelStop, { volume: STOP_VOLUME, pitch: 1 - (stopped - 1) * STOP_PITCH_STEP });
    }
    this.stopped = stopped;
    if (spins.at(-1)?.hasPassedRow) this.click(audio);
  }

  /** Барабан сдвинулся на ряд — сам или рукой игрока. */
  click(audio: SoundPlayer): void {
    audio.play(this.sounds.reelClick, { volume: CLICK_VOLUME });
  }
}

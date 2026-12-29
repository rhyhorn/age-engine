import { clamp } from '../math/clamp.ts';
import type { Sound } from './Sound.ts';

/** Больше звуков разом не играет: каждый стоит времени кадра, а на слух это уже каша. */
export const MAX_VOICES = 8;

export interface PlayOptions {
  /** Громкость от 0 до 1. */
  readonly volume?: number;
  /** Во сколько раз выше звук (и во столько же короче): 2 — на октаву. */
  readonly pitch?: number;
}

/** То, что игра видит как `ctx.audio`. */
export interface SoundPlayer {
  /** Громкость всей игры от 0 до 1. */
  volume: number;
  play(sound: Sound, options?: PlayOptions): void;
  stopAll(): void;
}

interface Voice {
  readonly samples: Float32Array;
  readonly volume: number;
  readonly pitch: number;
  position: number;
}

/** Смешивает играющие звуки в один поток сэмплов, который движок отдаёт платформе. */
export class AudioMixer implements SoundPlayer {
  volume = 1;
  private voices: Voice[] = [];

  play(sound: Sound, { volume = 1, pitch = 1 }: PlayOptions = {}): void {
    if (!(pitch > 0)) throw new Error(`AudioMixer: высота ${pitch}`);
    // Свежий звук важнее: место освобождает тот, что начался раньше всех.
    if (this.voices.length === MAX_VOICES) this.voices.shift();
    this.voices.push({ samples: sound.samples, volume: clamp(volume, 0, 1), pitch, position: 0 });
  }

  stopAll(): void {
    this.voices = [];
  }

  /** Заполнить `out` следующими сэмплами. false — играть нечего, `out` не тронут. */
  render(out: Float32Array): boolean {
    if (this.voices.length === 0) return false;
    out.fill(0);
    for (const voice of this.voices) addVoice(out, voice, voice.volume * clamp(this.volume, 0, 1));
    // Один звук за пределы не выйдет: он и сам от -1 до 1.
    if (this.voices.length > 1) clip(out);
    this.voices = this.voices.filter(({ position, samples }) => position < samples.length);
    return true;
  }
}

function clip(out: Float32Array): void {
  for (let i = 0; i < out.length; i++) {
    const sample = out[i]!;
    if (sample > 1) out[i] = 1;
    else if (sample < -1) out[i] = -1;
  }
}

// Самые горячие циклы звука. В QuickJS `| 0` здесь на 20% быстрее Math.floor, а отдельный цикл без
// изменения высоты — вдвое быстрее общего.
function addVoice(out: Float32Array, voice: Voice, volume: number): void {
  const { samples, pitch } = voice;
  if (pitch === 1) {
    const { position } = voice;
    const count = Math.min(out.length, samples.length - position);
    for (let i = 0; i < count; i++) out[i]! += samples[position + i]! * volume;
    voice.position += count;
    return;
  }
  const last = samples.length - 1;
  let { position } = voice;
  const count = Math.min(out.length, Math.ceil((last - position) / pitch));
  for (let i = 0; i < count; i++) {
    // Между сэмплами — прямая, иначе звук с изменённой высотой шипит.
    const index = position | 0;
    const current = samples[index]!;
    out[i]! += (current + (samples[index + 1]! - current) * (position - index)) * volume;
    position += pitch;
  }
  voice.position = position >= last ? samples.length : position;
}

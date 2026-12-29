import { Random } from '../math/Random.ts';
import { SAMPLE_RATE, Sound } from './Sound.ts';

export type Wave = 'sine' | 'triangle' | 'square' | 'saw' | 'noise';

/** Один тон звука. Время — в секундах, частота — в герцах. */
export interface Tone {
  readonly wave: Wave;
  /** Для шума — как часто он меняется: чем ниже, тем глуше. */
  readonly frequency: number;
  /** К какой частоте тон плавно придёт к концу; без неё высота не меняется. */
  readonly endFrequency?: number;
  readonly seconds: number;
  /** Сколько ждать от начала звука. */
  readonly delay?: number;
  /** От 0 до 1. */
  readonly volume?: number;
  /** За сколько тон набирает громкость; совсем без разгона слышен щелчок. */
  readonly attack?: number;
  /** Сколько держится полная громкость, прежде чем тон начнёт затихать. */
  readonly hold?: number;
}

const DEFAULT_ATTACK = 0.002;
/** Шум одинаков при каждом запуске. */
const NOISE_SEED = 1;

/** Собрать звук из тонов: они складываются. Считается долго — делать это при загрузке, а не в игре. */
export function synthesize(tones: readonly Tone[]): Sound {
  const seconds = Math.max(0, ...tones.map(({ delay = 0, seconds }) => delay + seconds));
  const samples = new Float32Array(Math.ceil(seconds * SAMPLE_RATE));
  for (const tone of tones) addTone(samples, tone);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.max(-1, Math.min(1, samples[i]!));
  return new Sound(samples);
}

function addTone(samples: Float32Array, tone: Tone): void {
  const { wave, frequency, endFrequency = frequency, seconds, delay = 0, volume = 1, attack = DEFAULT_ATTACK, hold = 0 } = tone;
  const start = Math.round(delay * SAMPLE_RATE);
  const count = Math.min(Math.round(seconds * SAMPLE_RATE), samples.length - start);
  const fadeStart = attack + hold;
  const random = new Random(NOISE_SEED);
  let noise = random.next() * 2 - 1;
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const time = i / SAMPLE_RATE;
    let level = volume;
    if (time < attack) level *= time / attack;
    else if (time > fadeStart) {
      const left = (seconds - time) / (seconds - fadeStart);
      // Квадрат: сперва затихает быстро, потом долго тает — как у звона.
      level *= left * left;
    }
    samples[start + i]! += level * (wave === 'noise' ? noise : waveAt(wave, phase));
    phase += (frequency + ((endFrequency - frequency) * i) / count) / SAMPLE_RATE;
    if (phase >= 1) {
      phase %= 1;
      noise = random.next() * 2 - 1;
    }
  }
}

/** Значение волны; `phase` — доля периода от 0 до 1. */
function waveAt(wave: Exclude<Wave, 'noise'>, phase: number): number {
  switch (wave) {
    case 'sine':
      return Math.sin(phase * 2 * Math.PI);
    case 'triangle':
      return 1 - 4 * Math.abs(((phase + 0.25) % 1) - 0.5);
    case 'square':
      return phase < 0.5 ? 1 : -1;
    case 'saw':
      return phase * 2 - 1;
  }
}

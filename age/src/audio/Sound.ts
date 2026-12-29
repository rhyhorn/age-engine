/** Звук движка — моно с этой частотой. На шаг логики приходится целое число сэмплов. */
export const SAMPLE_RATE = 24000;

/** Готовый звук в памяти: сэмплы от -1 до 1. */
export class Sound {
  readonly samples: Float32Array;

  constructor(samples: Float32Array) {
    this.samples = samples;
  }

  /** Длительность в секундах. */
  get seconds(): number {
    return this.samples.length / SAMPLE_RATE;
  }
}

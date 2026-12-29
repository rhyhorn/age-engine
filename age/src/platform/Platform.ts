import type { Rasterizer } from "../graphics/Rasterizer.ts";
import type { InputState } from "../input/InputState.ts";

/**
 * Единственная точка контакта ядра движка с внешним миром.
 * Реализации: age/platforms/web, (позже) native, headless.
 * Интерфейс намеренно узкий, чтобы его можно было реализовать и на C.
 */
export interface Platform {
  /** Показать кадр (320×240, раскладка RGBA, см. graphics/color.ts). */
  present(frame: Uint32Array): void;
  /** Снимок кнопок консоли на этот шаг. */
  readInput(): InputState;
  /**
   * Проиграть сэмплы (моно, `SAMPLE_RATE`, от -1 до 1) сразу за прежними; массив движок
   * использует снова. В тишине вызовов нет.
   */
  submitAudio(samples: Float32Array): void;
  /** Загрузить ресурс игры как сырые байты. */
  loadAsset(path: string): Promise<Uint8Array>;
  /** Сохранение этой игры, как его записал `writeSave`, или null, если его нет. */
  readSave(): string | null;
  /**
   * Записать сохранение вместо прежнего; null — стереть. Сбой записи игру не прерывает:
   * платформа сообщает о нём сама. Прерванная запись не должна портить прежнее сохранение.
   */
  writeSave(data: string | null): void;
  /** Монотонное время в миллисекундах. */
  now(): number;
  /** Платформа крутит цикл и вызывает step на каждом кадре дисплея. */
  run(step: () => void): void;
  /** Занятая куча JS в байтах, если платформа умеет её измерять; иначе null. */
  memoryUsage?(): number | null;
  /** Быстрые циклы рисования (нативный код). Нет — движок рисует на JS. */
  readonly rasterizer?: Rasterizer;
}

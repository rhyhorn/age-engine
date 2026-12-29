import type { Rasterizer } from "age";

/**
 * Функции, которые нативный хост (C + QuickJS) кладёт в глобальный объект
 * `ageHost` до запуска картриджа. Контракт описан в README.md рядом.
 */
export interface AgeHost {
  /** Включить оверлей отладки сразу при старте. */
  readonly debug: boolean;
  /** Показать кадр 320×240 в раскладке RGBA. Хост копирует его сразу. */
  present(frame: Uint32Array): void;
  /** Нажатые кнопки — маска в раскладке `Button` движка. */
  buttons(): number;
  /** Была ли с прошлого вызова нажата системная клавиша отладки. */
  debugToggled(): boolean;
  /** Проиграть сэмплы: моно, 24000 Гц, от -1 до 1. Хост копирует их сразу. Нет у хостов, собранных до появления звука. */
  submitAudio?(samples: Float32Array): void;
  /** Прочитать файл картриджа (путь относительно папки картриджа). Нет файла — исключение. */
  readFile(path: string): ArrayBuffer;
  /** Сохранение игры или null, если его нет или хост запущен без --save. */
  readSave(): string | null;
  /** Записать сохранение; null — стереть. О сбое хост пишет в stderr, исключения нет. */
  writeSave(data: string | null): void;
  /** Монотонное время, мс. */
  now(): number;
  /** Занятая память QuickJS, байт. */
  memoryUsage(): number;
  /** Запомнить функцию кадра; хост вызывает её на каждом кадре дисплея. */
  run(step: () => void): void;
  /** Фатальная ошибка картриджа: хост выводит сообщение и завершается. */
  fatal(message: string): void;
  /** Циклы рисования на C; нет — движок рисует на JS (хост запущен с --no-raster). */
  readonly raster?: Rasterizer;
}

export function getHost(): AgeHost {
  const host = (globalThis as { ageHost?: AgeHost }).ageHost;
  if (!host) throw new Error("ageHost не найден: картридж запущен не нативным хостом");
  return host;
}

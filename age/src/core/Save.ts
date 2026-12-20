import type { Platform } from '../platform/Platform.ts';

export const DEFAULT_SAVE_VERSION = 1;

/** Сохранение игры: одно на игру, данные — любое значение, которое переживает JSON. */
export class Save {
  private readonly platform: Platform;
  private readonly version: number;

  constructor(platform: Platform, version: number = DEFAULT_SAVE_VERSION) {
    this.platform = platform;
    this.version = version;
  }

  /**
   * Сохранённые данные или null, если сохранения нет, оно повреждено или записано с другой
   * версией. Тип — unknown: файл могли изменить снаружи, поэтому игра проверяет его сама.
   */
  read(): unknown {
    const text = this.platform.readSave();
    if (text === null) return null;
    let saved: unknown;
    try {
      saved = JSON.parse(text);
    } catch {
      return null;
    }
    if (typeof saved !== 'object' || saved === null) return null;
    const { version, data } = saved as { version?: unknown; data?: unknown };
    return version === this.version ? (data ?? null) : null;
  }

  write(data: unknown): void {
    this.platform.writeSave(JSON.stringify({ version: this.version, data }));
  }

  clear(): void {
    this.platform.writeSave(null);
  }
}

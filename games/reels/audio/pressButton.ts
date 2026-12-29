import { Button, type SceneContext } from 'age';
import type { Sounds } from './sounds.ts';

const VOLUME = 0.55;

/**
 * Нажата ли кнопка автомата (A); если да, она щёлкает. Спрашивать, только когда кнопка что-то
 * сделает: погашенная молчит.
 */
export function pressButton({ input, audio }: SceneContext, { button }: Sounds): boolean {
  if (!input.isPressed(Button.A)) return false;
  audio.play(button, { volume: VOLUME });
  return true;
}

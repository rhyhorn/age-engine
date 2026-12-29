import { buttonIcons, richText, type RichText } from 'age';
import { HUD_BG, TEXT_DIM } from '../palette.ts';

/** Подсказки с иконками кнопок — разобраны один раз при старте. */
export interface Hints {
  readonly controls: RichText;
  readonly start: RichText;
  readonly tryAgain: RichText;
}

export function createHints(): Hints {
  const rich = richText({ icons: buttonIcons({ fill: TEXT_DIM, letter: HUD_BG }) });
  return {
    controls: rich('{@dpad} MOVE   {@a}{@b}{@x}{@y} SHOOT'),
    start: rich('PRESS {@a}'),
    tryAgain: rich('PRESS {@a} TO TRY AGAIN'),
  };
}

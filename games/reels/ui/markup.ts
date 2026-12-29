import { richText } from 'age';
import { COINS_GAIN, COINS_LOSS, GHOST, TAG_LIVING, TEXT_RARE, TEXT_SPINS, TEXT_SYMBOL } from '../palette.ts';

/**
 * Текст с цветами по смыслу: `{coins:25 coins}`. Один смысл — один цвет на всех экранах:
 * `coins` — монеты, `spins` — пуски и сроки, `gain` — что игрок получит, `symbol` и
 * `rare` — название обычного и редкого символа, `loss` — что пропадёт,
 * `living` — живые.
 */
export const markup = richText({
  colors: { coins: COINS_GAIN, spins: TEXT_SPINS, gain: GHOST, symbol: TEXT_SYMBOL, rare: TEXT_RARE, loss: COINS_LOSS, living: TAG_LIVING },
});

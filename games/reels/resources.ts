import { buttonIcons, richText, Sprite, type Assets, type RichText } from 'age';
import { BUTTON, BUTTON_OFF, BUTTON_OFF_TEXT, BUTTON_TEXT, CABINET, HINT } from './palette.ts';
import { sliceSymbols, type SymbolSprites } from './view/symbolSprites.ts';

export interface Resources {
  readonly symbols: SymbolSprites;
  readonly coin: Sprite;
  /** Надписи на кнопке автомата; `spinOff` — для погашенной. */
  readonly buttonLabels: { readonly spin: RichText; readonly spinOff: RichText; readonly take: RichText };
  readonly hints: { readonly openInventory: RichText; readonly close: RichText; readonly menu: RichText };
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [gold, bee, flower, coin] = await Promise.all([
    assets.loadImage('sprites/gold.png'),
    assets.loadImage('sprites/bee.png'),
    assets.loadImage('sprites/flower.png'),
    assets.loadImage('sprites/coin.png'),
  ]);
  const ready = richText({ icons: buttonIcons({ fill: BUTTON_TEXT, letter: BUTTON }) });
  const off = richText({ icons: buttonIcons({ fill: BUTTON_OFF_TEXT, letter: BUTTON_OFF }) });
  const hint = richText({ icons: buttonIcons({ fill: HINT, letter: CABINET }) });
  return {
    symbols: sliceSymbols({ gold, bee, flower }),
    coin: new Sprite(coin),
    buttonLabels: { spin: ready('{@a} SPIN'), spinOff: off('{@a} SPIN'), take: ready('{@a} TAKE') },
    hints: { openInventory: hint('{@x} INVENTORY'), close: hint('{@b} CLOSE'), menu: hint('{@start} MENU') },
  };
}

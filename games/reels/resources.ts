import { buttonIcons, richText, Sprite, spriteSheet, type Assets, type RichText } from 'age';
import { BUTTON, BUTTON_OFF, BUTTON_OFF_TEXT, BUTTON_TEXT, CABINET, HINT } from './palette.ts';
import { ARTIFACT_IDS, type ArtifactId } from './machine/artifacts.ts';
import type { Reward } from './machine/RunMap.ts';
import { SYMBOL_IDS, type SymbolId } from './machine/symbols.ts';
import type { ShiftIcon } from './view/ShiftCounter.ts';
import { sliceSymbols, type SymbolSprites } from './view/symbolSprites.ts';

export interface Resources {
  readonly symbols: SymbolSprites;
  readonly artifacts: Readonly<Record<ArtifactId, Sprite>>;
  /** Метки над живыми, которые превратятся при подсчёте; ключ — в кого. */
  readonly convertMarks: Readonly<Partial<Record<SymbolId, Sprite>>>;
  readonly coin: Sprite;
  readonly shiftIcon: ShiftIcon;
  /** Значки наград на карте. */
  readonly rewardIcons: Readonly<Record<Reward, Sprite>>;
  /** Колонны по бокам автомата; кадры огня в их чашах — по кругу. */
  readonly columns: { readonly column: Sprite; readonly flame: readonly Sprite[] };
  readonly river: {
    /** Кадры толчка шестом по кругу; первый — лодка стоит. */
    readonly boat: readonly Sprite[];
    /** Что стоит на берегах; повтор в списке — чаще встречается. */
    readonly decor: readonly Sprite[];
    readonly mist: readonly Sprite[];
    readonly lantern: { readonly lit: Sprite; readonly unlit: Sprite };
    /** Врата на месте финальной точки. */
    readonly gate: Sprite;
  };
  /** Надписи на кнопке автомата; `…Off` — для погашенной. */
  readonly buttonLabels: {
    readonly spin: RichText;
    readonly spinOff: RichText;
    readonly take: RichText;
    readonly remove: RichText;
    readonly count: RichText;
    readonly enter: RichText;
    readonly enterOff: RichText;
    readonly toMap: RichText;
    readonly newGame: RichText;
  };
  readonly hints: {
    readonly openInventory: RichText;
    readonly close: RichText;
    readonly menu: RichText;
    readonly skip: RichText;
    readonly previousTab: RichText;
    readonly nextTab: RichText;
  };
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [symbolSheets, artifactImages, coin, shift, removeIcon, rareIcon, bag, menu, back, column, flame, boat, tree, sapling, gravestone, cross, skull, lantern, gate, mist, skullMark, dropMark] = await Promise.all([
    // Лист символа называется по его id.
    Promise.all(SYMBOL_IDS.map((id) => assets.loadImage(`sprites/${id}.png`))),
    Promise.all(ARTIFACT_IDS.map((id) => assets.loadImage(`sprites/artifact-${id}.png`))),
    assets.loadImage('sprites/coin.png'),
    assets.loadImage('sprites/shift.png'),
    assets.loadImage('sprites/reward-remove.png'),
    assets.loadImage('sprites/reward-rare.png'),
    assets.loadImage('sprites/hint-bag.png'),
    assets.loadImage('sprites/hint-menu.png'),
    assets.loadImage('sprites/hint-back.png'),
    assets.loadImage('sprites/column.png'),
    assets.loadImage('sprites/flame.png'),
    assets.loadImage('sprites/boat.png'),
    assets.loadImage('sprites/dead-tree.png'),
    assets.loadImage('sprites/dead-sapling.png'),
    assets.loadImage('sprites/gravestone.png'),
    assets.loadImage('sprites/cross.png'),
    assets.loadImage('sprites/skull.png'),
    assets.loadImage('sprites/lantern.png'),
    assets.loadImage('sprites/gate.png'),
    assets.loadImage('sprites/mist.png'),
    assets.loadImage('sprites/mark-skull.png'),
    assets.loadImage('sprites/mark-drop.png'),
  ]);
  const [normal, bright, empty] = spriteSheet(shift, 13, 14);
  const [lit, unlit] = spriteSheet(lantern, 7, 13);
  const ready = richText({ icons: buttonIcons({ fill: BUTTON_TEXT, letter: BUTTON }) });
  const off = richText({ icons: buttonIcons({ fill: BUTTON_OFF_TEXT, letter: BUTTON_OFF }) });
  const pictures = { bag: new Sprite(bag), menu: new Sprite(menu), back: new Sprite(back) };
  const hint = richText({ icons: { ...buttonIcons({ fill: HINT, letter: CABINET }), ...pictures } });
  return {
    symbols: sliceSymbols(symbolSheets),
    artifacts: Object.fromEntries(
      ARTIFACT_IDS.map((id, index) => [id, new Sprite(artifactImages[index]!)]),
    ) as Record<ArtifactId, Sprite>,
    convertMarks: { ghost: new Sprite(skullMark), drowned: new Sprite(dropMark) },
    coin: new Sprite(coin),
    shiftIcon: { normal: normal!, bright: bright!, empty: empty! },
    rewardIcons: { remove: new Sprite(removeIcon), rare: new Sprite(rareIcon), shifts: normal! },
    columns: { column: new Sprite(column), flame: spriteSheet(flame, 16, 16) },
    river: {
      boat: spriteSheet(boat, 36, 32),
      decor: [tree, tree, sapling, sapling, gravestone, cross, skull].map((image) => new Sprite(image)),
      mist: spriteSheet(mist, 56, 9),
      lantern: { lit: lit!, unlit: unlit! },
      gate: new Sprite(gate),
    },
    buttonLabels: {
      spin: ready('{@a} SPIN'),
      spinOff: off('{@a} SPIN'),
      take: ready('{@a} TAKE'),
      remove: ready('{@a} REMOVE'),
      count: ready('{@a} COUNT'),
      enter: ready('{@a} ENTER'),
      enterOff: off('{@a} ENTER'),
      toMap: ready('{@a} MAP'),
      newGame: ready('{@a} NEW GAME'),
    },
    hints: {
      openInventory: hint('{@x} {@bag}'),
      close: hint('{@b} {@back}'),
      menu: hint('{@menu}'),
      skip: hint('HOLD {@b} SKIP'),
      previousTab: hint('{@l}'),
      nextTab: hint('{@r}'),
    },
  };
}

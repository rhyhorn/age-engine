import { buttonIcons, richText, Sprite, spriteSheet, type Assets, type RichText } from 'age';
import { createSounds, type Sounds } from './audio/sounds.ts';
import { BUTTON, BUTTON_OFF, BUTTON_OFF_TEXT, BUTTON_TEXT, CABINET, HINT } from './palette.ts';
import { ARTIFACT_IDS, type ArtifactId } from './entities/artifacts.ts';
import type { Reward } from './rules/RunMap.ts';
import { SYMBOL_IDS, type SymbolId } from './entities/symbols/symbols.ts';
import { createBones } from './ui/bones.ts';
import { shrinkSymbols } from './entities/symbols/miniSymbols.ts';
import { RiverStore } from './scenes/map/RiverStore.ts';
import type { ShiftIcon } from './ui/ShiftCounter.ts';
import { sliceSymbols, type SymbolSprites } from './entities/symbols/symbolSprites.ts';

export interface Resources {
  readonly sounds: Sounds;
  readonly symbols: SymbolSprites;
  /** Символы для клеток рюкзака. */
  readonly miniSymbols: Readonly<Record<SymbolId, Sprite>>;
  readonly artifacts: Readonly<Record<ArtifactId, Sprite>>;
  /** Метки над живыми, которые превратятся при подсчёте; ключ — в кого. */
  readonly victimMarks: { readonly skull: Sprite; readonly drop: Sprite };
  readonly coin: Sprite;
  readonly shiftIcon: ShiftIcon;
  /** Значки наград на карте. */
  readonly rewardIcons: Readonly<Record<Reward, Sprite>>;
  /** Колонны по бокам автомата; кадры огня в их чашах — по кругу. */
  readonly columns: { readonly column: Sprite; readonly flame: readonly Sprite[] };
  /** Кости на корпусе — картинка во весь экран. */
  readonly bones: Sprite;
  readonly river: {
    /** Кадры толчка шестом по кругу; первый — лодка стоит. */
    readonly boat: readonly Sprite[];
    readonly store: RiverStore;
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
    readonly count: RichText;
    readonly enter: RichText;
    readonly enterOff: RichText;
    readonly loot: RichText;
    readonly toMap: RichText;
    readonly newGame: RichText;
  };
  readonly hints: {
    readonly openInventory: RichText;
    readonly close: RichText;
    readonly menu: RichText;
    /** Укладка рюкзака с пустой рукой. */
    readonly grab: RichText;
    readonly done: RichText;
    /** Рядом остались предметы, поэтому выход — удержанием. */
    readonly holdDone: RichText;
    /** Укладка с предметом в руке. */
    readonly put: RichText;
    readonly turn: RichText;
    readonly back: RichText;
    /** Заменить добычу за сдвиг; `…Off` — сдвигов нет. */
    readonly reroll: RichText;
    readonly rerollOff: RichText;
    readonly previousTab: RichText;
    readonly nextTab: RichText;
  };
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [symbolSheets, artifactImages, coin, shift, artifactIcon, bag, menu, back, column, flame, boat, tree, sapling, gravestone, cross, skull, lantern, gate, mist, skullMark, dropMark, bones, moonAwake] = await Promise.all([
    // Лист символа называется по его id.
    Promise.all(SYMBOL_IDS.map((id) => assets.loadImage(`sprites/${id}.png`))),
    Promise.all(ARTIFACT_IDS.map((id) => assets.loadImage(`sprites/artifact-${id}.png`))),
    assets.loadImage('sprites/coin.png'),
    assets.loadImage('sprites/shift.png'),
    assets.loadImage('sprites/reward-artifact.png'),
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
    assets.loadImage('sprites/bones.png'),
    assets.loadImage('sprites/moon-awake.png'),
  ]);
  const [normal, bright, empty] = spriteSheet(shift, 13, 14);
  const [lit, unlit] = spriteSheet(lantern, 7, 13);
  const ready = richText({ icons: buttonIcons({ fill: BUTTON_TEXT, letter: BUTTON }) });
  const off = richText({ icons: buttonIcons({ fill: BUTTON_OFF_TEXT, letter: BUTTON_OFF }) });
  const pictures = { bag: new Sprite(bag), menu: new Sprite(menu), back: new Sprite(back), shift: normal! };
  const hint = richText({ icons: { ...buttonIcons({ fill: HINT, letter: CABINET }), ...pictures } });
  const hintOff = richText({ icons: { ...buttonIcons({ fill: BUTTON_OFF_TEXT, letter: CABINET }), shift: empty! } });
  const symbols = sliceSymbols(symbolSheets, moonAwake);
  return {
    sounds: createSounds(),
    symbols,
    miniSymbols: shrinkSymbols(symbols),
    artifacts: Object.fromEntries(
      ARTIFACT_IDS.map((id, index) => [id, new Sprite(artifactImages[index]!)]),
    ) as Record<ArtifactId, Sprite>,
    victimMarks: { skull: new Sprite(skullMark), drop: new Sprite(dropMark) },
    coin: new Sprite(coin),
    shiftIcon: { normal: normal!, bright: bright!, empty: empty! },
    rewardIcons: { artifact: new Sprite(artifactIcon), shifts: normal! },
    columns: { column: new Sprite(column), flame: spriteSheet(flame, 16, 16) },
    bones: createBones(bones),
    river: {
      boat: spriteSheet(boat, 36, 32),
      store: new RiverStore(
        [tree, tree, sapling, sapling, gravestone, cross, skull].map((image) => new Sprite(image)),
      ),
      mist: spriteSheet(mist, 56, 9),
      lantern: { lit: lit!, unlit: unlit! },
      gate: new Sprite(gate),
    },
    buttonLabels: {
      spin: ready('{@a} SPIN'),
      spinOff: off('{@a} SPIN'),
      take: ready('{@a} TAKE'),
      count: ready('{@a} COUNT'),
      enter: ready('{@a} ENTER'),
      enterOff: off('{@a} ENTER'),
      loot: ready('{@a} LOOT'),
      toMap: ready('{@a} MAP'),
      newGame: ready('{@a} NEW GAME'),
    },
    hints: {
      openInventory: hint('{@x} {@bag}'),
      close: hint('{@b} {@back}'),
      menu: hint('{@menu}'),
      grab: hint('{@a} TAKE'),
      done: hint('{@x} DONE'),
      holdDone: hint('HOLD {@x} DONE'),
      put: hint('{@a} PUT'),
      turn: hint('{@l}{@r} TURN'),
      back: hint('{@b} BACK'),
      reroll: hint('{@y} REROLL {@shift}1'),
      rerollOff: hintOff('{@y} REROLL {@shift}1'),
      previousTab: hint('{@l}'),
      nextTab: hint('{@r}'),
    },
  };
}

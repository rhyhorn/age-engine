import { buttonIcons, richText, spriteSheet, type Assets, type Bitmap, type RichText, type Sprite } from 'age';
import { PANEL_BG, TEXT_DIM } from './palette.ts';
import { DARK, KINDS, LIGHT, type Kind, type Side } from './rules/piece.ts';
import { HEX_HEIGHT, HEX_WIDTH, TILE_HEIGHT } from './view/layout.ts';

export interface Markers {
  readonly cursor: Sprite;
  readonly target: Sprite;
  readonly lastMove: Sprite;
  readonly emptySlot: Sprite;
}

/** Подсказки с иконками кнопок — разобраны один раз при загрузке. */
export interface Hints {
  readonly browse: RichText;
  readonly tray: RichText;
  readonly target: RichText;
  readonly pass: RichText;
  readonly confirm: RichText;
  readonly back: RichText;
}

export interface Resources {
  /** Фишки по сторонам и видам. */
  readonly tiles: readonly [Record<Kind, Sprite>, Record<Kind, Sprite>];
  readonly markers: Markers;
  readonly seabed: Bitmap;
  readonly hints: Hints;
}

export async function loadResources(assets: Assets): Promise<Resources> {
  const [tileSheet, markerSheet, seabed] = await Promise.all([
    assets.loadImage('sprites/tiles.png'),
    assets.loadImage('sprites/markers.png'),
    assets.loadImage('backgrounds/seabed.png'),
  ]);

  const tiles = spriteSheet(tileSheet, HEX_WIDTH, TILE_HEIGHT);
  const sideTiles = (side: Side) =>
    Object.fromEntries(KINDS.map((kind, i) => [kind, tiles[side * KINDS.length + i]!])) as Record<Kind, Sprite>;
  const [cursor, target, lastMove, emptySlot] = spriteSheet(markerSheet, HEX_WIDTH, HEX_HEIGHT);

  const rich = richText({ icons: buttonIcons({ fill: TEXT_DIM, letter: PANEL_BG }) });
  return {
    tiles: [sideTiles(LIGHT), sideTiles(DARK)],
    markers: { cursor: cursor!, target: target!, lastMove: lastMove!, emptySlot: emptySlot! },
    seabed,
    hints: {
      browse: rich('{@a} MOVE  {@x} ADD  {@l}{@r} NEXT  {@start} MENU'),
      tray: rich('{@vertical} CHOOSE  {@a} TAKE  {@b} BACK'),
      target: rich('{@a} PUT  {@l}{@r} NEXT  {@b} BACK'),
      pass: rich('{@a} PASS  {@start} MENU'),
      confirm: rich('{@a} OK'),
      back: rich('{@b} BACK'),
    },
  };
}

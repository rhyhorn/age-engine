import {
  Button,
  drawText,
  drawTextCentered,
  slideRight,
  type FrameBuffer,
  type Scene,
  type SceneContext,
} from 'age';
import { ACCENT, PANEL_BG, TEXT, TEXT_DIM } from '../palette.ts';
import type { Resources } from '../resources.ts';
import { KINDS, LIGHT } from '../entities/piece.ts';
import { PIECE_NAME, PIECE_RULE } from '../ui/pieceInfo.ts';
import { TitleScene } from './TitleScene.ts';

const GENERAL_RULES = [
  'Fill all 6 spaces around the rival pearl to win.',
  'Each turn add a tile or move one.',
  'A new tile may touch only your own tiles.',
  'Add your pearl by your 4th turn: until then',
  'your tiles can not move.',
  'The reef must never split, and tiles can not',
  'squeeze through narrow gaps.',
];
const RULES_TOP = 20;
const RULE_PITCH = 10;
const PIECES_TOP = 94;
const PIECE_PITCH = 25;
const TILE_LEFT = 16;
const TEXT_LEFT = 46;

export class RulesScene implements Scene {
  private readonly resources: Resources;

  constructor(resources: Resources) {
    this.resources = resources;
  }

  update({ input, scenes }: SceneContext): void {
    const isClosed = [Button.A, Button.B, Button.Start].some((button) => input.isPressed(button));
    if (isClosed) scenes.switchTo(new TitleScene(this.resources), slideRight());
  }

  draw(screen: FrameBuffer): void {
    screen.clear(PANEL_BG);
    drawTextCentered(screen, 6, 'HOW TO PLAY', ACCENT);
    GENERAL_RULES.forEach((rule, i) => drawText(screen, TILE_LEFT, RULES_TOP + i * RULE_PITCH, rule, TEXT));
    KINDS.forEach((kind, i) => {
      const top = PIECES_TOP + i * PIECE_PITCH;
      const text = [{ text: `${PIECE_NAME[kind]} `, color: ACCENT }, { text: PIECE_RULE[kind] }];
      screen.drawSprite(this.resources.tiles[LIGHT][kind], TILE_LEFT, top);
      drawText(screen, TEXT_LEFT, top + 8, text, TEXT);
    });
    drawTextCentered(screen, 224, this.resources.hints.back, TEXT_DIM);
  }
}

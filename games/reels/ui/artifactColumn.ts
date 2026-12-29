import { drawPanel, type FrameBuffer, type PanelStyle, type Point, type Sprite } from 'age';
import type { ArtifactId } from '../entities/artifacts/artifacts.ts';
import { REEL_BORDER, TOOLTIP } from '../palette.ts';
import { FIELD_X, FIELD_Y } from './layout.ts';

export const NICHE_SIZE = 18;
const NICHE_PITCH = 19;
const NICHE_X = FIELD_X / 2 - 1 - NICHE_SIZE / 2;
const FIRST_NICHE_Y = FIELD_Y + 33;
const NICHE_STYLE: PanelStyle = { borders: [REEL_BORDER], fill: TOOLTIP };

export type ArtifactSprites = Readonly<Record<ArtifactId, Sprite>>;

/** Артефакты партии в нишах левой колонны, сверху вниз. */
export function drawArtifacts(screen: FrameBuffer, sprites: ArtifactSprites, artifacts: readonly ArtifactId[]): void {
  artifacts.forEach((artifact, index) => {
    drawNiche(screen, NICHE_X, nicheY(index), sprites[artifact]);
  });
}

/** Центр ниши колонны, куда встаёт артефакт с этим номером. */
export function nicheCenter(index: number): Point {
  return { x: NICHE_X + NICHE_SIZE / 2, y: nicheY(index) + NICHE_SIZE / 2 };
}

function nicheY(index: number): number {
  return FIRST_NICHE_Y + index * NICHE_PITCH;
}

export function drawNiche(screen: FrameBuffer, x: number, y: number, sprite: Sprite): void {
  drawPanel(screen, x, y, NICHE_SIZE, NICHE_SIZE, NICHE_STYLE);
  screen.drawSprite(sprite, x + 1, y + 1);
}

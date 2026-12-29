import { blink, Button, clamp, drawCorners, drawTextCentered, type CornersStyle, type FrameBuffer, type Input, type Point } from 'age';
import type { ArtifactId } from '../../entities/artifacts/artifacts.ts';
import { COINS, CURSOR, REEL, REEL_SLOT } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { NICHE_SIZE } from '../../ui/artifactColumn.ts';
import { drawArtifactRow } from '../../ui/artifactList.ts';
import { FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from '../../ui/layout.ts';

const TITLE_Y = FIELD_Y + 18;
const ROW_X = FIELD_X + 6;
const ROW_WIDTH = FIELD_WIDTH - 12;
const ROW_HEIGHT = 28;
const ROW_PITCH = 36;
const FIRST_ROW_Y = FIELD_Y + 42;
const PADDING = (ROW_HEIGHT - NICHE_SIZE) / 2;
const CURSOR_STYLE: CornersStyle = { color: CURSOR, length: 7, thickness: 2 };
const CURSOR_PULSE_TICKS = 24;

/** Выбор артефакта за пройденную точку: пропустить нельзя. Выбранный забирает сцена. */
export class ArtifactChoice {
  private readonly choices: readonly ArtifactId[];
  private index = 0;

  constructor(choices: readonly ArtifactId[]) {
    this.choices = choices;
  }

  get selected(): ArtifactId {
    return this.choices[this.index]!;
  }

  /** Центр рисунка выбранного артефакта на экране. */
  get selectedCenter(): Point {
    const offset = PADDING + NICHE_SIZE / 2;
    return { x: ROW_X + offset, y: rowY(this.index) + offset };
  }

  update(input: Input): void {
    const step = Number(input.isRepeated(Button.Down)) - Number(input.isRepeated(Button.Up));
    this.index = clamp(this.index + step, 0, this.choices.length - 1);
  }

  draw(screen: FrameBuffer, { artifacts }: Resources, tick: number): void {
    screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
    drawTextCentered(screen, TITLE_Y, 'CHOOSE AN ARTIFACT', COINS);
    this.choices.forEach((artifact, index) => {
      screen.fillRect(ROW_X, rowY(index), ROW_WIDTH, ROW_HEIGHT, REEL_SLOT);
      drawArtifactRow(screen, ROW_X + PADDING, rowY(index) + PADDING, artifacts, artifact);
    });
    const offset = blink(tick, CURSOR_PULSE_TICKS) ? 0 : 1;
    const y = rowY(this.index) - offset;
    drawCorners(screen, ROW_X - offset, y, ROW_WIDTH + offset * 2, ROW_HEIGHT + offset * 2, CURSOR_STYLE);
  }
}

function rowY(index: number): number {
  return FIRST_ROW_Y + index * ROW_PITCH;
}

import { drawText, drawTextCentered, LINE_HEIGHT, type FrameBuffer, type RichText } from 'age';
import { ARTIFACT_IDS, type ArtifactId } from '../entities/artifacts.ts';
import { HINT } from '../palette.ts';
import { drawNiche, NICHE_SIZE, type ArtifactSprites } from './artifactColumn.ts';
import { FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';
import { markup } from './markup.ts';

const LIST_X = FIELD_X + 12;
const LIST_Y = FIELD_Y + 20;
const ROW_PITCH = 23;
const TEXT_GAP = 7;

/** Название и правило: каждое — в одну строку, до 32 знаков, чтобы все артефакты помещались без прокрутки. */
const DESCRIPTIONS: Readonly<Record<ArtifactId, readonly [name: string, effect: string]>> = {
  tide: ['TIDE', '{symbol:DROWNED} and {symbol:OAR}: {gain:2 bottom rows}'],
  fullMoon: ['FULL MOON', '{symbol:MOTH} counts {symbol:LILY} {gain:diagonally}'],
  scarecrow: ['SCARECROW', '{symbol:RAVENS} {gain:no longer fear} each other'],
  longWick: ['LONG WICK', '{symbol:CANDLE} burns every {spins:2nd spin}'],
  kindSpade: ['KIND SPADE', '{symbol:GRAVEDIGGER}: {gain:double} per {symbol:OBOL}'],
  charonHand: ["CHARON'S HAND", 'Each spin, first turn is {gain:free}'],
};

const LINES = new Map<ArtifactId, readonly RichText[]>(
  ARTIFACT_IDS.map((id) => {
    const [name, effect] = DESCRIPTIONS[id];
    return [id, [markup(`{coins:${name}}`), markup(effect)]];
  }),
);

/** Раздел инвентаря: все артефакты партии сразу с описаниями. */
export function drawArtifactList(screen: FrameBuffer, sprites: ArtifactSprites, artifacts: readonly ArtifactId[]): void {
  if (artifacts.length === 0) {
    drawTextCentered(screen, FIELD_Y + FIELD_HEIGHT / 2, 'No artifacts yet', HINT, FIELD_X, FIELD_WIDTH);
    return;
  }
  artifacts.forEach((artifact, index) => {
    drawArtifactRow(screen, LIST_X, LIST_Y + index * ROW_PITCH, sprites, artifact);
  });
}

/** Рисунок артефакта в нише, справа — название и правило. */
export function drawArtifactRow(
  screen: FrameBuffer,
  x: number,
  y: number,
  sprites: ArtifactSprites,
  artifact: ArtifactId,
): void {
  drawNiche(screen, x, y, sprites[artifact]);
  const textX = x + NICHE_SIZE + TEXT_GAP;
  LINES.get(artifact)!.forEach((line, row) => drawText(screen, textX, y + 1 + row * LINE_HEIGHT, line, HINT));
}

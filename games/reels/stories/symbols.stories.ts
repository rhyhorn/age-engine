import { animationFrame, drawTextCentered, stories, type FrameBuffer, type Sprite, type Story } from 'age';
import { SYMBOL_IDS, type SymbolId } from '../entities/symbols/definition.ts';
import { SYMBOLS } from '../entities/symbols/symbols.ts';
import { CABINET, COINS_GAIN, GHOST, HINT, REEL, REEL_SKY, TEXT_SYMBOL } from '../palette.ts';
import { loadResources, type Resources } from '../resources.ts';
import { CELL_HEIGHT, CELL_WIDTH } from '../ui/layout.ts';
import { Outlines } from '../scenes/machine/outline.ts';
import { idleSprite } from '../entities/symbols/symbolSprites.ts';

const NAME_Y = 24;
const SKY_LABEL_Y = 46;
const NORMAL_Y = 58;
const BETTER_Y = 136;
const LABEL_GAP = 8;
const CELL_GAP = 8;

interface Look {
  readonly sprite: Sprite;
  /** Так символ выглядит только в верхнем ряду. */
  readonly isInSky: boolean;
}

/**
 * Символ в двух видах: сверху обычный, снизу стоящий выгодно. `stages` — все его длины, если он
 * догорает. Если в небе символ выглядит иначе, этот вид стоит рядом.
 */
function symbolStory({ symbols }: Resources, stages: readonly SymbolId[]): Story {
  const outlines = new Outlines();
  const { name, bonus } = SYMBOLS[stages[0]!];
  const gain = bonus?.kind === 'bottomRowShifts' ? 'shifts' : 'coins';
  return {
    draw(screen, { tick }) {
      const looks = stages.flatMap((id): Look[] => {
        const awake = symbols.awake[id];
        const usual = { sprite: idleSprite(symbols, id, 0, tick), isInSky: false };
        return awake ? [usual, { sprite: animationFrame(awake.idle, tick), isInSky: true }] : [usual];
      });
      screen.clear(CABINET);
      drawTextCentered(screen, NAME_Y, name, TEXT_SYMBOL);
      drawSkyLabels(screen, looks);
      drawCells(screen, NORMAL_Y, looks);
      drawTextCentered(screen, NORMAL_Y + CELL_HEIGHT + LABEL_GAP, 'NORMAL', HINT);
      drawCells(screen, BETTER_Y, looks.map((look) => ({ ...look, sprite: outlines.sprite(look.sprite, gain) })));
      const [label, color] = gain === 'shifts' ? ['GIVES SHIFTS', GHOST] : ['PAYS MORE', COINS_GAIN];
      drawTextCentered(screen, BETTER_Y + CELL_HEIGHT + LABEL_GAP, label, color);
    },
  };
}

function drawSkyLabels(screen: FrameBuffer, looks: readonly Look[]): void {
  looks.forEach(({ isInSky }, index) => {
    if (isInSky) drawTextCentered(screen, SKY_LABEL_Y, 'IN SKY', HINT, cellX(screen, looks.length, index), CELL_WIDTH);
  });
}

function drawCells(screen: FrameBuffer, y: number, looks: readonly Look[]): void {
  looks.forEach(({ sprite, isInSky }, index) => {
    const x = cellX(screen, looks.length, index);
    screen.fillRect(x, y, CELL_WIDTH, CELL_HEIGHT, isInSky ? REEL_SKY : REEL);
    screen.drawSprite(
      sprite,
      x + Math.floor((CELL_WIDTH - sprite.width) / 2),
      y + Math.floor((CELL_HEIGHT - sprite.height) / 2),
    );
  });
}

/** Левый край клетки `index` в ряду из `count` клеток посередине экрана. */
function cellX(screen: FrameBuffer, count: number, index: number): number {
  const step = CELL_WIDTH + CELL_GAP;
  return Math.floor((screen.width - (count * step - CELL_GAP)) / 2) + index * step;
}

/** Символ и всё, во что он по очереди превращается, догорая. */
function burningStages(id: SymbolId): SymbolId[] {
  const next = SYMBOLS[id].burning?.next;
  return next ? [id, ...burningStages(next)] : [id];
}

const laterStages = new Set(SYMBOL_IDS.flatMap((id) => burningStages(id).slice(1)));
// Без прибавки у символа нет и выгодного места.
const shown = SYMBOL_IDS.filter((id) => SYMBOLS[id].bonus !== undefined && !laterStages.has(id));

export default stories(
  'Symbols',
  loadResources,
  Object.fromEntries(shown.map((id) => [`${id}/look`, (res: Resources) => symbolStory(res, burningStages(id))])),
);

import { SMALL_GLYPH_HEIGHT, SmallFont, type Color, type FrameBuffer } from 'age';
import type { SymbolTag } from '../entities/symbols/definition.ts';
import { TAG_LIVING, TAG_LIVING_FILL, TAG_SKY, TAG_SKY_FILL, TAG_WATER, TAG_WATER_FILL } from '../palette.ts';

const PADDING_X = 4;
const PADDING_Y = 3;
export const BADGE_HEIGHT = SMALL_GLYPH_HEIGHT + PADDING_Y * 2;

const BADGE_GAP = 3;

interface TagStyle {
  readonly text: string;
  readonly border: Color;
  readonly fill: Color;
}

const TAGS: Readonly<Record<SymbolTag, TagStyle>> = {
  living: { text: 'LIVING', border: TAG_LIVING, fill: TAG_LIVING_FILL },
  water: { text: 'WATER', border: TAG_WATER, fill: TAG_WATER_FILL },
  sky: { text: 'SKY', border: TAG_SKY, fill: TAG_SKY_FILL },
};
const font = new SmallFont<SymbolTag>({ living: TAG_LIVING, water: TAG_WATER, sky: TAG_SKY });

function badgeWidth(tag: SymbolTag): number {
  return font.measure(TAGS[tag].text) + PADDING_X * 2;
}

export function badgesWidth(tags: readonly SymbolTag[]): number {
  return tags.reduce((sum, tag) => sum + badgeWidth(tag) + BADGE_GAP, 0) - BADGE_GAP;
}

/** Плашки тегов в ряд. */
export function drawTagBadges(screen: FrameBuffer, x: number, y: number, tags: readonly SymbolTag[]): void {
  let left = x;
  for (const tag of tags) {
    drawTagBadge(screen, left, y, tag);
    left += badgeWidth(tag) + BADGE_GAP;
  }
}

/** Обводка со скруглёнными углами и мелкий текст, как метки на сайтах. */
function drawTagBadge(screen: FrameBuffer, x: number, y: number, tag: SymbolTag): void {
  const { text, border, fill } = TAGS[tag];
  const width = badgeWidth(tag);
  screen.fillRect(x + 1, y + 1, width - 2, BADGE_HEIGHT - 2, fill);
  screen.fillRect(x + 2, y, width - 4, 1, border);
  screen.fillRect(x + 2, y + BADGE_HEIGHT - 1, width - 4, 1, border);
  screen.fillRect(x, y + 2, 1, BADGE_HEIGHT - 4, border);
  screen.fillRect(x + width - 1, y + 2, 1, BADGE_HEIGHT - 4, border);
  for (const cornerX of [x + 1, x + width - 2]) {
    screen.setPixel(cornerX, y + 1, border);
    screen.setPixel(cornerX, y + BADGE_HEIGHT - 2, border);
  }
  font.draw(screen, x + PADDING_X, y + PADDING_Y, text, tag);
}

import { FrameBuffer, Sprite, type Color } from 'age';

/**
 * Мелкий пиксельный шрифт 3×5 для подсказки: встроенный 5×8 вмещает в неё 9 символов в
 * строке, этот — 14. Только заглавные буквы, цифры и немного знаков; неизвестный символ — пробел.
 */
const GLYPHS: Record<string, readonly string[]> = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  '-': ['...', '...', '###', '...', '...'],
  '%': ['#.#', '..#', '.#.', '#..', '#.#'],
  '.': ['...', '...', '...', '...', '.#.'],
  ',': ['...', '...', '...', '.#.', '#..'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  '?': ['##.', '..#', '.#.', '...', '.#.'],
  ':': ['...', '.#.', '...', '.#.', '...'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
};

export const SMALL_GLYPH_WIDTH = 3;
export const SMALL_GLYPH_HEIGHT = 5;
/** Шаг между символами: глиф и пиксель промежутка. */
export const SMALL_CHAR_ADVANCE = SMALL_GLYPH_WIDTH + 1;

const CHARS = Object.keys(GLYPHS);

/**
 * Шрифт в заданных цветах. Глифы рисуются один раз при создании — в свой буфер на каждый цвет — и
 * дальше выводятся готовыми спрайтами, без рисования по пикселю на каждом кадре.
 */
export class SmallFont<ColorName extends string> {
  private readonly glyphs: Record<ColorName, Map<string, Sprite>>;

  constructor(colors: Record<ColorName, Color>) {
    const names = Object.keys(colors) as ColorName[];
    const atlas = new FrameBuffer(CHARS.length * SMALL_GLYPH_WIDTH, names.length * SMALL_GLYPH_HEIGHT);
    // Прозрачный фон: альфа 0, иначе спрайт закрасит промежутки между пикселями глифа.
    atlas.pixels.fill(0);
    this.glyphs = {} as Record<ColorName, Map<string, Sprite>>;
    names.forEach((name, row) => {
      const sprites = new Map<string, Sprite>();
      CHARS.forEach((char, column) => {
        const left = column * SMALL_GLYPH_WIDTH;
        const top = row * SMALL_GLYPH_HEIGHT;
        GLYPHS[char]!.forEach((line, y) => {
          [...line].forEach((pixel, x) => {
            if (pixel === '#') atlas.setPixel(left + x, top + y, colors[name]);
          });
        });
        sprites.set(char, new Sprite(atlas, { x: left, y: top, width: SMALL_GLYPH_WIDTH, height: SMALL_GLYPH_HEIGHT }));
      });
      this.glyphs[name] = sprites;
    });
  }

  measure(text: string): number {
    return text.length === 0 ? 0 : text.length * SMALL_CHAR_ADVANCE - 1;
  }

  draw(screen: FrameBuffer, x: number, y: number, text: string, color: ColorName): void {
    const sprites = this.glyphs[color];
    [...text.toUpperCase()].forEach((char, index) => {
      const sprite = sprites.get(char);
      if (sprite) screen.drawSprite(sprite, x + index * SMALL_CHAR_ADVANCE, y);
    });
  }
}

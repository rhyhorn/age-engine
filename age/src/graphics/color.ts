/**
 * Цвет — 32-битное число, раскладка байт в памяти R, G, B, A
 * (на little-endian это 0xAABBGGRR). Такая раскладка совпадает с ImageData
 * в браузере и с GL_RGBA/GL_UNSIGNED_BYTE в OpenGL, поэтому буфер выводится
 * без конвертации.
 */
export type Color = number;

export function rgb(r: number, g: number, b: number): Color {
  return rgba(r, g, b, 255);
}

export function rgba(r: number, g: number, b: number, a: number): Color {
  return (((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff)) >>> 0;
}

export function alphaOf(color: Color): number {
  return color >>> 24;
}

export function mixColor(from: Color, to: Color, t: number): Color {
  const channel = (shift: number): number => {
    const a = (from >>> shift) & 0xff;
    const b = (to >>> shift) & 0xff;
    return Math.round(a + (b - a) * t);
  };
  return rgba(channel(0), channel(8), channel(16), channel(24));
}

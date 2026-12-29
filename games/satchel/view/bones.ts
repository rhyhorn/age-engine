import { FrameBuffer, namedSprites, SCREEN_HEIGHT, SCREEN_WIDTH, Sprite, spriteSheet, type Bitmap } from 'age';

const BONE_WIDTH = 18;
const BONE_HEIGHT = 13;
/** Кадры листа `sprites/bones.png` по порядку. */
const BONE_NAMES = ['skull', 'profile', 'bone', 'slanted', 'crossed', 'ribs', 'shards'] as const;
type BoneName = (typeof BONE_NAMES)[number];

/**
 * Где лежат кости: левый верхний угол кадра. Обходят надписи и кнопку, а у нижнего края
 * лежат грудой, наполовину за экраном.
 */
const PLACES: readonly (readonly [name: BoneName, x: number, y: number, flipX?: boolean])[] = [
  // Верх: углы и просветы между надписями.
  ['crossed', 3, 3],
  ['shards', 22, 10],
  ['slanted', 144, 3],
  ['shards', 70, -5],
  ['bone', 108, 18, true],
  ['profile', 226, 4],
  ['skull', 282, 4],
  ['slanted', 302, 13, true],
  // Бока: выглядывают из-за колонн.
  ['bone', -9, 68],
  ['profile', -8, 118, true],
  ['ribs', -7, 160],
  ['bone', 311, 88],
  ['skull', 310, 132],
  ['slanted', 309, 172],
  // Низ: просветы у кнопки и груда вдоль края.
  ['slanted', 91, 199, true],
  ['shards', 4, 201],
  ['shards', 212, 197],
  ['ribs', 232, 205],
  ['bone', 291, 204],
  ['ribs', -3, 222],
  ['skull', 12, 228],
  ['bone', 28, 232],
  ['profile', 43, 229, true],
  ['crossed', 60, 231],
  ['skull', 78, 230],
  ['shards', 95, 229],
  ['bone', 112, 234, true],
  ['shards', 150, 234],
  ['slanted', 186, 233],
  ['ribs', 205, 229, true],
  ['skull', 222, 231],
  ['bone', 239, 233],
  ['crossed', 256, 230, true],
  ['profile', 273, 228],
  ['skull', 290, 229],
  ['ribs', 305, 223, true],
];

/** Тусклые черепа и кости на корпусе вокруг поля — одной картинкой во весь экран: на кадр одно рисование. */
export function createBones(sheet: Bitmap): Sprite {
  const sprites = namedSprites(spriteSheet(sheet, BONE_WIDTH, BONE_HEIGHT), BONE_NAMES);
  const image = new FrameBuffer(SCREEN_WIDTH, SCREEN_HEIGHT);
  image.pixels.fill(0);
  for (const [name, x, y, flipX] of PLACES) image.drawSpriteTransformed(sprites[name], x, y, { flipX });
  return new Sprite(image);
}

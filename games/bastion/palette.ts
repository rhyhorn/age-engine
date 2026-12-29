import { rgb, type Color } from 'age';

/** Цвет, который меняется со временем суток. */
export interface DayNightColor {
  readonly day: Color;
  readonly night: Color;
}

// Фон меняется от дня к ночи.
export const SKY_TOP: DayNightColor = { day: rgb(58, 56, 104), night: rgb(6, 6, 20) };
export const SKY_BOTTOM: DayNightColor = { day: rgb(204, 120, 112), night: rgb(34, 22, 54) };
export const STAR = rgb(190, 180, 210);
export const STAR_DIM = rgb(96, 84, 130);
export const CLOUD: DayNightColor = { day: rgb(132, 88, 120), night: rgb(22, 18, 40) };
export const CLOUD_EDGE: DayNightColor = { day: rgb(190, 130, 138), night: rgb(38, 30, 60) };
export const HILLS_FAR: DayNightColor = { day: rgb(112, 66, 92), night: rgb(24, 18, 42) };
export const HILLS_NEAR: DayNightColor = { day: rgb(76, 46, 72), night: rgb(16, 12, 30) };
export const GROUND_LIGHT: DayNightColor = { day: rgb(204, 140, 98), night: rgb(92, 74, 98) };
export const GROUND_EDGE: DayNightColor = { day: rgb(160, 102, 78), night: rgb(70, 52, 70) };
export const GROUND: DayNightColor = { day: rgb(92, 58, 56), night: rgb(56, 38, 50) };
// Глубже свет не проникает, там цвет всегда один.
export const GROUND_SHADE = rgb(64, 40, 46);
export const GROUND_DEEP = rgb(46, 30, 40);
/** Неразведанная земля. */
export const DARKNESS = rgb(10, 7, 14);
export const TUNNEL = rgb(34, 24, 38);
/** Тень под потолком прохода. */
export const TUNNEL_SHADE = rgb(22, 15, 27);
/** Светлая кромка прохода для каждой породы, от верхней к глубокой; последняя — непробиваемый камень. */
export const ROCK_RIMS = [rgb(146, 92, 74), rgb(104, 128, 146), rgb(164, 84, 128), rgb(168, 168, 176)];
export const LADDER_HIGHLIGHT = rgb(255, 190, 90);
/** Свет артефакта; тот же — в art/generate.mjs. */
export const ARTIFACT_LIGHT = rgb(110, 240, 214);
/** Трос, на котором тянется груз. */
export const ROPE = rgb(150, 156, 176);
export const STONE = rgb(98, 64, 62);
export const STONE_LIGHT = rgb(130, 90, 80);
export const RAIL = rgb(206, 214, 224);
export const RAIL_SHADE = rgb(92, 102, 124);
export const GLASS_LIGHT = rgb(84, 164, 172);
export const GLASS_SHADOW = rgb(20, 40, 66);
/** Рёбра каркаса под стеклом. */
export const GLASS_RIB = rgb(16, 32, 52);
export const GLASS_SHINE = rgb(140, 208, 208);
/** Трещина в стекле купола и тень под ней. */
export const CRACK = rgb(204, 236, 236);
export const CRACK_SHADE = rgb(18, 38, 56);
export const PLINTH = rgb(120, 128, 146);
export const PLINTH_SHADE = rgb(86, 94, 116);
export const PLINTH_SHADOW = rgb(38, 42, 60);
export const LAMP = rgb(255, 214, 130);
export const LAMP_DIM = rgb(186, 126, 66);
export const LASER_GLOW = rgb(214, 48, 72);
export const LASER = rgb(255, 136, 96);
export const LASER_CORE = rgb(255, 246, 214);
export const BAR_FRAME = rgb(180, 146, 140);
export const BAR_EMPTY = rgb(30, 20, 40);
export const HEALTH_FILL = rgb(214, 48, 72);
/** Прочность, которую вернёт ремонт. */
export const HEALTH_PREVIEW = rgb(255, 168, 160);
export const TIMER_FILL = rgb(255, 190, 90);
export const PANEL_FILL = rgb(24, 18, 40);
export const UPGRADE_FILL = rgb(42, 32, 62);
// Цвета состояний; те же — у иконок в art/generate.mjs.
export const UPGRADE_OPEN = rgb(255, 190, 90);
export const UPGRADE_AVAILABLE = rgb(220, 228, 236);
export const UPGRADE_LOCKED = rgb(92, 84, 112);
export const TEXT_WARNING = rgb(236, 92, 84);
export const TEXT = rgb(240, 230, 220);
export const TEXT_DIM = rgb(180, 146, 140);

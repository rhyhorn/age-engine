import { drawText, type FrameBuffer, SCREEN_WIDTH } from 'age';
import { MAP_RADIUS, type DungeonMap, type Room } from '../../rules/map.ts';
import { HP_EMPTY, HP_FULL, HUD_BG, MAP_CURRENT, MAP_ROOM, MAP_SEEN, TEXT, TEXT_DIM } from '../../palette.ts';
import { HUD_HEIGHT } from '../../entities/geometry.ts';
import type { Player } from '../../entities/Player.ts';
import { PLAYER_MAX_HP } from '../../entities/Player.ts';

const CELL_W = 7;
const CELL_H = 3;
const CELL_GAP = 1;
const MAP_SIZE = MAP_RADIUS * 2 + 1;

export function drawHud(screen: FrameBuffer, player: Player, map: DungeonMap, current: Room): void {
  screen.fillRect(0, 0, SCREEN_WIDTH, HUD_HEIGHT, HUD_BG);
  drawText(screen, 6, 8, 'HP', TEXT_DIM);
  for (let i = 0; i < PLAYER_MAX_HP; i++) {
    screen.fillRect(22 + i * 8, 8, 6, 7, i < player.hp ? HP_FULL : HP_EMPTY);
  }

  const allCleared = [...map.all].every((room) => room.cleared);
  if (allCleared) drawText(screen, 90, 8, 'ALL CLEAR', TEXT);

  const mapX = SCREEN_WIDTH - 6 - MAP_SIZE * (CELL_W + CELL_GAP);
  const mapY = 2;
  for (const room of map.all) {
    const seen = room.visited || isNextToVisited(map, room);
    if (!seen) continue;
    const color = room === current ? MAP_CURRENT : room.visited ? MAP_ROOM : MAP_SEEN;
    const x = mapX + (room.gx + MAP_RADIUS) * (CELL_W + CELL_GAP);
    const y = mapY + (room.gy + MAP_RADIUS) * (CELL_H + CELL_GAP);
    screen.fillRect(x, y, CELL_W, CELL_H, color);
  }
}

// Соседей посещённых комнат видно через двери, поэтому они есть на карте.
function isNextToVisited(map: DungeonMap, room: Room): boolean {
  return [...map.all].some((other) => other.visited && Math.abs(other.gx - room.gx) + Math.abs(other.gy - room.gy) === 1);
}

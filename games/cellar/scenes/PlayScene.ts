import { Button, drawTextCentered, Random, type FrameBuffer, type Scene, type SceneContext } from 'age';
import { DungeonMap } from '../dungeon/map.ts';
import type { Hints } from '../hints.ts';
import { HUD_BG, TEXT } from '../palette.ts';
import { Arena } from '../room/Arena.ts';
import { ROOM_CENTER } from '../room/geometry.ts';
import { drawHud } from '../room/hud.ts';
import { Player, PLAYER_SIZE } from '../room/Player.ts';

const ROOM_COUNT = 8;

export class PlayScene implements Scene {
  private readonly hints: Hints;
  private readonly map: DungeonMap;
  private readonly player: Player;
  private readonly arena: Arena;

  constructor(hints: Hints, seed: number) {
    this.hints = hints;
    const rng = new Random(seed);
    this.map = new DungeonMap(rng, ROOM_COUNT);
    this.player = new Player(ROOM_CENTER.x - PLAYER_SIZE / 2, ROOM_CENTER.y - PLAYER_SIZE / 2);
    this.arena = new Arena(this.map, rng, this.player);
  }

  update({ input, scenes, tick }: SceneContext): void {
    if (this.player.dead) {
      if (input.isPressed(Button.A) || input.isPressed(Button.Start)) scenes.switchTo(new PlayScene(this.hints, tick));
      return;
    }
    this.arena.update(input);
  }

  draw(screen: FrameBuffer, { tick }: SceneContext): void {
    this.arena.draw(screen, tick);
    drawHud(screen, this.player, this.map, this.arena.room);
    if (this.player.dead) {
      screen.fillRect(0, 100, screen.width, 40, HUD_BG);
      drawTextCentered(screen, 108, 'YOU DIED', TEXT);
      drawTextCentered(screen, 121, this.hints.tryAgain, TEXT);
    }
  }
}

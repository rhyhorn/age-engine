import { Camera } from 'age';
import type { Sprites } from '../resources.ts';
import { DOME_CENTER, GROUND_Y } from './dome.ts';

/**
 * Как показывать сцену: камера и спрайты, нарисованные под её масштаб. Вся
 * логика считается в координатах мира: они совпадают с экраном при масштабе 1
 * и земле на GROUND_Y.
 */
export class View {
  readonly camera: Camera;
  readonly sprites: Sprites;

  constructor(camera: Camera, sprites: Sprites) {
    this.camera = camera;
    this.sprites = sprites;
  }

  /** Линия земли на экране. */
  get groundY(): number {
    return this.camera.toScreen({ x: 0, y: GROUND_Y }).y;
  }

  /** Тот же вид, сдвинутый вниз на `distance` пикселей экрана. */
  scrolledDown(distance: number): View {
    return new View(this.camera.movedBy(0, distance), this.sprites);
  }
}

/** Камера, у которой середина купола по ширине на своём месте, а земля — на строке экрана `groundY`. */
export function domeCamera(scale: number, groundY = GROUND_Y): Camera {
  return new Camera({ x: DOME_CENTER.x - DOME_CENTER.x / scale, y: GROUND_Y - groundY / scale, scale });
}

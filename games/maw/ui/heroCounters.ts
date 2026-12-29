import type { FrameBuffer } from 'age';
import { CounterEffect } from 'age';
import type { Hero } from '../rules/hero.ts';
import type { Resources } from '../resources.ts';
import { ATTACK_TARGET, GOLD_TARGET, HEALTH_TARGET, MAGIC_TARGET } from './rightSidebar.ts';

/**
 * Счётчики правой панели — здоровье, атаки, золото — со своими показанными числами. Каждая
 * комната создаёт их заново из модели героя.
 */
export class HeroCounters {
  readonly health: CounterEffect;
  readonly attack: CounterEffect;
  readonly magic: CounterEffect;
  readonly gold: CounterEffect;

  constructor(hero: Hero) {
    this.health = new CounterEffect(hero.health, HEALTH_TARGET);
    this.attack = new CounterEffect(hero.attack, ATTACK_TARGET);
    this.magic = new CounterEffect(hero.magic, MAGIC_TARGET);
    this.gold = new CounterEffect(hero.gold, GOLD_TARGET);
  }

  update(): void {
    this.health.update();
    this.attack.update();
    this.magic.update();
    this.gold.update();
  }

  /** Иконки, которые летят к счётчикам. */
  drawFlying(screen: FrameBuffer, { icons }: Resources): void {
    this.health.drawFlying(screen, icons.heart);
    this.attack.drawFlying(screen, icons.attack);
    this.magic.drawFlying(screen, icons.magic);
    this.gold.drawFlying(screen, icons.coin);
  }
}

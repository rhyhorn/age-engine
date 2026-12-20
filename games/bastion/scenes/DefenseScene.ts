import { Button, FrameBuffer, randomSeed, type Input, type Scene, type SceneContext } from 'age';
import { Background } from '../defense/background.ts';
import { BaseHealth } from '../defense/BaseHealth.ts';
import { Cannon } from '../defense/Cannon.ts';
import { DomeDamage } from '../defense/DomeDamage.ts';
import { Enemies } from '../defense/Enemies.ts';
import { drawBaseHealth, drawPanelHint, drawResourcePanel, drawWaveCleared, drawWaveTimer } from '../defense/hud.ts';
import { View, domeCamera } from '../defense/View.ts';
import { Waves } from '../defense/Waves.ts';
import { FAR_SCALE, type Resources } from '../resources.ts';
import { SIDE_SCROLL, followPlayer } from '../underground/camera.ts';
import { Artifact } from '../underground/Artifact.ts';
import { Cargo } from '../underground/Cargo.ts';
import { Drops } from '../underground/Drops.ts';
import { Inventory } from '../underground/Inventory.ts';
import { Mine } from '../underground/Mine.ts';
import { MineView } from '../underground/MineView.ts';
import { Player } from '../underground/Player.ts';
import { Upgrades } from '../upgrades/Upgrades.ts';
import { GameEndScene, defeat, victory } from './GameEndScene.ts';
import { PauseScene } from './PauseScene.ts';
import { UpgradeScene } from './UpgradeScene.ts';

/** Линия земли на экране, когда показана шахта, а камера ещё не опустилась. */
const UNDERGROUND_VIEW_GROUND_Y = 100;

interface SceneView {
  readonly view: View;
  readonly background: Background;
  readonly domeDamage: DomeDamage;
}

/** Оборона базы: пушка на куполе против волн врагов. Игрок может выйти из неё под купол. */
export class DefenseScene implements Scene {
  private readonly near: SceneView;
  private readonly far: SceneView;
  private readonly underground: SceneView;
  private readonly resources: Resources;
  private readonly upgrades = new Upgrades();
  private readonly cannon = new Cannon(this.upgrades);
  /** Игрок под куполом; null — он сидит за пушкой. */
  private player: Player | null = null;
  private readonly mine = new Mine(randomSeed());
  private readonly mineView: MineView;
  private readonly artifact = new Artifact(this.mine);
  private readonly drops = new Drops();
  private readonly inventory = new Inventory();
  private readonly cargo = new Cargo(this.mine, this.inventory);
  private readonly base = new BaseHealth();
  private readonly enemies = new Enemies(this.base);
  private readonly waves = new Waves();
  /** Показан ли бой издалека. Включается с началом волны, выключается с концом, а между ними его меняет Y. */
  private isZoomedOut = false;
  /** Своё время игры: на паузе стоит, поэтому анимации после неё продолжаются с того же места. */
  private ticks = 0;

  constructor(resources: Resources) {
    this.resources = resources;
    this.mineView = new MineView(this.mine, resources);
    const { near, far } = resources;
    this.near = createSceneView(new View(domeCamera(1), near));
    this.far = createSceneView(new View(domeCamera(FAR_SCALE), far));
    this.underground = createSceneView(new View(domeCamera(1, UNDERGROUND_VIEW_GROUND_Y), near), SIDE_SCROLL);
  }

  enter(): void {
    // Кнопка A, которой закрыли меню, не должна сразу давать выстрел.
    this.cannon.stop();
  }

  update({ input, scenes }: SceneContext): void {
    const createNewGame = (): Scene => new DefenseScene(this.resources);
    if (input.isPressed(Button.Start)) {
      scenes.switchTo(new PauseScene(this, createNewGame));
      return;
    }
    // Улучшения — только в куполе, за пушкой.
    if (!this.player && input.isPressed(Button.L)) {
      scenes.switchTo(new UpgradeScene(this, this.upgrades, this.inventory, this.base, this.resources));
      return;
    }
    this.ticks++;
    this.updateControls(input);
    this.drops.update(this.mine);
    this.cargo.update();
    if (this.cargo.hasDeliveredCore) {
      scenes.switchTo(new GameEndScene(this, victory(this.resources, this.waves.clearedCount), createNewGame));
      return;
    }

    const wasWaveActive = this.waves.isWaveActive;
    const kind = this.waves.update(this.enemies.aliveCount);
    if (this.waves.isWaveActive !== wasWaveActive) this.isZoomedOut = this.waves.isWaveActive;
    // Поле боя — всегда дальний вид: враги не зависят от того, где игрок.
    const { view } = this.far;
    if (kind !== null) this.enemies.spawn(kind, view);
    this.enemies.update(this.cannon.beam, view);
    if (this.base.isDestroyed) {
      scenes.switchTo(new GameEndScene(this, defeat(this.resources, this.waves.clearedCount), createNewGame));
    }
  }

  draw(screen: FrameBuffer, { scenes }: SceneContext): void {
    const tick = this.ticks;
    const { view: stillView, background, domeDamage } = this.currentView;
    const view = this.player ? followPlayer(stillView, this.player.position) : stillView;
    background.draw(screen, view, tick, this.waves.night);
    domeDamage.draw(screen, view, this.base.fraction);
    this.cannon.draw(screen, view, tick);
    this.enemies.draw(screen, view);
    if (this.player) {
      const isLadderLit = this.player.isLadderLit(tick);
      this.mineView.draw(screen, view, tick, isLadderLit);
      this.artifact.draw(screen, view, this.resources, tick);
      this.drops.draw(screen, view, this.resources);
      this.cargo.draw(screen, view, this.resources);
      this.player.draw(screen, view, this.resources, tick);
      this.mineView.drawFront(screen, view, isLadderLit);
    }
    drawResourcePanel(screen, this.resources, this.inventory);
    // Под меню бой тоже рисуется, но кнопки там значат другое.
    const isInControl = scenes.current === this;
    if (isInControl && !this.player) drawPanelHint(screen, this.resources.hints.cannon);
    drawBaseHealth(screen, this.resources.heart, this.base.fraction);
    const { pauseProgress, clearedNoticeProgress } = this.waves;
    if (clearedNoticeProgress !== null) drawWaveCleared(screen, clearedNoticeProgress);
    if (pauseProgress !== null) drawWaveTimer(screen, this.resources.clock, pauseProgress);
  }

  private get currentView(): SceneView {
    if (this.player) return this.underground;
    return this.isZoomedOut ? this.far : this.near;
  }

  /** Кнопки управляют либо пушкой, либо игроком. */
  private updateControls(input: Input): void {
    if (this.player) {
      this.player.update(input);
      if (this.player.hasLeft) this.player = null;
      return;
    }
    if (input.isPressed(Button.B)) {
      this.cannon.stop();
      this.player = new Player(this.mine, this.drops, this.cargo, this.upgrades, this.artifact);
      return;
    }
    if (input.isPressed(Button.Y)) this.isZoomedOut = !this.isZoomedOut;
    this.cannon.update(input);
  }
}

function createSceneView(view: View, sideScroll = 0): SceneView {
  const background = new Background(view, sideScroll);
  // Первый раз спрайт рисуется намного дольше. Пусть это будет до боя, а не при первой смене вида.
  background.draw(new FrameBuffer(), view, 0, 0);
  return { view, background, domeDamage: new DomeDamage(view.camera.scale) };
}

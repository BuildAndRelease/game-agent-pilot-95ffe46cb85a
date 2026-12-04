import Phaser from "phaser";
import { STARS_PER_RUN } from "../domain/progress";

export const STAR_POINTS: ReadonlyArray<readonly [number, number]> = [
  [90, 100],
  [300, 200],
  [150, 300],
  [310, 95],
  [80, 240],
  [240, 300],
];

type SceneState = "ready" | "playing" | "won" | "lost";

interface SceneCallbacks {
  onReady(): void;
  onProgress(count: number, seconds: number): void;
  onFinish(won: boolean, durationMS: number): void;
}

class StarsScene extends Phaser.Scene {
  private state: SceneState = "ready";
  private count = 0;
  private remaining = 30_000;
  private startedAt = 0;
  private timerLabel = 30;
  private target?: Phaser.GameObjects.Star;
  private halo?: Phaser.GameObjects.Arc;

  constructor(private readonly callbacks: SceneCallbacks) {
    super("stars");
  }

  create() {
    for (let i = 0; i < 34; i += 1) {
      const x = (i * 97 + 18) % 400;
      const y = (i * 61 + 20) % 400;
      this.add.circle(x, y, i % 3 === 0 ? 2 : 1, 0xa8bab2, i % 3 === 0 ? 0.42 : 0.24);
    }
    this.halo = this.add
      .circle(STAR_POINTS[0][0], STAR_POINTS[0][1], 35, 0xefd081, 0.1)
      .setVisible(false);
    this.target = this.add
      .star(STAR_POINTS[0][0], STAR_POINTS[0][1], 5, 13, 29, 0xf5d382)
      .setStrokeStyle(2, 0xffe4a9)
      .setVisible(false);
    this.target.setInteractive({ useHandCursor: true });
    this.target.on("pointerdown", () => this.collect());
    this.callbacks.onProgress(0, 30);
    this.callbacks.onReady();
  }

  begin() {
    this.state = "playing";
    this.count = 0;
    this.remaining = 30_000;
    this.startedAt = performance.now();
    this.timerLabel = 30;
    this.target?.setVisible(true);
    this.halo?.setVisible(true);
    this.placeTarget();
    this.callbacks.onProgress(0, 30);
  }

  private placeTarget() {
    const [x, y] = STAR_POINTS[this.count % STAR_POINTS.length];
    this.target?.setPosition(x, y);
    this.halo?.setPosition(x, y);
  }

  private collect() {
    if (this.state !== "playing") return;
    this.count += 1;
    this.callbacks.onProgress(this.count, Math.ceil(this.remaining / 1000));
    if (this.target && this.halo) {
      const flash = this.add.circle(
        this.target.x,
        this.target.y,
        22,
        0xf5d382,
        0.55,
      );
      this.tweens.add({
        targets: flash,
        scale: 2.3,
        alpha: 0,
        duration: 250,
        onComplete: () => flash.destroy(),
      });
    }
    if (this.count === STARS_PER_RUN) {
      this.finish(true);
      return;
    }
    this.placeTarget();
  }

  private finish(won: boolean) {
    if (this.state !== "playing") return;
    this.state = won ? "won" : "lost";
    this.target?.setVisible(false);
    this.halo?.setVisible(false);
    this.callbacks.onFinish(won, Math.max(0, performance.now() - this.startedAt));
  }

  update(_time: number, delta: number) {
    if (this.state !== "playing") return;
    this.remaining = Math.max(0, this.remaining - delta);
    const seconds = Math.ceil(this.remaining / 1000);
    if (seconds !== this.timerLabel) {
      this.timerLabel = seconds;
      this.callbacks.onProgress(this.count, seconds);
    }
    if (this.remaining === 0) this.finish(false);
  }
}

export class StarsGame {
  private readonly game: Phaser.Game;
  private readonly scene: StarsScene;

  constructor(parent: HTMLElement, callbacks: SceneCallbacks) {
    this.scene = new StarsScene(callbacks);
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: 400,
      height: 400,
      backgroundColor: "#172d29",
      scene: [this.scene],
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      render: { antialias: true, pixelArt: false },
    });
  }

  begin() {
    this.scene.begin();
  }

  destroy() {
    this.game.destroy(true);
  }
}

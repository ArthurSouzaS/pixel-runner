import Phaser from 'phaser';
import type { TileRect } from '../levels/types';
import { TILE_SIZE } from '../logic/levelParser';
import { type MistState, mistBlink, mistState } from '../logic/mist';

/**
 * Plataforma de névoa (Mundo 11): vira pedra por alguns segundos depois de um pisão.
 * Enquanto é névoa, é só um contorno que ondula; ninguém fica preso dentro quando ela
 * condensa (espera a pessoa sair, como os blocos que trocam do Mundo 9).
 */
export class MistBlocks {
  readonly sprite: Phaser.GameObjects.TileSprite;
  private readonly ghost: Phaser.GameObjects.TileSprite;
  private solid = false;

  constructor(
    scene: Phaser.Scene,
    data: TileRect,
  ) {
    const w = data.w * TILE_SIZE;
    const h = data.h * TILE_SIZE;
    this.ghost = scene.add.tileSprite(data.x * TILE_SIZE, data.y * TILE_SIZE, w, h, 'mist-block-off').setOrigin(0).setDepth(2).setAlpha(0.7);
    scene.tweens.add({ targets: this.ghost, alpha: 0.35, duration: 900 + (data.x % 5) * 120, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.sprite = scene.add.tileSprite(data.x * TILE_SIZE, data.y * TILE_SIZE, w, h, 'mist-block').setOrigin(0).setDepth(2);
    scene.physics.add.existing(this.sprite, true);
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h).updateFromGameObject();
    this.apply();
  }

  get rect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.sprite.x, this.sprite.y, this.sprite.width, this.sprite.height);
  }

  get isSolid(): boolean {
    return this.solid;
  }

  /** `sinceMs`: tempo desde o último pisão; `blocked` diz se alguém está dentro da área. */
  update(sinceMs: number | null, blocked: (rect: Phaser.Geom.Rectangle) => boolean): MistState {
    const state = mistState(sinceMs);
    const want = state !== 'mist';
    if (want !== this.solid && !(want && blocked(this.rect))) {
      this.solid = want;
      this.apply();
      if (want) this.sprite.scene.tweens.add({ targets: this.sprite, scaleY: { from: 0.7, to: 1 }, duration: 140, ease: 'Back.easeOut' });
    }
    if (this.solid) this.sprite.setAlpha(state === 'fading' && sinceMs !== null ? mistBlink(sinceMs) : 1);
    return state;
  }

  private apply(): void {
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).enable = this.solid;
    this.sprite.setVisible(this.solid);
    this.ghost.setVisible(!this.solid);
  }
}

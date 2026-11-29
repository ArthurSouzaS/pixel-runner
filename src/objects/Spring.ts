import Phaser from 'phaser';

/** Mola: lança o jogador bem alto ao ser pisada. */
export class Spring extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  /** ~12,6 blocos de altura com a gravidade normal (antes 560 ≈ 10, curto para algumas plataformas). */
  static readonly LAUNCH_VELOCITY = 620;

  /** `texture`: 'spring' (mola) ou 'mushroom' (cogumelo saltitante da floresta). */
  constructor(scene: Phaser.Scene, x: number, y: number, texture = 'spring') {
    super(scene, x, y, texture, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(4);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(12, 8).setOffset(2, 8);
  }

  /** Animação de compressão. */
  boing(): void {
    this.setFrame(1);
    this.scene.time.delayedCall(140, () => this.active && this.setFrame(0));
  }
}

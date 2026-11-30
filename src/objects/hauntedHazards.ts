import Phaser from 'phaser';
import type { SwitchBlockData } from '../levels/types';
import { switchSolid } from '../logic/haunted';
import { TILE_SIZE } from '../logic/levelParser';

/**
 * Faixa de blocos que troca a cada pulo (Mundo 9). Sólida, aparece com a cor cheia;
 * vazada, vira só um contorno tracejado. Se ficar sólida com alguém dentro, espera a
 * pessoa sair (nunca prende o jogador no meio do bloco).
 */
export class SwitchBlocks {
  readonly sprite: Phaser.GameObjects.TileSprite;
  private readonly off: Phaser.GameObjects.TileSprite;
  private solid: boolean;

  constructor(
    scene: Phaser.Scene,
    private readonly data: SwitchBlockData,
  ) {
    const w = data.width * TILE_SIZE;
    const h = (data.height ?? 1) * TILE_SIZE;
    const key = data.phase === 0 ? 'switch-blue' : 'switch-orange';
    this.off = scene.add.tileSprite(data.x * TILE_SIZE, data.y * TILE_SIZE, w, h, `${key}-off`).setOrigin(0).setDepth(2).setAlpha(0.8);
    this.sprite = scene.add.tileSprite(data.x * TILE_SIZE, data.y * TILE_SIZE, w, h, key).setOrigin(0).setDepth(2);
    scene.physics.add.existing(this.sprite, true);
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h).updateFromGameObject();
    this.solid = data.phase === 0;
    this.apply();
  }

  get isSolid(): boolean {
    return this.solid;
  }

  /** Atualiza para o estado atual; `blocked` diz se alguém está dentro da área do bloco. */
  update(state: 0 | 1, blocked: (rect: Phaser.Geom.Rectangle) => boolean): void {
    const want = switchSolid(this.data, state);
    if (want === this.solid) return;
    if (want && blocked(this.rect)) return;
    this.solid = want;
    this.apply();
    if (want) this.sprite.scene.tweens.add({ targets: this.sprite, scaleY: { from: 0.85, to: 1 }, duration: 120 });
  }

  get rect(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.sprite.x, this.sprite.y, this.sprite.width, this.sprite.height);
  }

  private apply(): void {
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).enable = this.solid;
    this.sprite.setVisible(this.solid);
    this.off.setVisible(!this.solid);
  }
}

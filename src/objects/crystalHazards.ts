import Phaser from 'phaser';
import type { CrystalData } from '../levels/types';
import { TILE_SIZE } from '../logic/levelParser';
import { crystalStateAt, stalactiteTriggered } from '../logic/crystal';

/** Duas cores de cristal: fileiras com ciclos diferentes ficam fáceis de distinguir. */
const CRYSTAL_TINTS = [0xffffff, 0xd9a0ff];

/**
 * Plataforma de cristal: sólida por metade do ciclo, pisca e some (fica só o contorno
 * apagado) na outra metade. Brilha no escuro (fica acima da escuridão).
 */
export class CrystalPlatform {
  readonly sprite: Phaser.GameObjects.TileSprite;
  private solid = true;

  constructor(
    scene: Phaser.Scene,
    private readonly data: CrystalData,
    index: number,
    texture = 'crystal-platform',
  ) {
    const w = data.width * TILE_SIZE;
    this.sprite = scene.add.tileSprite(data.x * TILE_SIZE, data.y * TILE_SIZE, w, 8, texture).setOrigin(0).setDepth(61);
    // Meia-volta de atraso = segunda cor.
    const alt = Math.round((data.offset / data.period) * 2) % 2;
    this.sprite.setTint(CRYSTAL_TINTS[alt] ?? CRYSTAL_TINTS[index % 2]);
    scene.physics.add.existing(this.sprite, true);
    const body = this.sprite.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(w, 8).updateFromGameObject();
    // Como plataforma atravessável: só segura quem vem de cima.
    body.checkCollision.down = false;
    body.checkCollision.left = false;
    body.checkCollision.right = false;
  }

  get isSolid(): boolean {
    return this.solid;
  }

  update(timeMs: number): void {
    const st = crystalStateAt(this.data, timeMs);
    this.solid = st.solid;
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).enable = st.solid;
    this.sprite.setAlpha(!st.solid ? 0.18 : st.warning ? (Math.floor(timeMs / 90) % 2 ? 0.35 : 1) : 1);
  }
}

type StalactiteState = 'hanging' | 'shaking' | 'falling' | 'gone';

/** Estalactite de cristal: treme quando alguém passa embaixo, cai e se estilhaça; depois cresce de novo. */
export class Stalactite {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  state: StalactiteState = 'hanging';
  private timer = 0;
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(
    private readonly scene: Phaser.Scene,
    tx: number,
    ty: number,
    private readonly solidAt: (x: number, y: number) => boolean,
    private readonly shatter: (x: number, y: number) => void,
  ) {
    this.homeX = tx * TILE_SIZE + 8;
    this.homeY = ty * TILE_SIZE + 8;
    this.sprite = scene.physics.add.sprite(this.homeX, this.homeY, 'stalactite').setDepth(6);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false).setSize(6, 12).setOffset(2, 2);
  }

  /** Machuca quem encosta enquanto cai. */
  get dangerous(): boolean {
    return this.state === 'falling';
  }

  update(dt: number, players: readonly { x: number; y: number; dead: boolean }[]): void {
    const s = this.sprite;
    const body = s.body as Phaser.Physics.Arcade.Body;
    switch (this.state) {
      case 'hanging':
        if (players.some((p) => !p.dead && stalactiteTriggered(this.homeX, this.homeY, p.x, p.y))) {
          this.state = 'shaking';
          this.timer = 420;
        }
        break;
      case 'shaking':
        this.timer -= dt;
        s.setX(this.homeX + (Math.floor(this.timer / 40) % 2 ? 1 : -1));
        if (this.timer <= 0) {
          s.setX(this.homeX);
          this.state = 'falling';
          body.setAllowGravity(true);
          body.setVelocityY(40);
        }
        break;
      case 'falling':
        if (this.solidAt(s.x, s.y + 8) || s.y > this.scene.physics.world.bounds.bottom) {
          this.shatter(s.x, s.y + 6);
          this.state = 'gone';
          this.timer = 3200;
          body.setAllowGravity(false).setVelocity(0, 0);
          s.setVisible(false);
          body.enable = false;
        }
        break;
      case 'gone':
        this.timer -= dt;
        if (this.timer <= 0) {
          // Cresce de novo no teto.
          body.enable = true;
          body.reset(this.homeX, this.homeY);
          s.setVisible(true).setScale(1, 0.1);
          this.scene.tweens.add({ targets: s, scaleY: 1, duration: 500 });
          this.state = 'hanging';
        }
        break;
    }
  }
}

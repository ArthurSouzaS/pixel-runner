import Phaser from 'phaser';
import type { TileRect } from '../levels/types';
import { TILE_SIZE } from '../logic/levelParser';
import { cottonSink } from '../logic/sweets';

/** Bloco de gelatina (Mundo 10): sólido; quem cai em cima quica (a cena cuida do quique). */
export class JellyBlock {
  readonly sprite: Phaser.GameObjects.TileSprite;

  constructor(scene: Phaser.Scene, data: TileRect) {
    const w = data.w * TILE_SIZE;
    const h = data.h * TILE_SIZE;
    this.sprite = scene.add.tileSprite(data.x * TILE_SIZE, data.y * TILE_SIZE, w, h, 'jelly-block').setOrigin(0).setDepth(2);
    scene.physics.add.existing(this.sprite, true);
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h).updateFromGameObject();
  }

  /** Balança como gelatina quando alguém quica. */
  wobble(): void {
    const s = this.sprite;
    s.scene.tweens.killTweensOf(s);
    s.setScale(1);
    s.scene.tweens.add({ targets: s, scaleY: { from: 0.86, to: 1 }, duration: 260, ease: 'Elastic.easeOut' });
  }
}

/**
 * Nuvem de algodão-doce (Mundo 10): plataforma atravessável por baixo que afunda devagar
 * enquanto alguém está em cima e volta a subir quando a pessoa sai.
 */
export class CottonPlatform {
  readonly sprite: Phaser.GameObjects.TileSprite;
  private sink = 0;
  private readonly homeY: number;

  constructor(scene: Phaser.Scene, data: { x: number; y: number; width: number }) {
    const w = data.width * TILE_SIZE;
    this.homeY = data.y * TILE_SIZE;
    // Rosado: branco puro sumia contra o céu claro do Reino Doce.
    this.sprite = scene.add.tileSprite(data.x * TILE_SIZE, this.homeY, w, 8, 'cotton').setOrigin(0).setDepth(2).setTint(0xffb8dc);
    scene.physics.add.existing(this.sprite, true);
    const body = this.sprite.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(w, 8).updateFromGameObject();
    body.checkCollision.down = false;
    body.checkCollision.left = false;
    body.checkCollision.right = false;
  }

  update(occupied: boolean, dtMs: number): void {
    const before = this.sink;
    this.sink = cottonSink(this.sink, occupied, dtMs);
    if (this.sink === before) return;
    this.sprite.setY(this.homeY + this.sink);
    (this.sprite.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
  }

  /** Alguém está de pé em cima (encostando no topo). */
  carries(body: Phaser.Physics.Arcade.Body): boolean {
    const s = this.sprite;
    return body.bottom >= s.y - 2 && body.bottom <= s.y + 4 && body.right > s.x && body.x < s.x + s.width && body.velocity.y >= 0;
  }
}

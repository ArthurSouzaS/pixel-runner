import Phaser from 'phaser';
import type { CrusherData } from '../levels/types';
import { type CrusherState, crusherDangerous, crusherStateAt } from '../logic/fortress';
import { TILE_SIZE } from '../logic/levelParser';

/** Prensa que desce do teto: treme antes de descer e esmaga quem estiver embaixo. */
export class Crusher {
  readonly rect = new Phaser.Geom.Rectangle();
  state: CrusherState = { phase: 'up', drop: 0 };
  private readonly block: Phaser.GameObjects.TileSprite;
  private readonly rod: Phaser.GameObjects.Rectangle;
  private readonly x0: number;
  private readonly y0: number;
  private readonly w: number;

  constructor(
    scene: Phaser.Scene,
    private readonly data: CrusherData,
    private readonly onSlam: (x: number, y: number) => void,
  ) {
    this.x0 = data.x * TILE_SIZE;
    this.y0 = data.y * TILE_SIZE;
    this.w = data.width * TILE_SIZE;
    this.rod = scene.add.rectangle(this.x0 + this.w / 2, this.y0, 6, 1, 0x566c86).setOrigin(0.5, 0).setDepth(5);
    this.block = scene.add.tileSprite(this.x0, this.y0, this.w, 14, 'crusher').setOrigin(0).setDepth(6);
  }

  get dangerous(): boolean {
    return crusherDangerous(this.state);
  }

  update(timeMs: number): void {
    const prev = this.state.phase;
    this.state = crusherStateAt(this.data, timeMs);
    const dropPx = this.state.drop * this.data.drop * TILE_SIZE;
    const shake = this.state.phase === 'warning' ? (Math.floor(timeMs / 40) % 2 ? 1 : -1) : 0;
    this.block.setPosition(this.x0 + shake, this.y0 + dropPx);
    this.rod.setSize(6, Math.max(1, dropPx)).setPosition(this.x0 + this.w / 2, this.y0);
    this.rect.setTo(this.x0 + 2, this.y0 + dropPx, this.w - 4, 14);
    if (prev === 'slam' && this.state.phase === 'down') this.onSlam(this.x0 + this.w / 2, this.y0 + dropPx + 14);
  }
}

import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';
import { warnSign } from '../gfx/warnSign';

export const SCARAB_MAX_HP = 15;

type ScarabState = 'sleep' | 'intro' | 'walk' | 'boulder' | 'spray' | 'burrow' | 'tunnel' | 'emerge' | 'dizzy' | 'roar' | 'dying';

/**
 * Escaravelho Dourado — chefe do Mundo 8 (fase 40), guardião da pirâmide.
 *  1. Corre pela arena, faz rochas rolarem pelo chão e cospe areia em leque.
 *  2. Também se enterra: um rastro de poeira anda por baixo da areia até o jogador e ele
 *     salta para fora (a areia pula antes, avisando). Ao sair fica tonto.
 *  3. Tudo mais rápido, com duas rochas por vez.
 * Corre de parede a parede (não persegue o Pix). Só leva dano com pisões (e com os orbes de
 * energia); depois de cada pisão se enterra e sai da areia embaixo do Pix.
 */
export class ScarabBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = SCARAB_MAX_HP;
  get displayName(): string {
    return tOr('boss.scarab', 'ESCARAVELHO DOURADO');
  }
  hp = SCARAB_MAX_HP;

  private mode: ScarabState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private dir: 1 | -1 = -1;
  private cycle = 0;
  private shots = 0;
  private tunnelX = 0;
  private sign: Phaser.GameObjects.Image | null = null;
  private phaseShown = 1;
  /** Enterrou-se para fugir de um pisão (sai sem ficar tonto). */
  private escape = false;
  private readonly home: Phaser.Math.Vector2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, 'scarab', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6);
    this.body.setSize(56, 32).setOffset(8, 12);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(700);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 10) return 1;
    if (this.hp > 5) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    // Saindo da areia ainda está escondido: antes contava como atingível e, acertado nesse
    // instante (pelo orbe de energia, por exemplo), voltava a andar invisível para sempre.
    return this.invulnerable <= 0 && this.visible && this.body.enable && !['sleep', 'intro', 'dying', 'roar', 'burrow', 'tunnel', 'emerge'].includes(this.mode);
  }

  get isActive(): boolean {
    return this.mode !== 'sleep' && this.mode !== 'dying';
  }

  private get onGround(): boolean {
    return this.body.blocked.down || this.body.touching.down;
  }

  wake(): void {
    if (this.mode !== 'sleep') return;
    this.mode = 'intro';
    this.timer = 1500;
    this.setFrame(3);
    sfx.play('bossLand');
    this.hooks.shake(600, 0.01);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  private clearSign(): void {
    this.sign?.destroy();
    this.sign = null;
  }

  reset(): void {
    this.escape = false;
    this.clearSign();
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.phaseShown = 1;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.body.enable = true;
    this.setVisible(true).setFrame(0).setAlpha(1).setAngle(0).setScale(1);
    this.body.reset(this.home.x, this.home.y);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  hit(): boolean {
    if (!this.isVulnerable) return false;
    this.hp -= 1;
    this.invulnerable = 1000;
    this.hooks.onHealthChange(this.hp, this.maxHp);
    this.hooks.shake(200, 0.012);
    sfx.play('bossHit');
    this.setFrame(2).setAngle(0);
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    if (this.phase !== this.phaseShown) {
      this.phaseShown = this.phase;
      this.mode = 'roar';
      this.timer = 1100;
      this.invulnerable = 1500;
      this.body.setVelocityX(0);
      sfx.play('bossLand');
      this.hooks.shake(700, 0.016);
      return true;
    }
    // Depois do pisão ele se enterra na hora e sai da areia embaixo do Pix (sem ficar tonto).
    this.body.setVelocityX(0);
    this.escape = true;
    this.mode = 'burrow';
    this.timer = 350;
    this.setFrame(3);
    return true;
  }

  private die(): void {
    this.mode = 'dying';
    this.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.scene.time.addEvent({
      delay: 110,
      repeat: 12,
      callback: () => {
        this.hooks.dust(this.x + Phaser.Math.Between(-28, 28), this.y + Phaser.Math.Between(-18, 18), 10);
        this.hooks.shake(100, 0.008);
        this.setFrame(Math.random() < 0.5 ? 2 : 3);
      },
    });
    this.scene.time.delayedCall(1700, () => {
      sfx.play('explosion');
      this.hooks.shake(700, 0.018);
      this.hooks.dust(this.x, this.y, 60);
      this.hooks.onDefeated(this.x, this.y);
      this.destroy();
    });
  }

  private face(x: number): void {
    this.dir = x < this.x ? -1 : 1;
    this.setFlipX(this.dir > 0);
  }

  private nextAttack(player: Player): void {
    this.cycle++;
    const pick = this.phase === 1 ? ['boulder', 'spray', 'boulder', 'spray'] : this.phase === 2 ? ['burrow', 'boulder', 'spray', 'burrow', 'boulder'] : ['burrow', 'spray', 'boulder', 'burrow', 'boulder'];
    let next = pick[this.cycle % pick.length] as ScarabState;
    // Só cava com os pés no chão da arena (nunca no ar ou em cima de algo).
    if (next === 'burrow' && !this.onArenaFloor) next = 'spray';
    this.face(player.x);
    this.body.setVelocityX(0);
    this.mode = next;
    this.timer = next === 'burrow' ? 500 : 450;
    this.shots = next === 'boulder' && this.phase === 3 ? 2 : 1;
    this.setFrame(3);
  }

  /** Pés no piso da arena (onde dá para cavar). */
  private get onArenaFloor(): boolean {
    return this.onGround && this.body.bottom >= this.arena.groundY - 6;
  }

  private toWalk(ms = 1000): void {
    this.mode = 'walk';
    this.timer = ms + Math.random() * 500 - this.phase * 120;
    this.setFrame(0).setAngle(0);
  }

  /** Embaixo da areia não ataca (só ao sair). */
  private get canAttack(): boolean {
    return this.visible && this.body.enable && this.mode !== 'tunnel' && this.mode !== 'emerge';
  }

  private rollBoulder(): void {
    if (!this.canAttack) return;
    sfx.play('bossLand');
    const { groundY } = this.arena;
    // A pedra sai rolando do chão onde ele está.
    const b = this.hooks.fireBullet(this.x + this.dir * 34, Math.min(groundY, this.body.bottom) - 12, this.dir * (150 + this.phase * 20), 0, 'boulder');
    b.setScale(2).setAngularVelocity(this.dir * 400);
  }

  private sandSpray(player: Player): void {
    if (!this.canAttack) return;
    sfx.play('shoot');
    const n = this.phase === 1 ? 4 : 6;
    const hy = this.y - 6;
    const base = Math.atan2(player.y - hy, player.x - this.x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.2;
      this.hooks.fireBullet(this.x + this.dir * 20, hy, Math.cos(a) * 165, Math.sin(a) * 165, 'bullet');
    }
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying') return;
    this.timer -= delta;
    this.invulnerable -= delta;
    if (this.visible) this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.5 : 1) : 1);
    if (this.invulnerable <= 0 && this.frame.name === '2') this.setFrame(0);
    const { minX, maxX, groundY } = this.arena;
    const phase = this.phase;

    switch (this.mode) {
      case 'intro':
      case 'roar':
        this.setFrame(Math.floor(this.timer / 120) % 2 ? 3 : 0);
        if (this.timer <= 0) this.toWalk();
        break;

      case 'walk': {
        // Corre de parede a parede (como um besouro em disparada), sem perseguir o Pix:
        // dá para pular por cima dele quando ele passa.
        if (!this.onGround) break;
        if (this.x <= minX + 40) this.dir = 1;
        else if (this.x >= maxX - 40) this.dir = -1;
        this.setFlipX(this.dir > 0);
        this.body.setVelocityX(this.dir * (80 + phase * 20));
        if (this.invulnerable <= 0) this.setFrame(Math.floor(this.scene.time.now / 120) % 2);
        if (this.timer <= 0) this.nextAttack(player);
        break;
      }

      case 'boulder':
        if (this.timer <= 0) {
          this.rollBoulder();
          this.shots--;
          if (this.shots > 0) this.timer = 600;
          else this.toWalk(800);
        }
        break;

      case 'spray':
        if (this.timer <= 0) {
          this.sandSpray(player);
          this.toWalk(800);
        }
        break;

      case 'burrow':
        // Cava: afunda na areia e some (a poeira sai nos pés dele).
        this.body.setVelocityX(0);
        this.hooks.dust(this.x + Phaser.Math.Between(-24, 24), this.body.bottom - 2, 2);
        this.setAngle(Math.sin(this.scene.time.now / 40) * 4);
        if (this.timer <= 0) {
          this.setAngle(0).setVisible(false);
          this.body.enable = false;
          this.tunnelX = this.x;
          this.clearSign();
          this.sign = warnSign(this.scene, this.tunnelX, groundY);
          this.mode = 'tunnel';
          this.timer = 1300 - phase * 150;
          sfx.play('vent');
        }
        break;

      case 'tunnel': {
        // Rastro de poeira andando por baixo da areia até o jogador.
        const target = Phaser.Math.Clamp(player.x, minX + 40, maxX - 40);
        const step = Math.sign(target - this.tunnelX) * Math.min(Math.abs(target - this.tunnelX), (180 + phase * 30) * (delta / 1000));
        this.tunnelX += step;
        this.sign?.setX(this.tunnelX);
        if (Math.random() < 0.6) this.hooks.dust(this.tunnelX, groundY - 2, 2);
        if (this.timer <= 0) {
          // Aviso: a areia pula no lugar de onde ele vai sair.
          this.mode = 'emerge';
          this.timer = 500;
          sfx.play('bossLand');
        }
        break;
      }

      case 'emerge':
        this.hooks.dust(this.tunnelX + Phaser.Math.Between(-16, 16), groundY - 2, 3);
        if (this.timer <= 0) {
          this.clearSign();
          this.setVisible(true).setAlpha(1);
          this.body.enable = true;
          this.body.reset(this.tunnelX, groundY - 30);
          this.body.setVelocity(0, -320);
          this.hooks.shake(300, 0.014);
          this.hooks.dust(this.tunnelX, groundY, 20);
          for (const d of [-1, 1]) this.hooks.fireBullet(this.tunnelX + d * 30, groundY - 5, d * (150 + phase * 20), 0, 'bullet');
          if (this.escape) {
            // Saída de fuga (depois de um pisão): já volta a correr.
            this.escape = false;
            this.toWalk(700);
          } else {
            // Ao sair da areia fica tonto (boa hora para pisar nele).
            this.mode = 'dizzy';
            this.timer = 1300 - phase * 100;
          }
        }
        break;

      case 'dizzy':
        if (this.onGround) this.body.setVelocityX(0);
        this.setAngle(Math.sin(this.scene.time.now / 70) * 5);
        if (this.timer <= 0) this.toWalk();
        break;

    }
    if (this.body.enable) this.x = Phaser.Math.Clamp(this.x, minX + 36, maxX - 36);
  }
}

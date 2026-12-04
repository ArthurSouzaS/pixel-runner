import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';
import { warnSign } from '../gfx/warnSign';

export const TREE_MAX_HP = 14;

type TreeState = 'sleep' | 'intro' | 'walk' | 'aim' | 'gust' | 'rootsWarn' | 'bow' | 'roar' | 'sink' | 'dying';

/**
 * Árvore Anciã — chefe do Mundo 6 (fase 30): uma árvore gigante que anda devagar.
 *  1. Atira bolotas em leque e faz brotar raízes espinhosas do chão (o chão treme e
 *     solta terra onde elas vão sair). Depois das raízes ela se curva, cansada.
 *  2. Também solta um vendaval de folhas cortantes em ondas.
 *  3. Tudo mais rápido, com raízes em duas levas.
 * Enraizada (não anda atrás do Pix). Só leva dano com pisões na copa (e com os orbes de energia);
 * depois de cada pisão afunda na terra e brota do outro lado, com bolotas caindo da copa.
 */
export class AncientTreeBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = TREE_MAX_HP;
  get displayName(): string {
    return tOr('boss.tree', 'ÁRVORE ANCIÃ');
  }
  hp = TREE_MAX_HP;

  private mode: TreeState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private dir: 1 | -1 = -1;
  private cycle = 0;
  private waves = 0;
  private phaseShown = 1;
  private lastPlayerX = 0;
  private readonly home: Phaser.Math.Vector2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, 'tree', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6);
    this.body.setSize(52, 42).setOffset(12, 12);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(700);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 9) return 1;
    if (this.hp > 4) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && !['sleep', 'intro', 'dying', 'roar', 'sink'].includes(this.mode);
  }

  get isActive(): boolean {
    return this.mode !== 'sleep' && this.mode !== 'dying' && this.mode !== 'sink';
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

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.phaseShown = 1;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.body.enable = true;
    this.setFrame(0).setAlpha(1).setAngle(0).setScale(1);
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
    this.setFrame(2).setScale(1);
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
    // Depois do pisão ela afunda na terra e brota do outro lado da arena.
    this.sink();
    return true;
  }

  private die(): void {
    this.mode = 'dying';
    this.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.scene.time.addEvent({
      delay: 120,
      repeat: 12,
      callback: () => {
        this.hooks.dust(this.x + Phaser.Math.Between(-28, 28), this.y + Phaser.Math.Between(-24, 20), 10);
        this.hooks.shake(100, 0.008);
        this.setFrame(Math.random() < 0.5 ? 2 : 3);
      },
    });
    this.scene.time.delayedCall(1700, () => {
      sfx.play('explosion');
      this.hooks.shake(700, 0.018);
      this.hooks.dust(this.x, this.y, 50);
      // Uma chuva de folhas: a árvore volta a ser só uma árvore (sã) e some em paz.
      for (let i = 0; i < 16; i++) {
        const leaf = this.scene.add.image(this.x + Phaser.Math.Between(-30, 30), this.y - 30, 'leaf').setDepth(20).setScale(2);
        this.scene.tweens.add({ targets: leaf, x: leaf.x + Phaser.Math.Between(-60, 60), y: leaf.y + 90, angle: 360, alpha: 0, duration: 1400 + i * 40, onComplete: () => leaf.destroy() });
      }
      this.hooks.onDefeated(this.x, this.y);
      this.destroy();
    });
  }

  private face(x: number): void {
    this.dir = x < this.x ? -1 : 1;
  }

  private nextAttack(player: Player): void {
    this.cycle++;
    const pick = this.phase === 1 ? ['aim', 'rootsWarn', 'aim', 'rootsWarn'] : this.phase === 2 ? ['rootsWarn', 'gust', 'aim', 'rootsWarn', 'gust'] : ['gust', 'rootsWarn', 'aim', 'rootsWarn', 'gust'];
    const next = pick[this.cycle % pick.length] as TreeState;
    this.face(player.x);
    this.body.setVelocityX(0);
    this.mode = next;
    this.timer = next === 'rootsWarn' ? 0 : 450;
    this.waves = next === 'gust' ? (this.phase === 3 ? 4 : 3) : this.phase === 3 ? 2 : 1;
    this.setFrame(3);
    if (next === 'rootsWarn') this.roots(player);
  }

  private toWalk(ms = 1000): void {
    this.mode = 'walk';
    this.timer = ms + Math.random() * 500 - this.phase * 120;
    this.setFrame(0).setScale(1);
  }

  private throwAcorns(player: Player): void {
    sfx.play('shoot');
    const n = this.phase === 1 ? 3 : 5;
    const hy = this.y - 18;
    const base = Math.atan2(player.y - hy, player.x - this.x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.22;
      const acorn = this.hooks.fireBullet(this.x, hy, Math.cos(a) * 165, Math.sin(a) * 165, 'acorn');
      acorn.setScale(2).setAngularVelocity(360);
    }
  }

  /** Raízes espinhosas: terra voando avisa onde vão brotar; depois sobem do chão. */
  private roots(player: Player): void {
    const { groundY, minX, maxX } = this.arena;
    const count = 3 + this.phase;
    const xs = [player.x];
    for (let i = 1; i < count; i++) xs.push(Phaser.Math.Between(minX + 20, maxX - 20));
    this.hooks.shake(500, 0.006);
    const volleys = this.phase === 3 ? 2 : 1;
    for (let v = 0; v < volleys; v++) {
      xs.forEach((x0, i) => {
        const x = v === 0 ? x0 : Phaser.Math.Clamp(x0 + (i % 2 ? 40 : -40), minX + 20, maxX - 20);
        const delay = v * 900;
        this.scene.time.delayedCall(delay, () => {
          if (!this.active || this.mode === 'dying') return;
          // Aviso: terrinha pulando no lugar.
          const warn = this.scene.time.addEvent({ delay: 90, repeat: 6, callback: () => this.hooks.dust(x, groundY - 2, 2) });
          const sign = warnSign(this.scene, x, groundY, 700);
          sign.setDepth(20);
          this.scene.time.delayedCall(700, () => {
            warn.remove();
            if (!this.active || this.mode === 'dying') return;
            for (const dx of [-5, 5]) {
              const thorn = this.hooks.fireBullet(x + dx, groundY - 4, 0, -240, 'thorn');
              thorn.setScale(2);
            }
          });
        });
      });
    }
    sfx.play('bossLand');
    // Depois das raízes ela fica curvada, cansada (boa hora para pisar na copa).
    this.mode = 'bow';
    this.timer = 1500 + (volleys - 1) * 900 - this.phase * 100;
  }

  /**
   * Depois de um pisão: afunda na terra (intocável) enquanto bolotas caem da copa em cima do
   * Pix (com aviso), e brota do lado oposto da arena (a terra pula antes, avisando).
   */
  private sink(): void {
    const { minX, maxX, groundY } = this.arena;
    this.mode = 'sink';
    this.setScale(1);
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    const startY = this.y;
    sfx.play('crumble');
    this.hooks.dust(this.x, groundY, 18);
    const n = 2 + this.phase;
    for (let i = 0; i < n; i++) {
      const x = Phaser.Math.Clamp(this.lastPlayerX + (i - (n - 1) / 2) * 44, minX + 20, maxX - 20);
      warnSign(this.scene, x, groundY, 650).setDepth(20);
      this.scene.time.delayedCall(650, () => {
        if (!this.active || this.mode === 'dying') return;
        const acorn = this.hooks.fireBullet(x, groundY - 170, 0, 210, 'acorn');
        acorn.setScale(2).setAngularVelocity(360);
      });
    }
    const dest = this.lastPlayerX < (minX + maxX) / 2 ? maxX - 60 : minX + 60;
    this.scene.tweens.add({
      targets: this,
      y: startY + 50,
      alpha: 0,
      duration: 500,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (this.mode !== 'sink') return;
        this.x = dest;
        const warn = this.scene.time.addEvent({ delay: 90, repeat: 6, callback: () => this.hooks.dust(dest, groundY - 2, 3) });
        this.scene.tweens.add({
          targets: this,
          y: startY,
          alpha: 1,
          delay: 650,
          duration: 450,
          ease: 'Back.easeOut',
          onStart: () => {
            warn.remove();
            sfx.play('bossLand');
            this.hooks.shake(300, 0.012);
          },
          onComplete: () => {
            if (this.mode !== 'sink') return;
            this.body.enable = true;
            this.body.reset(this.x, this.y);
            this.toWalk(600);
          },
        });
      },
    });
  }

  /** Vendaval de folhas: ondas de folhas cortantes em alturas diferentes. */
  private gust(): void {
    sfx.play('dash');
    const { groundY } = this.arena;
    const heights = this.waves % 2 ? [groundY - 10, groundY - 46] : [groundY - 28, groundY - 64];
    for (const y of heights) {
      const leaf = this.hooks.fireBullet(this.x + this.dir * 30, y, this.dir * (150 + this.phase * 15), 0, 'leaf');
      leaf.setScale(2).setAngularVelocity(this.dir * 540);
    }
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying') return;
    this.lastPlayerX = player.x;
    // Embaixo da terra: quem manda são as animações de afundar e brotar.
    if (this.mode === 'sink') {
      this.invulnerable -= delta;
      return;
    }
    this.timer -= delta;
    this.invulnerable -= delta;
    this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.5 : 1) : 1);
    if (this.invulnerable <= 0 && this.frame.name === '2') this.setFrame(0);
    const { minX, maxX } = this.arena;
    const phase = this.phase;

    switch (this.mode) {
      case 'intro':
      case 'roar':
        this.setFrame(Math.floor(this.timer / 120) % 2 ? 3 : 0);
        if (this.timer <= 0) this.toWalk();
        break;

      case 'walk': {
        // Enraizada: não anda atrás do Pix, só se vira e balança os galhos.
        if (!this.onGround) break;
        this.face(player.x);
        this.body.setVelocityX(0);
        if (this.invulnerable <= 0) this.setFrame(0);
        if (this.timer <= 0) this.nextAttack(player);
        break;
      }

      case 'aim':
        if (this.timer <= 0) {
          this.throwAcorns(player);
          this.waves--;
          if (this.waves > 0) this.timer = 400;
          else this.toWalk(800);
        }
        break;

      case 'gust':
        if (this.timer <= 0) {
          this.gust();
          this.waves--;
          if (this.waves > 0) this.timer = 420 - phase * 40;
          else this.toWalk(900);
        }
        break;

      case 'bow':
        this.body.setVelocityX(0);
        this.setScale(1, 0.92);
        if (this.timer <= 0) this.toWalk();
        break;

    }
    this.x = Phaser.Math.Clamp(this.x, minX + 36, maxX - 36);
  }
}

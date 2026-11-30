import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';

export const VULTO_MAX_HP = 12;

type VultoState = 'sleep' | 'intro' | 'walk' | 'aim' | 'toVent' | 'sink' | 'hidden' | 'rise' | 'dash' | 'rest' | 'beaten' | 'fleeing' | 'dying';

/** Altura (px) que o Capitão afunda ao entrar numa tubulação. */
const SINK_DEPTH = 46;

/**
 * Capitão Vulto — segundo chefe secreto, o "pai" do Pix (mesmo formato de capacete).
 * Arremessa facas em leque, entra numa tubulação do chão e sai por outra (que pisca
 * antes, avisando) e, a partir da fase 2, avança correndo. Fica invisível e intocável
 * dentro dos canos. Ao perder, não explode: conversa com o Pix e foge por um cano.
 */
export class VultoBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = VULTO_MAX_HP;
  get displayName(): string {
    return tOr('boss.vulto', 'CAPITÃO VULTO');
  }
  hp = VULTO_MAX_HP;

  private mode: VultoState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private dir: 1 | -1 = -1;
  private cycle = 0;
  private volleys = 0;
  private exitVent = 0;
  private sinkTop = 0;
  private readonly home: Phaser.Math.Vector2;
  private readonly vents: Phaser.GameObjects.Image[] = [];
  private warning: Phaser.GameObjects.Text | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number; vents: number[] },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, 'vulto', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6).setFlipX(true);
    this.body.setSize(28, 38).setOffset(10, 6);
    this.body.setCollideWorldBounds(true);
    // Tubulações no chão (atrás do Capitão quando ele afunda).
    for (const vx of arena.vents) this.vents.push(scene.add.image(vx, arena.groundY - 5, 'ship-vent').setScale(2).setDepth(7));
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 8) return 1;
    if (this.hp > 4) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && ['walk', 'aim', 'rest', 'dash', 'toVent'].includes(this.mode);
  }

  get isActive(): boolean {
    return !['sleep', 'dying', 'beaten', 'fleeing'].includes(this.mode) && this.mode !== 'hidden';
  }

  wake(): void {
    if (this.mode !== 'sleep') return;
    this.mode = 'intro';
    this.timer = 1400;
    this.setFrame(3);
    sfx.play('vent');
    this.hooks.shake(500, 0.008);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.clearWarning();
    this.body.checkCollision.none = false;
    this.setFrame(0).setAlpha(1).setVisible(true).setCrop();
    this.body.enable = true;
    this.body.setAllowGravity(true);
    this.body.reset(this.home.x, this.home.y);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  hit(): boolean {
    if (!this.isVulnerable) return false;
    this.hp -= 1;
    this.invulnerable = 900;
    this.hooks.onHealthChange(this.hp, this.maxHp);
    this.hooks.shake(180, 0.01);
    sfx.play('bossHit');
    this.setFrame(2);
    if (this.hp <= 0) {
      this.beaten();
      return true;
    }
    // Depois do pisão, foge para um cano (não dá para ficar pulando na cabeça dele).
    this.goToVent();
    return true;
  }

  // ---------------------------------------------------------------------------
  // Fim da luta: revelação e fuga
  // ---------------------------------------------------------------------------

  private beaten(): void {
    this.mode = 'beaten';
    this.clearWarning();
    this.body.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    // Sem colisão ele atravessaria o chão: fica parado, de pé no piso.
    this.body.setAllowGravity(false);
    // Na frente das saídas de ar (senão a grade cobria os pés e ele parecia afundado no chão).
    this.setAlpha(1).setVisible(true).setCrop().setDepth(8);
    // O desenho tem 44 px de altura (22 x 2) com origem no centro: os pés ficam em y + 22.
    this.scene.tweens.add({ targets: this, y: this.arena.groundY - 22, duration: 250 });
    this.scene.time.delayedCall(900, () => {
      this.setFrame(0);
      const flee = (): void => this.flee();
      if (this.hooks.talk) {
        this.hooks.talk(
          [
            { speaker: 'vulto', key: 'vulto.end.1' },
            { speaker: 'pix', key: 'vulto.end.2' },
            { speaker: 'vulto', key: 'vulto.end.3' },
            { speaker: 'pix', key: 'vulto.end.4' },
            { speaker: 'vulto', key: 'vulto.end.5' },
          ],
          flee,
        );
      } else flee();
    });
  }

  private flee(): void {
    this.mode = 'fleeing';
    // Volta para trás da grade: ele entra pela saída de ar.
    this.setDepth(6);
    const vent = this.nearestVent(this.x);
    this.face(vent.x);
    this.scene.tweens.add({
      targets: this,
      x: vent.x,
      duration: Math.max(200, Math.abs(vent.x - this.x) * 6),
      onUpdate: () => this.setFrame(Math.floor(this.scene.time.now / 120) % 2),
      onComplete: () => {
        sfx.play('vent');
        this.body.enable = false;
        const top = this.y;
        this.scene.tweens.addCounter({
          from: 0,
          to: SINK_DEPTH,
          duration: 700,
          onUpdate: (tw) => this.sinkTo(top, tw.getValue() ?? 0),
          onComplete: () => {
            this.hooks.onDefeated(vent.x, this.arena.groundY - 20);
            this.destroy();
          },
        });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Movimento e ataques
  // ---------------------------------------------------------------------------

  private face(x: number): void {
    this.dir = x < this.x ? -1 : 1;
    this.setFlipX(this.dir < 0);
  }

  private nearestVent(x: number): Phaser.GameObjects.Image {
    return this.vents.reduce((best, v) => (Math.abs(v.x - x) < Math.abs(best.x - x) ? v : best), this.vents[0]);
  }

  /** Afunda (ou sobe) cortando a parte de baixo do desenho, como se entrasse no cano. */
  private sinkTo(top: number, depth: number): void {
    this.y = top + depth;
    const visible = Math.max(0, this.height - depth / this.scaleY);
    this.setCrop(0, 0, this.width, visible);
  }

  private toWalk(ms = 900): void {
    this.mode = 'walk';
    this.timer = ms + Math.random() * 400 - this.phase * 100;
    this.setFrame(0).setCrop();
  }

  private nextAttack(player: Player): void {
    this.cycle++;
    const pick = this.phase === 1 ? ['aim', 'aim', 'vent'] : this.phase === 2 ? ['aim', 'vent', 'dash', 'aim', 'vent'] : ['vent', 'aim', 'dash', 'vent', 'dash'];
    const next = pick[this.cycle % pick.length];
    this.face(player.x);
    this.body.setVelocityX(0);
    if (next === 'aim') {
      this.mode = 'aim';
      this.timer = 420;
      this.volleys = this.phase === 3 ? 2 : 1;
      this.setFrame(3);
    } else if (next === 'dash') {
      this.mode = 'aim';
      this.timer = 300;
      this.volleys = 0;
      this.setFrame(3);
    } else {
      this.goToVent();
    }
  }

  private throwKnives(player: Player): void {
    sfx.play('knife');
    const n = this.phase === 1 ? 3 : 5;
    const spread = this.phase === 1 ? 0.22 : 0.18;
    const hx = this.x + this.dir * 14;
    const hy = this.y - 6;
    const base = Math.atan2(player.y - hy, player.x - hx);
    const speed = 170 + this.phase * 15;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * spread;
      const knife = this.hooks.fireBullet(hx, hy, Math.cos(a) * speed, Math.sin(a) * speed, 'knife');
      knife.setRotation(a);
    }
  }

  private ringOfKnives(): void {
    sfx.play('knife');
    const n = this.phase === 3 ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      const knife = this.hooks.fireBullet(this.x, this.y - 10, Math.cos(a) * 150, Math.sin(a) * 150, 'knife');
      knife.setRotation(a);
    }
  }

  private goToVent(): void {
    this.mode = 'toVent';
    this.timer = 1600;
    this.setFrame(0);
  }

  private clearWarning(): void {
    this.scene.tweens.killTweensOf(this.vents);
    if (this.warning) this.scene.tweens.killTweensOf(this.warning);
    this.warning?.destroy();
    this.warning = null;
    this.vents.forEach((v) => v.clearTint().setAlpha(1));
  }

  think(player: Player, delta: number): void {
    if (['sleep', 'dying', 'beaten', 'fleeing'].includes(this.mode)) return;
    this.timer -= delta;
    this.invulnerable -= delta;
    if (this.mode !== 'hidden') this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.5 : 1) : 1);
    if (this.invulnerable <= 0 && this.frame.name === '2') this.setFrame(0);
    const { minX, maxX, groundY } = this.arena;
    const phase = this.phase;

    switch (this.mode) {
      case 'intro':
        this.face(player.x);
        this.setFrame(Math.floor(this.timer / 120) % 2 ? 3 : 0);
        if (this.timer <= 0) this.toWalk();
        break;

      case 'walk': {
        this.face(player.x);
        const close = Math.abs(player.x - this.x) < 50;
        this.body.setVelocityX(close ? 0 : this.dir * (50 + phase * 15));
        if (this.invulnerable <= 0) this.setFrame(close ? 0 : Math.floor(this.scene.time.now / 160) % 2);
        if (this.timer <= 0) this.nextAttack(player);
        break;
      }

      case 'aim':
        this.face(player.x);
        if (this.timer <= 0) {
          if (this.volleys > 0) {
            this.throwKnives(player);
            this.volleys--;
            this.timer = 380;
            if (this.volleys === 0) this.toWalk(700);
          } else {
            this.mode = 'dash';
            this.timer = 650;
            sfx.play('dash');
          }
        }
        break;

      case 'dash':
        this.body.setVelocityX(this.dir * (260 + phase * 30));
        this.setFrame(1);
        this.hooks.dust(this.x - this.dir * 12, groundY - 2, 1);
        if (this.timer <= 0 || this.x <= minX + 26 || this.x >= maxX - 26) {
          this.body.setVelocityX(0);
          this.mode = 'rest';
          this.timer = 900 - phase * 100;
        }
        break;

      case 'rest':
        this.body.setVelocityX(0);
        if (this.timer <= 0) this.toWalk();
        break;

      case 'toVent': {
        const vent = this.nearestVent(this.x);
        this.face(vent.x);
        const dist = vent.x - this.x;
        this.body.setVelocityX(Math.abs(dist) < 4 ? 0 : Math.sign(dist) * 150);
        if (this.invulnerable <= 0) this.setFrame(Math.floor(this.scene.time.now / 100) % 2);
        if ((Math.abs(dist) < 4 && (this.body.blocked.down || this.body.touching.down)) || this.timer <= 0) {
          this.x = vent.x;
          this.body.setVelocity(0, 0);
          this.body.enable = false;
          this.sinkTop = this.y;
          this.mode = 'sink';
          this.timer = 500;
          sfx.play('vent');
          this.hooks.dust(this.x, groundY, 10);
        }
        break;
      }

      case 'sink':
        this.sinkTo(this.sinkTop, SINK_DEPTH * (1 - Math.max(0, this.timer) / 500));
        if (this.timer <= 0) {
          this.setVisible(false);
          this.mode = 'hidden';
          this.timer = 1000 - phase * 120;
          // Sai pelo cano mais perto do jogador (na fase 3, bem embaixo dele), nunca pelo mesmo.
          const options = this.vents.map((v, i) => ({ v, i })).filter(({ v }) => Math.abs(v.x - this.x) > 8);
          options.sort((a, b) => Math.abs(a.v.x - player.x) - Math.abs(b.v.x - player.x));
          const choice = phase === 3 ? options[0] : options[Math.min(options.length - 1, Math.floor(Math.random() * 2))];
          this.exitVent = choice.i;
          const vent = this.vents[this.exitVent];
          vent.setTint(0xb13e53);
          this.warning = this.scene.add.text(vent.x, groundY - 24, '!', { fontFamily: '"Press Start 2P"', fontSize: '12px', color: '#ffcd75', stroke: '#1a1c2c', strokeThickness: 3 }).setOrigin(0.5).setDepth(20);
          this.scene.tweens.add({ targets: [vent, this.warning], alpha: 0.3, duration: 120, yoyo: true, repeat: -1 });
        }
        break;

      case 'hidden':
        if (this.timer <= 0) {
          const vent = this.vents[this.exitVent];
          this.scene.tweens.killTweensOf(vent);
          this.clearWarning();
          this.x = vent.x;
          this.setVisible(true).setAlpha(1).setCrop();
          this.y = groundY - 30;
          this.body.enable = true;
          this.body.reset(this.x, this.y);
          this.body.setVelocity(0, -360);
          this.mode = 'rise';
          this.timer = 400;
          sfx.play('vent');
          this.hooks.dust(this.x, groundY, 14);
          this.hooks.shake(200, 0.01);
          if (phase >= 2) this.ringOfKnives();
        }
        break;

      case 'rise':
        this.face(player.x);
        if (this.timer <= 0 && (this.body.blocked.down || this.body.touching.down)) this.toWalk(600);
        break;
    }
    if (this.body.enable) this.x = Phaser.Math.Clamp(this.x, minX + 22, maxX - 22);
  }
}

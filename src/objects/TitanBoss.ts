import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';

export const TITAN_MAX_HP = 15;

type TitanState = 'sleep' | 'intro' | 'walk' | 'crouch' | 'leap' | 'missiles' | 'beamCharge' | 'overheat' | 'roar' | 'purge' | 'beaten' | 'dying';

export interface TitanHooks extends BossHooks {
  /** Varredura de laser horizontal na altura `y` (avisa `warnMs` antes, fica `onMs` ligada). */
  beam: (y: number, warnMs: number, onMs: number) => void;
}

/**
 * Titã de Aço — chefe do Mundo 7 (fase 35), um robô gigante pilotado pelo Capitão Vulto.
 *  1. Salta e cai com onda de choque; dispara mísseis em leque.
 *  2. Também varre a arena com lasers (um rente ao chão, outro no alto: pule ou fique embaixo).
 *     Depois dos lasers ele superaquece e solta vapor (boa hora para pisar nele).
 *  3. Tudo mais rápido, com lasers em sequência.
 * Patrulha de parede a parede (não persegue o Pix). Só leva dano com pisões (e orbes de energia);
 * depois de cada pisão solta vapor para cima e bate o pé. Ao perder, o Vulto conversa com o Pix e foge.
 */
export class TitanBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = TITAN_MAX_HP;
  get displayName(): string {
    return tOr('boss.titan', 'TITÃ DE AÇO');
  }
  hp = TITAN_MAX_HP;

  private mode: TitanState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private dir: 1 | -1 = -1;
  private cycle = 0;
  private shots = 0;
  private phaseShown = 1;
  private purged = false;
  private readonly home: Phaser.Math.Vector2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: TitanHooks,
  ) {
    super(scene, x, y, 'titan', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6);
    this.body.setSize(60, 40).setOffset(10, 10);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(700);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 10) return 1;
    if (this.hp > 5) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && !['sleep', 'intro', 'dying', 'beaten', 'roar', 'purge'].includes(this.mode);
  }

  get isActive(): boolean {
    return !['sleep', 'dying', 'beaten'].includes(this.mode);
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
    this.hooks.shake(600, 0.012);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.phaseShown = 1;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.body.checkCollision.none = false;
    this.body.setAllowGravity(true);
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
      this.beaten();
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
    // Depois do pisão ele não foge: solta vapor pelas costas (jatos para cima) e, logo
    // depois, bate o pé (onda de choque no chão). Quem ficou em cima ou perto precisa sair.
    this.mode = 'purge';
    this.timer = 650;
    this.purged = false;
    this.body.setVelocityX(0);
    return true;
  }

  // ---------------------------------------------------------------------------
  // Fim da luta: o Vulto sai da cabine, conversa e foge
  // ---------------------------------------------------------------------------

  private beaten(): void {
    this.mode = 'beaten';
    this.body.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.setAlpha(1).setFrame(3);
    this.scene.tweens.add({ targets: this, y: this.arena.groundY - 26, duration: 250 });
    const sparks = this.scene.time.addEvent({ delay: 200, loop: true, callback: () => this.hooks.dust(this.x + Phaser.Math.Between(-30, 30), this.y + Phaser.Math.Between(-20, 10), 4) });
    this.scene.time.delayedCall(900, () => {
      const escape = (): void => {
        sparks.remove();
        this.explode();
      };
      if (this.hooks.talk) {
        this.hooks.talk(
          [
            { speaker: 'vulto', key: 'titan.end.1' },
            { speaker: 'pix', key: 'titan.end.2' },
            { speaker: 'vulto', key: 'titan.end.3' },
            { speaker: 'vulto', key: 'titan.end.4' },
          ],
          escape,
        );
      } else escape();
    });
  }

  private explode(): void {
    this.mode = 'dying';
    // Cápsula de fuga do Vulto subindo para o céu.
    const pod = this.scene.add.image(this.x, this.y - 30, 'vulto', 0).setDepth(20).setScale(0.6);
    this.scene.tweens.add({ targets: pod, y: -60, angle: 20, duration: 1600, ease: 'Quad.easeIn', onComplete: () => pod.destroy() });
    sfx.play('vent');
    this.scene.time.addEvent({
      delay: 110,
      repeat: 10,
      callback: () => {
        this.hooks.dust(this.x + Phaser.Math.Between(-30, 30), this.y + Phaser.Math.Between(-24, 20), 10);
        this.hooks.shake(100, 0.01);
      },
    });
    this.scene.time.delayedCall(1300, () => {
      sfx.play('explosion');
      this.hooks.shake(800, 0.02);
      this.hooks.dust(this.x, this.y, 60);
      this.hooks.onDefeated(this.x, this.y);
      this.destroy();
    });
  }

  // ---------------------------------------------------------------------------
  // Ataques
  // ---------------------------------------------------------------------------

  private face(x: number): void {
    this.dir = x < this.x ? -1 : 1;
  }

  private nextAttack(player: Player): void {
    this.cycle++;
    const pick = this.phase === 1 ? ['missiles', 'crouch', 'missiles', 'crouch'] : this.phase === 2 ? ['beamCharge', 'missiles', 'crouch', 'beamCharge', 'crouch'] : ['beamCharge', 'crouch', 'missiles', 'beamCharge', 'missiles'];
    const next = pick[this.cycle % pick.length] as TitanState;
    this.face(player.x);
    this.body.setVelocityX(0);
    this.mode = next;
    this.timer = next === 'crouch' ? 380 : next === 'beamCharge' ? 500 : 420;
    this.shots = this.phase === 3 ? 2 : 1;
    this.setFrame(3);
  }

  private toWalk(ms = 1000): void {
    this.mode = 'walk';
    this.timer = ms + Math.random() * 500 - this.phase * 120;
    this.setFrame(0).setScale(1);
  }

  private fireMissiles(player: Player): void {
    sfx.play('shoot');
    const n = this.phase === 1 ? 3 : 5;
    const hy = this.y - 22;
    const base = Math.atan2(player.y - hy, player.x - this.x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.2;
      const m = this.hooks.fireBullet(this.x + this.dir * 20, hy, Math.cos(a) * 175, Math.sin(a) * 175, 'missile');
      m.setScale(2).setRotation(a);
    }
  }

  private lasers(): void {
    const { groundY } = this.arena;
    const low = groundY - 8;
    const high = groundY - 44;
    sfx.play('shoot');
    if (this.phase === 3) {
      this.hooks.beam(low, 700, 700);
      this.scene.time.delayedCall(1300, () => this.active && this.mode !== 'dying' && this.hooks.beam(high, 600, 700));
    } else {
      this.hooks.beam(this.cycle % 2 ? low : high, 800, 800);
    }
  }

  private shockwave(): void {
    const { groundY } = this.arena;
    this.hooks.shake(400, 0.018);
    this.hooks.dust(this.x, groundY, 24);
    sfx.play('bossLand');
    const speed = 160 + this.phase * 20;
    for (const d of [-1, 1]) this.hooks.fireBullet(this.x + d * 34, groundY - 5, d * speed, 0, 'bullet');
  }

  think(player: Player, delta: number): void {
    if (['sleep', 'dying', 'beaten'].includes(this.mode)) return;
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
        // Patrulha de robô: vai de parede a parede no mesmo passo, sem perseguir o Pix.
        if (!this.onGround) break;
        if (this.x <= minX + 48) this.dir = 1;
        else if (this.x >= maxX - 48) this.dir = -1;
        this.body.setVelocityX(this.dir * (50 + phase * 15));
        if (this.invulnerable <= 0) this.setFrame(Math.floor(this.scene.time.now / 220) % 2);
        if (this.timer <= 0) this.nextAttack(player);
        break;
      }

      case 'purge':
        this.body.setVelocityX(0);
        this.setFrame(3);
        if (!this.purged) {
          this.purged = true;
          sfx.play('vent');
          for (const dx of [-14, 0, 14]) this.hooks.fireBullet(this.x + dx, this.y - 30, dx * 4, -230, 'bullet');
        }
        if (Math.random() < 0.4) this.hooks.dust(this.x + Phaser.Math.Between(-20, 20), this.y - 34, 1);
        if (this.timer <= 0) {
          this.shockwave();
          this.toWalk(700);
        }
        break;

      case 'missiles':
        if (this.timer <= 0) {
          this.fireMissiles(player);
          this.shots--;
          if (this.shots > 0) this.timer = 420;
          else this.toWalk(800);
        }
        break;

      case 'crouch':
        this.setScale(1, 0.9);
        if (this.timer <= 0) {
          this.setScale(1);
          const dx = Phaser.Math.Clamp(player.x - this.x, -200, 200);
          this.body.setVelocity(dx / 0.9, -440);
          this.mode = 'leap';
          this.timer = 300;
          sfx.play('jump');
        }
        break;

      case 'leap':
        if (this.timer <= 0 && this.onGround) {
          this.body.setVelocityX(0);
          this.shockwave();
          this.toWalk(700);
        }
        break;

      case 'beamCharge':
        this.setFrame(Math.floor(this.timer / 80) % 2 ? 3 : 0);
        if (this.timer <= 0) {
          this.lasers();
          // Depois dos lasers, superaquece: solta vapor e fica parado.
          this.mode = 'overheat';
          this.timer = (phase === 3 ? 2600 : 1800) - phase * 100;
        }
        break;

      case 'overheat':
        this.body.setVelocityX(0);
        this.setFrame(3);
        if (Math.random() < 0.25) this.hooks.dust(this.x + Phaser.Math.Between(-24, 24), this.y - 30, 1);
        if (this.timer <= 0) this.toWalk();
        break;

    }
    this.x = Phaser.Math.Clamp(this.x, minX + 40, maxX - 40);
  }
}

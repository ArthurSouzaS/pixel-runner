import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';

export const ORELHA_MAX_HP = 12;

type OrelhaState = 'sleep' | 'intro' | 'walk' | 'bark' | 'bone' | 'crouch' | 'leap' | 'growl' | 'charge' | 'dizzy' | 'yelp' | 'dying';

/**
 * Orelha, o Guardião — primeiro chefe secreto: um cachorrão que guarda o portal.
 * Fase 1: latidos (ondas de som) e osso bumerangue. Fase 2: saltos com onda de choque
 * e investidas que terminam com ele tonto contra a parede. Fase 3: tudo mais rápido,
 * investidas em sequência e latidos em leque. Só leva dano com pisões; depois de cada
 * pisão sacode o corpo e pula para longe (não dá para ficar pulando na cabeça dele).
 */
export class OrelhaBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = ORELHA_MAX_HP;
  get displayName(): string {
    return tOr('boss.orelha', 'ORELHA, O GUARDIÃO');
  }
  hp = ORELHA_MAX_HP;

  private mode: OrelhaState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private dir: 1 | -1 = -1;
  private cycle = 0;
  private charges = 0;
  private readonly home: Phaser.Math.Vector2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, 'orelha', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6).setFlipX(true);
    this.body.setSize(46, 28).setOffset(9, 14);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(700);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 8) return 1;
    if (this.hp > 4) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && !['sleep', 'intro', 'dying', 'yelp', 'growl'].includes(this.mode);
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
    this.timer = 1400;
    this.setFrame(3);
    sfx.play('bark');
    this.hooks.shake(500, 0.008);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.setFrame(0).setAlpha(1).setAngle(0).setScale(1);
    this.body.reset(this.home.x, this.home.y);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  hit(): boolean {
    if (!this.isVulnerable) return false;
    this.hp -= 1;
    this.invulnerable = 1000;
    this.hooks.onHealthChange(this.hp, this.maxHp);
    this.hooks.shake(180, 0.01);
    sfx.play('bossHit');
    this.setFrame(2);
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    // Ganido: sacode o corpo e pula para longe de quem pisou.
    this.mode = 'yelp';
    this.timer = 300;
    this.body.setVelocityX(0);
    return true;
  }

  private die(): void {
    this.mode = 'dying';
    this.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.setAngle(0).setScale(1);
    this.scene.tweens.add({ targets: this, y: this.arena.groundY - 20, duration: 250 });
    // Em vez de explodir, o Orelha se rende: abana o rabo, solta corações e vai embora feliz.
    this.scene.time.addEvent({ delay: 160, repeat: 8, callback: () => this.setFrame(this.frame.name === '3' ? 0 : 3) });
    this.scene.time.delayedCall(1500, () => {
      sfx.play('bark');
      this.hooks.onDefeated(this.x, this.y);
      for (let i = 0; i < 8; i++) {
        const heart = this.scene.add.image(this.x + Phaser.Math.Between(-20, 20), this.y - 10, 'love').setDepth(20).setScale(2);
        this.scene.tweens.add({ targets: heart, y: heart.y - 50 - i * 6, alpha: 0, duration: 1200 + i * 80, delay: i * 90, onComplete: () => heart.destroy() });
      }
      this.setFlipX(true).play({ key: 'orelha-run', repeat: -1 });
      this.scene.tweens.add({ targets: this, x: this.arena.maxX + 80, alpha: 0, duration: 2200, delay: 600, onComplete: () => this.destroy() });
    });
  }

  private face(x: number): void {
    this.dir = x < this.x ? -1 : 1;
    this.setFlipX(this.dir < 0);
  }

  /** Próximo ataque do ciclo, conforme a fase. */
  private nextAttack(player: Player): void {
    this.cycle++;
    const phase = this.phase;
    const pick = phase === 1 ? ['bark', 'bone', 'bark', 'crouch'] : phase === 2 ? ['bark', 'charge', 'crouch', 'bone', 'charge'] : ['charge', 'crouch', 'bark', 'charge', 'bone'];
    const next = pick[this.cycle % pick.length] as OrelhaState;
    this.face(player.x);
    this.body.setVelocityX(0);
    if (next === 'bark') {
      this.mode = 'bark';
      this.timer = 500;
      this.setFrame(3);
    } else if (next === 'bone') {
      this.mode = 'bone';
      this.timer = 450;
    } else if (next === 'crouch') {
      this.mode = 'crouch';
      this.timer = 380;
    } else {
      this.mode = 'growl';
      this.timer = phase === 3 ? 450 : 650;
      this.charges = phase === 3 ? 2 : 1;
    }
  }

  private toWalk(): void {
    this.mode = 'walk';
    this.timer = 900 + Math.random() * 500 - this.phase * 100;
    this.setFrame(0);
  }

  private barkWaves(player: Player): void {
    sfx.play('bark');
    const phase = this.phase;
    const mouthX = this.x + this.dir * 28;
    const mouthY = this.y - 2;
    const speed = 150 + phase * 20;
    const angles = phase === 1 ? [0] : phase === 2 ? [-0.18, 0.12] : [-0.35, -0.1, 0.15];
    const aim = Math.atan2(player.y - mouthY, player.x - mouthX);
    const base = Phaser.Math.Clamp(this.dir > 0 ? aim : Math.PI - aim, -0.4, 0.4);
    for (const a of angles) {
      const ang = base + a;
      const wave = this.hooks.fireBullet(mouthX, mouthY, Math.cos(ang) * speed * this.dir, Math.sin(ang) * speed, 'bark-wave');
      wave.setScale(2);
      this.scene.tweens.add({ targets: wave, scale: 3, duration: 600, yoyo: true, repeat: -1 });
    }
  }

  private throwBone(player: Player): void {
    sfx.play('shoot');
    // Bumerangue: sai rápido, freia, e volta passando pelo Orelha.
    const vx = this.dir * (230 + this.phase * 25);
    const y = this.y - (Math.abs(player.y - this.y) > 30 ? 26 : 4);
    const bone = this.hooks.fireBullet(this.x + this.dir * 20, y, vx, 0, 'bone');
    bone.setScale(2).setAngularVelocity(720);
    (bone.body as Phaser.Physics.Arcade.Body).setAccelerationX(-vx * 0.85);
  }

  private shockwave(): void {
    const { groundY } = this.arena;
    this.hooks.shake(350, 0.016);
    this.hooks.dust(this.x, groundY, 20);
    sfx.play('bossLand');
    const speed = 150 + this.phase * 20;
    for (const d of [-1, 1]) this.hooks.fireBullet(this.x + d * 26, groundY - 5, d * speed, 0, 'bullet');
    if (this.phase === 3) for (const d of [-1, 1]) this.hooks.fireBullet(this.x + d * 26, groundY - 5, d * speed * 0.6, 0, 'bullet');
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying') return;
    this.timer -= delta;
    this.invulnerable -= delta;
    this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.5 : 1) : 1);
    if (this.invulnerable <= 0 && this.frame.name === '2') this.setFrame(0);
    const { minX, maxX } = this.arena;
    const phase = this.phase;

    switch (this.mode) {
      case 'intro':
        this.face(player.x);
        if (this.timer <= 0) this.toWalk();
        break;

      case 'walk': {
        this.face(player.x);
        const close = Math.abs(player.x - this.x) < 40;
        this.body.setVelocityX(close ? 0 : this.dir * (70 + phase * 20));
        this.setFrame(close ? 0 : Math.floor(this.scene.time.now / 140) % 2);
        if (this.timer <= 0) this.nextAttack(player);
        break;
      }

      case 'bark':
        this.setFrame(Math.floor(this.timer / 90) % 2 ? 3 : 0);
        if (this.timer <= 0) {
          this.barkWaves(player);
          this.setFrame(3);
          this.toWalkAfter(450);
        }
        break;

      case 'bone':
        if (this.timer <= 0) {
          this.throwBone(player);
          this.toWalkAfter(500);
        }
        break;

      case 'crouch':
        // Agacha (aviso) e salta na direção do jogador.
        this.setFrame(1);
        this.setScale(1, 0.92);
        if (this.timer <= 0) {
          this.setScale(1);
          const dx = Phaser.Math.Clamp(player.x - this.x, -220, 220);
          this.body.setVelocity(dx / 0.85, -430);
          this.mode = 'leap';
          this.timer = 300;
          sfx.play('jump');
        }
        break;

      case 'leap':
        if (this.timer <= 0 && this.onGround) {
          this.body.setVelocityX(0);
          this.shockwave();
          this.toWalkAfter(600);
        }
        break;

      case 'growl':
        // Arranha o chão antes de disparar.
        this.setFrame(Math.floor(this.timer / 80) % 2 ? 3 : 1);
        if (Math.random() < 0.3) this.hooks.dust(this.x - this.dir * 24, this.y + 18, 1);
        if (this.timer <= 0) {
          this.mode = 'charge';
          sfx.play('dash');
        }
        break;

      case 'charge': {
        const speed = phase === 3 ? 360 : 300;
        this.body.setVelocityX(this.dir * speed);
        this.setFrame(Math.floor(this.scene.time.now / 80) % 2);
        if (Math.random() < 0.4) this.hooks.dust(this.x - this.dir * 24, this.y + 18, 1);
        const hitWall = this.dir > 0 ? this.x >= maxX - 34 : this.x <= minX + 34;
        if (hitWall) {
          this.body.setVelocityX(0);
          this.hooks.shake(300, 0.014);
          sfx.play('bossLand');
          this.charges--;
          if (this.charges > 0) {
            this.face(this.dir > 0 ? minX : maxX);
            this.mode = 'growl';
            this.timer = 300;
          } else {
            // Bateu na parede: fica tonto (boa hora para pisar nele).
            this.mode = 'dizzy';
            this.timer = phase === 3 ? 1000 : 1400;
          }
        }
        break;
      }

      case 'dizzy':
        this.body.setVelocityX(0);
        this.setFrame(0);
        this.setAngle(Math.sin(this.scene.time.now / 60) * 6);
        if (this.timer <= 0) {
          this.setAngle(0);
          this.toWalk();
        }
        break;

      case 'yelp':
        this.setAngle(Math.sin(this.scene.time.now / 30) * 8);
        if (this.timer <= 0) {
          this.setAngle(0);
          // Pula para longe de quem pisou (e solta a onda ao cair).
          const away = player.x < this.x ? 1 : -1;
          const room = away > 0 ? maxX - this.x : this.x - minX;
          this.body.setVelocity(away * Math.min(220, Math.max(60, room - 40)), -380);
          this.face(player.x);
          this.mode = 'leap';
          this.timer = 300;
        }
        break;
    }
    this.x = Phaser.Math.Clamp(this.x, minX + 30, maxX - 30);
  }

  private toWalkAfter(ms: number): void {
    this.mode = 'walk';
    this.timer = ms;
    this.body.setVelocityX(0);
  }
}

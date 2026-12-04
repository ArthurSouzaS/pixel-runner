import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';
import { warnSign } from '../gfx/warnSign';

export const COLOSSUS_MAX_HP = 14;
/** Velocidade da chuva de cristais (+15 por fase) e tempo de aviso antes de cair. */
const SHARD_SPEED = 150;
const SHARD_WARN_MS = 800;

type ColossusState = 'sleep' | 'intro' | 'walk' | 'raise' | 'kneel' | 'aim' | 'curl' | 'roll' | 'dizzy' | 'roar' | 'dying';

/**
 * Colosso de Cristal — chefe do Mundo 5 (fase 25), um gigante de pedra e cristal.
 *  1. Anda devagar, atira cristais em leque e soca o chão: onda de choque e uma chuva de
 *     cristais cai do teto (cada um avisa piscando antes). Depois do soco fica ajoelhado.
 *  2. Também se enrola numa bola de cristal (aí é intocável) e rola pela arena,
 *     batendo nas paredes; ao desenrolar fica tonto.
 *  3. Tudo mais rápido e com mais cristais.
 * Fica plantado (não persegue o Pix). Só leva dano com pisões (e com os orbes de energia);
 * depois de cada pisão se enrola e foge rolando até a outra parede.
 */
export class ColossusBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = COLOSSUS_MAX_HP;
  get displayName(): string {
    return tOr('boss.colossus', 'COLOSSO DE CRISTAL');
  }
  hp = COLOSSUS_MAX_HP;

  private mode: ColossusState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private dir: 1 | -1 = -1;
  private cycle = 0;
  private bounces = 0;
  private phaseShown = 1;
  /** Rolando para fugir depois de um pisão (não fica tonto no fim). */
  private escape = false;
  private lastPlayerX = 0;
  private readonly home: Phaser.Math.Vector2;
  /** Brilho pulsando no núcleo de cristal do peito. */
  private readonly glow: Phaser.GameObjects.Image | null;
  private sparkleAt = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number; ceilY: number },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, 'colossus', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6);
    this.body.setSize(44, 40).setOffset(8, 6);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(700);
    this.glow = scene.textures.exists('colossus-glow')
      ? scene.add.image(x, y, 'colossus-glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(7)
      : null;
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.glow?.destroy());
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.updateGlow(time);
  }

  /** Núcleo brilhando (azul; laranja quando vai golpear) e faíscas saindo dos cristais. */
  private updateGlow(time: number): void {
    if (!this.glow) return;
    const frame = Number(this.frame.name);
    const ball = frame === 4;
    const hot = frame === 3;
    // Núcleo fica 4 px abaixo do centro do quadro (2 px na bola), girando junto com ela.
    const off = ball ? 2 : 4 * this.scaleY;
    const a = Phaser.Math.DegToRad(this.angle);
    this.glow.setPosition(this.x - Math.sin(a) * off, this.y + Math.cos(a) * off);
    const pulse = 0.5 + 0.5 * Math.sin(time / (hot ? 90 : 260));
    this.glow
      .setTint(hot ? 0xffcd75 : 0x73eff7)
      .setScale(hot ? 1.1 + pulse * 0.35 : 0.7 + pulse * 0.25)
      .setAlpha(this.mode === 'sleep' ? 0.25 : frame === 2 ? 0 : (0.45 + pulse * 0.35) * this.alpha)
      .setVisible(this.visible);
    if (this.mode === 'sleep' || this.mode === 'dying' || ball || time < this.sparkleAt) return;
    this.sparkleAt = time + 260 + Math.random() * 260;
    // Faísca subindo de um dos cristais dos ombros ou da coroa.
    const spots = [[-20, -18], [-25, -12], [20, -18], [25, -12], [0, -22]];
    const [sx, sy] = spots[Math.floor(Math.random() * spots.length)];
    const spark = this.scene.add.image(this.x + sx, this.y + sy, 'px').setTint(Math.random() < 0.5 ? 0xf4f4f4 : 0x73eff7).setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: spark, y: spark.y - 10, alpha: 0, scale: 0.5, duration: 600, onComplete: () => spark.destroy() });
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 9) return 1;
    if (this.hp > 4) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && !['sleep', 'intro', 'dying', 'curl', 'roll', 'roar'].includes(this.mode);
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
    this.hooks.shake(700, 0.012);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.escape = false;
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.phaseShown = 1;
    this.invulnerable = 0;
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
    this.setFrame(2);
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    if (this.phase !== this.phaseShown) {
      // Mudou de fase: ruge e a caverna treme.
      this.phaseShown = this.phase;
      this.mode = 'roar';
      this.timer = 1100;
      this.invulnerable = 1500;
      this.body.setVelocityX(0);
      sfx.play('bossLand');
      this.hooks.shake(700, 0.016);
      return true;
    }
    // Depois do pisão ele se enrola e foge rolando até a parede do outro lado (intocável).
    this.escape = true;
    this.dir = this.lastPlayerX < this.x ? 1 : -1;
    this.body.setVelocityX(0);
    this.mode = 'curl';
    this.timer = 350;
    this.setFrame(4);
    return true;
  }

  private die(): void {
    this.mode = 'dying';
    this.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.scene.time.addEvent({
      delay: 110,
      repeat: 14,
      callback: () => {
        this.hooks.dust(this.x + Phaser.Math.Between(-24, 24), this.y + Phaser.Math.Between(-20, 20), 10);
        this.hooks.shake(100, 0.01);
        this.setFrame(Math.random() < 0.5 ? 2 : 3);
      },
    });
    this.scene.time.delayedCall(1800, () => {
      sfx.play('explosion');
      this.hooks.shake(800, 0.02);
      this.hooks.dust(this.x, this.y, 60);
      // Estilhaça em cristais que voam para os lados (só enfeite).
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const shard = this.scene.add.image(this.x, this.y, 'shard').setDepth(20).setScale(2);
        this.scene.tweens.add({ targets: shard, x: this.x + Math.cos(a) * 80, y: this.y + Math.sin(a) * 60, angle: 360, alpha: 0, duration: 900, onComplete: () => shard.destroy() });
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
    const pick = this.phase === 1 ? ['aim', 'raise', 'aim', 'raise'] : this.phase === 2 ? ['raise', 'curl', 'aim', 'raise', 'curl'] : ['curl', 'raise', 'aim', 'curl', 'raise'];
    const next = pick[this.cycle % pick.length] as ColossusState;
    this.face(player.x);
    this.body.setVelocityX(0);
    this.mode = next;
    this.timer = next === 'raise' ? 650 - this.phase * 60 : next === 'curl' ? 500 : 450;
    this.setFrame(next === 'curl' ? 4 : 3);
  }

  private toWalk(ms = 1000): void {
    this.mode = 'walk';
    this.timer = ms + Math.random() * 500 - this.phase * 120;
    this.setFrame(0).setAngle(0);
  }

  private throwShards(player: Player): void {
    sfx.play('shoot');
    const n = this.phase === 1 ? 3 : 5;
    const hy = this.y - 14;
    const base = Math.atan2(player.y - hy, player.x - this.x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.24;
      this.hooks.fireBullet(this.x, hy, Math.cos(a) * 170, Math.sin(a) * 170, 'shard');
    }
  }

  /** Soco no chão: onda de choque + chuva de cristais do teto (com aviso). */
  private slam(player: Player): void {
    const { groundY, ceilY, minX, maxX } = this.arena;
    this.hooks.shake(450, 0.02);
    this.hooks.dust(this.x, groundY, 26);
    sfx.play('bossLand');
    for (const d of [-1, 1]) this.hooks.fireBullet(this.x + d * 30, groundY - 5, d * (150 + this.phase * 20), 0, 'bullet');
    const drops = 3 + this.phase;
    const xs = [player.x];
    for (let i = 1; i < drops; i++) xs.push(Phaser.Math.Between(minX + 16, maxX - 16));
    // Cristais um pouco mais lentos (antes 210 a 250 px/s) e com mais tempo de aviso.
    const speed = SHARD_SPEED + this.phase * 15;
    const fallMs = ((groundY - ceilY) / speed) * 1000;
    xs.forEach((x, i) => {
      const delay = SHARD_WARN_MS + i * 110;
      const warn = this.scene.add.image(x, ceilY + 6, 'shard').setDepth(20).setScale(2).setTint(0xffcd75);
      this.scene.tweens.add({ targets: warn, alpha: 0.2, duration: 100, yoyo: true, repeat: 3 });
      // Ícone ⚠ no chão, onde o cristal vai cair: pisca até ele chegar.
      const sign = warnSign(this.scene, x, groundY);
      this.scene.time.delayedCall(delay, () => {
        warn.destroy();
        if (this.mode === 'dying' || !this.active) {
          sign.destroy();
          return;
        }
        this.hooks.fireBullet(x, ceilY + 6, 0, speed, 'shard');
      });
      this.scene.time.delayedCall(delay + fallMs, () => sign.destroy());
    });
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying') return;
    this.timer -= delta;
    this.invulnerable -= delta;
    this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.5 : 1) : 1);
    if (this.invulnerable <= 0 && this.frame.name === '2') this.setFrame(0);
    const { minX, maxX } = this.arena;
    const phase = this.phase;
    this.lastPlayerX = player.x;

    switch (this.mode) {
      case 'intro':
      case 'roar':
        this.setFrame(Math.floor(this.timer / 120) % 2 ? 3 : 0);
        if (this.timer <= 0) this.toWalk();
        break;

      case 'walk': {
        // Gigante plantado: não corre atrás do Pix; só se vira e ataca de onde está
        // (cristais, soco com chuva do teto e a bola rolando cobrem a arena).
        if (!this.onGround) break;
        this.face(player.x);
        this.body.setVelocityX(0);
        if (this.invulnerable <= 0) this.setFrame(0);
        if (this.timer <= 0) this.nextAttack(player);
        break;
      }

      case 'aim':
        if (this.timer <= 0) {
          this.throwShards(player);
          if (phase === 3 && this.cycle % 2 === 0) {
            this.timer = 350;
            this.cycle++;
          } else this.toWalk(800);
        }
        break;

      case 'raise':
        this.setFrame(Math.floor(this.timer / 80) % 2 ? 3 : 0);
        if (this.timer <= 0) {
          this.slam(player);
          this.mode = 'kneel';
          this.timer = 1100 - phase * 120;
          this.setFrame(0);
        }
        break;

      case 'kneel':
        // Ajoelhado depois do soco: a melhor hora para pisar nele.
        this.body.setVelocityX(0);
        this.setScale(1, 0.94);
        if (this.timer <= 0) {
          this.setScale(1);
          this.toWalk();
        }
        break;

      case 'curl':
        this.setAngle(this.angle + this.dir * 8);
        if (this.timer <= 0) {
          this.mode = 'roll';
          this.bounces = this.escape ? 1 : phase === 3 ? 3 : 2;
          sfx.play('dash');
        }
        break;

      case 'roll': {
        const speed = phase === 3 ? 300 : 250;
        this.body.setVelocityX(this.dir * speed);
        this.setAngle(this.angle + this.dir * 14);
        if (Math.random() < 0.3) this.hooks.dust(this.x, this.arena.groundY - 2, 1);
        const wall = this.dir > 0 ? this.x >= maxX - 34 : this.x <= minX + 34;
        if (wall) {
          this.hooks.shake(250, 0.014);
          sfx.play('bossLand');
          this.bounces--;
          this.dir = this.dir > 0 ? -1 : 1;
          if (this.bounces <= 0) {
            this.body.setVelocityX(0);
            this.setAngle(0).setFrame(0);
            if (this.escape) {
              // Fuga depois do pisão: para na parede e volta a atacar (sem ficar tonto).
              this.escape = false;
              this.toWalk(700);
            } else {
              this.mode = 'dizzy';
              this.timer = phase === 3 ? 1100 : 1500;
            }
          }
        }
        break;
      }

      case 'dizzy':
        this.body.setVelocityX(0);
        this.setAngle(Math.sin(this.scene.time.now / 70) * 5);
        if (this.timer <= 0) this.toWalk();
        break;

    }
    this.x = Phaser.Math.Clamp(this.x, minX + 32, maxX - 32);
  }
}

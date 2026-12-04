import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';
import { warnSign } from '../gfx/warnSign';

export const BARON_MAX_HP = 15;

type BaronState = 'sleep' | 'intro' | 'float' | 'flames' | 'windup' | 'swoop' | 'dazed' | 'vanish' | 'hidden' | 'appear' | 'ring' | 'roar' | 'rise' | 'beaten' | 'dying';

/**
 * Barão Espectral — chefe do Mundo 9 (fase 45), dono da torre do relógio.
 * Flutua no alto da arena, fora do alcance do pulo:
 *  1. Lança chamas fantasmas em leque e mergulha em direção ao jogador (os olhos ficam
 *     vermelhos antes); ao bater no chão fica tonto — a hora de pisar nele.
 *  2. Também some e reaparece em cima do jogador (um círculo no chão avisa), soltando
 *     uma chuva de chamas.
 *  3. Tudo mais rápido, com um anel de chamas em volta dele.
 * Só leva dano com pisões (e com os orbes de energia); depois de cada pisão some e reaparece
 * em cima do Pix, soltando a chuva de chamas.
 */
export class BaronBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = BARON_MAX_HP;
  get displayName(): string {
    return tOr('boss.baron', 'BARÃO ESPECTRAL');
  }
  hp = BARON_MAX_HP;

  private mode: BaronState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private cycle = 0;
  private phaseShown = 1;
  private targetX = 0;
  private mark: Phaser.GameObjects.Ellipse | null = null;
  private signs: Phaser.GameObjects.Image[] = [];
  private readonly home: Phaser.Math.Vector2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, 'baron', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6);
    this.body.setSize(32, 40).setOffset(10, 14);
    this.body.setAllowGravity(false);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 10) return 1;
    if (this.hp > 5) return 2;
    return 3;
  }

  /** Altura em que ele flutua (fora do alcance do pulo normal). */
  private get floatY(): number {
    return this.arena.groundY - 92;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && ['float', 'flames', 'dazed', 'ring', 'windup'].includes(this.mode) && this.visible;
  }

  get isActive(): boolean {
    return this.mode !== 'sleep' && this.mode !== 'dying' && this.mode !== 'beaten';
  }

  wake(): void {
    if (this.mode !== 'sleep') return;
    this.mode = 'intro';
    this.timer = 1500;
    this.setFrame(3);
    sfx.play('thunder');
    this.hooks.shake(500, 0.008);
    this.hooks.onHealthChange(this.hp, this.maxHp);
    this.scene.tweens.add({ targets: this, y: this.floatY, duration: 1200, ease: 'Sine.easeOut' });
  }

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.phaseShown = 1;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.clearMark();
    this.clearSigns();
    this.body.enable = true;
    this.body.checkCollision.none = false;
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
    this.scene.tweens.killTweensOf(this);
    if (this.hp <= 0) {
      this.beaten();
      return true;
    }
    this.body.setVelocity(0, 0);
    if (this.phase !== this.phaseShown) {
      this.phaseShown = this.phase;
      this.mode = 'roar';
      this.timer = 1200;
      this.invulnerable = 1600;
      sfx.play('thunder');
      this.hooks.shake(700, 0.014);
      return true;
    }
    // Depois do pisão some como fumaça e reaparece em cima do Pix com a chuva de chamas
    // (o círculo no chão e os avisos mostram onde).
    this.mode = 'vanish';
    this.timer = 450;
    return true;
  }

  private clearMark(): void {
    this.mark?.destroy();
    this.mark = null;
  }

  /** Tira os ⚠ da chuva de chamas (depois de as chamas chegarem ao chão). */
  private clearSigns(delay = 0): void {
    const signs = this.signs;
    this.signs = [];
    if (delay > 0) this.scene.time.delayedCall(delay, () => signs.forEach((s) => s.destroy()));
    else signs.forEach((s) => s.destroy());
  }

  private beaten(): void {
    this.mode = 'beaten';
    this.clearMark();
    this.clearSigns();
    this.body.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.setAlpha(1).setFrame(2);
    this.scene.tweens.add({ targets: this, y: this.arena.groundY - 34, duration: 400, ease: 'Quad.easeOut' });
    this.scene.time.delayedCall(800, () => {
      const vanish = (): void => this.die();
      if (this.hooks.talk) {
        this.hooks.talk(
          [
            { speaker: 'baron', key: 'baron.end.1' },
            { speaker: 'pix', key: 'baron.end.2' },
            { speaker: 'baron', key: 'baron.end.3' },
            { speaker: 'baron', key: 'baron.end.4' },
          ],
          vanish,
        );
      } else vanish();
    });
  }

  private die(): void {
    this.mode = 'dying';
    this.scene.time.addEvent({
      delay: 110,
      repeat: 10,
      callback: () => {
        this.hooks.dust(this.x + Phaser.Math.Between(-24, 24), this.y + Phaser.Math.Between(-24, 24), 8);
        this.setFrame(Math.random() < 0.5 ? 2 : 3);
      },
    });
    // Desfaz-se em fumaça, subindo.
    this.scene.tweens.add({ targets: this, alpha: 0, y: this.y - 30, scale: 1.3, duration: 1400, ease: 'Sine.easeIn' });
    this.scene.time.delayedCall(1500, () => {
      sfx.play('explosion');
      this.hooks.shake(600, 0.014);
      this.hooks.dust(this.x, this.y, 50);
      this.hooks.onDefeated(this.x, this.y);
      this.destroy();
    });
  }

  private face(x: number): void {
    this.setFlipX(x > this.x);
  }

  private nextAttack(player: Player): void {
    this.cycle++;
    const pick =
      this.phase === 1 ? ['flames', 'windup', 'flames', 'windup'] : this.phase === 2 ? ['vanish', 'flames', 'windup', 'vanish', 'windup'] : ['ring', 'windup', 'vanish', 'windup', 'flames'];
    const next = pick[this.cycle % pick.length] as BaronState;
    this.face(player.x);
    this.body.setVelocity(0, 0);
    this.mode = next;
    this.timer = next === 'windup' ? 700 - this.phase * 80 : 450;
    this.setFrame(next === 'windup' ? 3 : 0);
  }

  private toFloat(ms = 1200): void {
    this.mode = 'float';
    this.timer = ms + Math.random() * 400 - this.phase * 120;
    this.setFrame(0).setAngle(0);
  }

  private flameFan(player: Player): void {
    sfx.play('shoot');
    const n = this.phase === 1 ? 3 : 5;
    const base = Math.atan2(player.y - this.y, player.x - this.x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.22;
      this.hooks.fireBullet(this.x, this.y + 6, Math.cos(a) * 150, Math.sin(a) * 150, 'ghostfire');
    }
  }

  private flameRing(): void {
    sfx.play('shoot');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + this.cycle * 0.3;
      this.hooks.fireBullet(this.x, this.y, Math.cos(a) * 120, Math.sin(a) * 120, 'ghostfire');
    }
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying' || this.mode === 'beaten') return;
    this.timer -= delta;
    this.invulnerable -= delta;
    if (this.visible && this.mode !== 'hidden') this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.45 : 0.95) : 0.95);
    if (this.invulnerable <= 0 && this.frame.name === '2') this.setFrame(0);
    const { minX, maxX, groundY } = this.arena;
    const phase = this.phase;

    switch (this.mode) {
      case 'intro':
      case 'roar':
        this.setFrame(Math.floor(this.timer / 120) % 2 ? 3 : 0);
        if (this.timer <= 0) this.toFloat();
        break;

      case 'float': {
        // Segue o jogador pelo alto, balançando.
        this.face(player.x);
        const tx = Phaser.Math.Clamp(player.x, minX + 40, maxX - 40);
        const t = this.scene.time.now;
        this.body.setVelocity(Phaser.Math.Clamp((tx - this.x) * 1.5, -90 - phase * 15, 90 + phase * 15), (this.floatY + Math.sin(t / 380) * 8 - this.y) * 3);
        this.setFrame(Math.floor(t / 300) % 2);
        if (this.timer <= 0) this.nextAttack(player);
        break;
      }

      case 'flames':
        this.body.setVelocity(0, (this.floatY - this.y) * 3);
        if (this.timer <= 0) {
          this.flameFan(player);
          this.toFloat(900);
        }
        break;

      case 'ring':
        this.body.setVelocity(0, 0);
        this.setAngle(Math.sin(this.scene.time.now / 50) * 6);
        if (this.timer <= 0) {
          this.flameRing();
          this.toFloat(1000);
        }
        break;

      case 'windup':
        // Olhos vermelhos e tremendo: vai mergulhar.
        this.body.setVelocity(0, 0);
        this.setAngle(Math.sin(this.scene.time.now / 35) * 5);
        if (this.timer <= 0) {
          this.setAngle(0);
          this.targetX = Phaser.Math.Clamp(player.x, minX + 30, maxX - 30);
          const dx = this.targetX - this.x;
          const dy = groundY - 30 - this.y;
          const speed = 260 + phase * 40;
          const d = Math.hypot(dx, dy) || 1;
          this.body.setVelocity((dx / d) * speed, (dy / d) * speed);
          this.mode = 'swoop';
          sfx.play('rush');
        }
        break;

      case 'swoop':
        if (this.y >= groundY - 30) {
          this.body.reset(this.x, groundY - 30);
          this.hooks.shake(250, 0.012);
          this.hooks.dust(this.x, groundY, 16);
          sfx.play('bossLand');
          // Bate no chão e fica tonto: hora de pisar nele.
          this.mode = 'dazed';
          this.timer = 1500 - phase * 150;
          this.setFrame(0);
        }
        break;

      case 'dazed':
        this.body.setVelocity(0, 0);
        this.setAngle(Math.sin(this.scene.time.now / 90) * 8);
        if (this.timer <= 0) {
          this.setAngle(0);
          this.mode = 'rise';
          this.timer = 0;
        }
        break;

      case 'rise':
        if (this.timer <= 0) {
          // Sobe de volta para o alto, para longe do jogador.
          this.body.setVelocity(0, 0);
          const away = player.x < this.x ? 1 : -1;
          const nx = Phaser.Math.Clamp(this.x + away * 90, minX + 40, maxX - 40);
          this.mode = 'float';
          this.timer = 1300;
          this.scene.tweens.add({ targets: this, x: nx, y: this.floatY, duration: 650, ease: 'Sine.easeOut' });
        }
        break;

      case 'vanish':
        this.body.setVelocity(0, 0);
        this.setAlpha(Math.max(0, this.timer / 450));
        if (this.timer <= 0) {
          this.setVisible(false);
          this.body.enable = false;
          this.targetX = Phaser.Math.Clamp(player.x, minX + 40, maxX - 40);
          // Círculo no chão avisa onde ele vai aparecer.
          this.mark = this.scene.add.ellipse(this.targetX, groundY - 2, 40, 8, 0x73eff7, 0.5).setDepth(4);
          this.scene.tweens.add({ targets: this.mark, scaleX: 1.4, alpha: 0.2, duration: 300, yoyo: true, repeat: -1 });
          // ⚠ onde cada chama da chuva vai cair (ficam até as chamas chegarem ao chão).
          const n = phase === 3 ? 5 : 3;
          for (let i = 0; i < n; i++) this.signs.push(warnSign(this.scene, Phaser.Math.Clamp(this.targetX + (i - (n - 1) / 2) * 22, minX + 30, maxX - 30), groundY));
          this.mode = 'hidden';
          this.timer = 900 - phase * 100;
          sfx.play('vent');
        }
        break;

      case 'hidden':
        if (this.timer <= 0) {
          this.clearMark();
          this.setVisible(true).setAlpha(0.95);
          this.body.enable = true;
          this.body.reset(this.targetX, this.floatY);
          this.mode = 'appear';
          this.timer = 300;
        }
        break;

      case 'appear':
        if (this.timer <= 0) {
          // Chuva de chamas logo abaixo dele.
          sfx.play('shoot');
          const n = phase === 3 ? 5 : 3;
          for (let i = 0; i < n; i++) this.hooks.fireBullet(this.x + (i - (n - 1) / 2) * 22, this.y + 16, 0, 170, 'ghostfire');
          this.clearSigns(((groundY - this.y) / 170) * 1000);
          this.toFloat(900);
        }
        break;
    }
    if (this.body.enable && this.mode !== 'rise') this.x = Phaser.Math.Clamp(this.x, minX + 30, maxX - 30);
  }
}

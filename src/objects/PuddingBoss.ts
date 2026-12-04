import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';
import { warnSign } from '../gfx/warnSign';

export const PUDDING_MAX_HP = 15;

type PuddingState = 'sleep' | 'intro' | 'idle' | 'crouch' | 'hop' | 'spit' | 'leap' | 'falling' | 'stuck' | 'roar' | 'away' | 'beaten' | 'dying';

/**
 * Rei Pudim — chefe do Mundo 10 (fase 50), dono do palácio doce. Guarda a chave do Portal
 * do Vazio que o Capitão Vulto lhe deu.
 *  1. Pula atrás do jogador; ao pousar solta duas balas de goma rolando pelo chão. Também
 *     cospe balas de goma em leque.
 *  2. Dá um salto enorme e some no alto: uma sombra no chão segue o jogador e ele cai em cima
 *     dela. Ao cair fica grudado no chão por um instante (hora de pisar nele).
 *  3. Tudo mais rápido, com três pulos seguidos.
 * Só leva dano com pisões (e com os orbes de energia); depois de cada pisão fica onde está,
 * treme e espirra balas de goma para todo lado.
 */
export class PuddingBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = PUDDING_MAX_HP;
  get displayName(): string {
    return tOr('boss.pudding', 'REI PUDIM');
  }
  hp = PUDDING_MAX_HP;

  private mode: PuddingState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private cycle = 0;
  private hops = 0;
  private phaseShown = 1;
  private shadow: Phaser.GameObjects.Ellipse | null = null;
  private sign: Phaser.GameObjects.Image | null = null;
  private targetX = 0;
  private readonly home: Phaser.Math.Vector2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, 'pudding', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6);
    // Desenho de 60x52 com origem no centro: o prato fica em y + 24.
    this.body.setSize(48, 36).setOffset(6, 14);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(800);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 10) return 1;
    if (this.hp > 5) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && ['idle', 'crouch', 'hop', 'spit', 'stuck'].includes(this.mode) && this.visible;
  }

  get isActive(): boolean {
    return this.mode !== 'sleep' && this.mode !== 'dying' && this.mode !== 'beaten';
  }

  private get onGround(): boolean {
    return this.body.blocked.down || this.body.touching.down;
  }

  wake(): void {
    if (this.mode !== 'sleep') return;
    this.mode = 'intro';
    this.timer = 1400;
    this.setFrame(3);
    sfx.play('bossLand');
    this.hooks.shake(500, 0.01);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.hp = this.maxHp;
    this.body.checkCollision.up = true;
    this.body.checkCollision.down = true;
    this.mode = 'sleep';
    this.cycle = 0;
    this.phaseShown = 1;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.clearShadow();
    this.body.enable = true;
    this.body.setAllowGravity(true);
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
    this.setFrame(2);
    this.wobble();
    if (this.hp <= 0) {
      this.beaten();
      return true;
    }
    this.body.setVelocityX(0);
    if (this.phase !== this.phaseShown) {
      this.phaseShown = this.phase;
      this.mode = 'roar';
      this.timer = 1100;
      this.invulnerable = 1500;
      sfx.play('bossLand');
      this.hooks.shake(700, 0.016);
      return true;
    }
    // Depois do pisão ele não foge: treme inteiro e espirra balas de goma para todo lado.
    this.mode = 'away';
    this.timer = 350;
    return true;
  }

  /** Balança como pudim. */
  private wobble(): void {
    this.scene.tweens.killTweensOf(this);
    this.setScale(1);
    this.scene.tweens.add({ targets: this, scaleX: { from: 1.15, to: 1 }, scaleY: { from: 0.85, to: 1 }, duration: 380, ease: 'Elastic.easeOut' });
  }

  private clearShadow(): void {
    this.shadow?.destroy();
    this.shadow = null;
    this.sign?.destroy();
    this.sign = null;
  }

  private beaten(): void {
    this.mode = 'beaten';
    this.clearShadow();
    this.body.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.setAlpha(1).setFrame(2).setVisible(true);
    this.body.enable = true;
    this.scene.tweens.add({ targets: this, y: this.arena.groundY - 24, duration: 250 });
    this.scene.time.delayedCall(800, () => {
      const melt = (): void => this.die();
      if (this.hooks.talk) {
        this.hooks.talk(
          [
            { speaker: 'pudding', key: 'pudding.end.1' },
            { speaker: 'pix', key: 'pudding.end.2' },
            { speaker: 'pudding', key: 'pudding.end.3' },
            { speaker: 'pudding', key: 'pudding.end.4' },
          ],
          melt,
        );
      } else melt();
    });
  }

  private die(): void {
    this.mode = 'dying';
    this.scene.time.addEvent({
      delay: 110,
      repeat: 10,
      callback: () => {
        this.hooks.dust(this.x + Phaser.Math.Between(-26, 26), this.y + Phaser.Math.Between(-18, 18), 8);
        this.setFrame(Math.random() < 0.5 ? 1 : 2);
      },
    });
    // Derrete e encolhe no prato.
    this.scene.tweens.add({ targets: this, scaleY: 0.2, y: this.y + 20, alpha: 0, duration: 1400, ease: 'Sine.easeIn' });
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
    const pick = this.phase === 1 ? ['hop', 'spit', 'hop', 'hop', 'spit'] : this.phase === 2 ? ['leap', 'hop', 'spit', 'leap', 'hop'] : ['leap', 'hop', 'spit', 'leap', 'spit'];
    const next = pick[this.cycle % pick.length];
    this.face(player.x);
    this.body.setVelocityX(0);
    if (next === 'hop') {
      this.mode = 'crouch';
      this.hops = this.phase === 3 ? 3 : 1;
      this.timer = 350;
      this.setFrame(1);
    } else if (next === 'spit') {
      this.mode = 'spit';
      this.timer = 500;
      this.setFrame(3);
    } else {
      this.mode = 'leap';
      this.timer = 500;
      this.setFrame(1);
    }
  }

  private toIdle(ms = 900): void {
    this.mode = 'idle';
    this.timer = ms + Math.random() * 400 - this.phase * 120;
    this.setFrame(0);
  }

  private land(): void {
    sfx.play('bossLand');
    this.hooks.shake(220, 0.012);
    this.hooks.dust(this.x, this.arena.groundY, 14);
    this.setFrame(1);
    this.wobble();
    // Duas balas de goma rolando pelo chão, uma para cada lado.
    for (const d of [-1, 1]) this.hooks.fireBullet(this.x + d * 30, this.arena.groundY - 6, d * (130 + this.phase * 20), 0, 'gumdrop');
  }

  private spit(player: Player): void {
    sfx.play('shoot');
    const n = this.phase === 1 ? 3 : 5;
    const hy = this.y - 4;
    const base = Math.atan2(player.y - hy, player.x - this.x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.24;
      this.hooks.fireBullet(this.x, hy, Math.cos(a) * 160, Math.sin(a) * 160, 'gumdrop');
    }
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying' || this.mode === 'beaten') return;
    this.timer -= delta;
    this.invulnerable -= delta;
    if (this.visible) this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.5 : 1) : 1);
    if (this.invulnerable <= 0 && this.frame.name === '2') this.setFrame(0);
    const { minX, maxX, groundY } = this.arena;
    const phase = this.phase;

    switch (this.mode) {
      case 'intro':
      case 'roar':
        this.setFrame(Math.floor(this.timer / 120) % 2 ? 3 : 1);
        if (this.timer <= 0) this.toIdle();
        break;

      case 'idle':
        if (this.onGround) this.body.setVelocityX(0);
        this.face(player.x);
        if (this.timer <= 0 && this.onGround) this.nextAttack(player);
        break;

      case 'crouch':
        if (this.timer <= 0) {
          // Pula na direção do jogador.
          const dx = Phaser.Math.Clamp(player.x - this.x, -160, 160);
          this.body.setVelocity(dx * 1.3, -380 - phase * 20);
          this.setFrame(0);
          this.mode = 'hop';
          this.timer = 250;
        }
        break;

      case 'hop':
        if (this.timer <= 0 && this.onGround) {
          this.body.setVelocityX(0);
          this.land();
          this.hops--;
          if (this.hops > 0) {
            this.mode = 'crouch';
            this.timer = 260;
            this.face(player.x);
          } else this.toIdle(800);
        }
        break;

      case 'spit':
        if (this.timer <= 0) {
          this.spit(player);
          this.toIdle(800);
        }
        break;

      case 'leap':
        if (this.timer <= 0) {
          // Salto enorme: some no alto da tela.
          sfx.play('spring');
          // Atravessa as plataformas da arena ao subir (batendo por baixo delas ele ficava
          // parado no ar para sempre).
          this.body.checkCollision.up = false;
          this.body.setVelocity(0, -700);
          this.mode = 'falling';
          this.timer = 600;
        }
        break;

      case 'falling':
        // Some ao passar do topo da tela (ou, se algo o segurou, quando parar de subir).
        if (this.body.enable && (this.y < -40 || (this.timer <= 0 && this.body.velocity.y > -60))) {
          // Escondido lá em cima: a sombra no chão segue o jogador e marca onde ele vai cair.
          this.body.enable = false;
          this.setVisible(false);
          this.targetX = Phaser.Math.Clamp(player.x, minX + 40, maxX - 40);
          this.shadow = this.scene.add.ellipse(this.targetX, groundY - 2, 50, 10, 0x1a1c2c, 0.45).setDepth(4);
          this.sign = warnSign(this.scene, this.targetX, groundY);
          this.timer = 1100 - phase * 120;
        }
        if (!this.body.enable) {
          this.targetX = Phaser.Math.Linear(this.targetX, Phaser.Math.Clamp(player.x, minX + 40, maxX - 40), 0.06);
          this.shadow?.setX(this.targetX).setScale(1 + Math.sin(this.scene.time.now / 80) * 0.08);
          this.sign?.setX(this.targetX);
          if (this.timer <= 0) {
            this.clearShadow();
            this.setVisible(true);
            this.body.enable = true;
            this.body.reset(this.targetX, -30);
            this.body.checkCollision.up = true;
            // Desce atravessando o teto da arena (senão pousava em cima dele, fora da tela).
            this.body.checkCollision.down = false;
            this.body.setVelocity(0, 500);
            this.mode = 'stuck';
            this.hops = 0;
          }
        }
        break;

      case 'stuck':
        // Caiu: ao bater no chão fica grudado por um instante (hops = -1 marca que já pousou).
        if (this.hops !== -1) {
          if (!this.body.checkCollision.down && this.y > 48) this.body.checkCollision.down = true;
          if (this.body.checkCollision.down && this.onGround) {
            this.land();
            this.hops = -1;
            this.timer = 1300 - phase * 120;
          }
          break;
        }
        this.body.setVelocityX(0);
        this.setAngle(Math.sin(this.scene.time.now / 70) * 4);
        if (this.timer <= 0) {
          this.setAngle(0);
          this.toIdle(700);
        }
        break;

      case 'away':
        // (Nome antigo do estado.) Espirro de goma: meio anel para cima + duas rolando no chão.
        this.body.setVelocityX(0);
        if (this.timer <= 0) {
          sfx.play('shoot');
          this.wobble();
          const n = this.phase === 3 ? 7 : 5;
          for (let i = 0; i < n; i++) {
            const a = Math.PI + (i + 1) * (Math.PI / (n + 1));
            this.hooks.fireBullet(this.x, this.y - 6, Math.cos(a) * 150, Math.sin(a) * 150, 'gumdrop');
          }
          for (const d of [-1, 1]) this.hooks.fireBullet(this.x + d * 30, groundY - 6, d * (130 + this.phase * 20), 0, 'gumdrop');
          this.toIdle(1000);
        }
        break;
    }
    if (this.body.enable) this.x = Phaser.Math.Clamp(this.x, minX + 34, maxX - 34);
  }
}

import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';

export const REFLEXO_MAX_HP = 9;

/** Atraso (ms) com que o Reflexo refaz o caminho do Pix em cada fase. */
export const REFLEXO_DELAY = [1300, 1050, 820] as const;

/** Velocidade máxima (px/s) para alcançar o ponto do caminho (evita "teletransportes"). */
const CHASE_SPEED = 300;

type ReflexoMode = 'sleep' | 'intro' | 'follow' | 'mirror' | 'shatter' | 'recoil' | 'beaten' | 'dying';

interface Sample {
  t: number;
  x: number;
  y: number;
  frame: string | number;
  flip: boolean;
}

/**
 * Reflexo — terceiro chefe secreto: uma cópia sombria do Pix que saiu do espelho.
 * Refaz o caminho do Pix com um pequeno atraso (encostar machuca), então ficar parado é
 * perigoso. Para feri-lo, dê a volta e pise na cabeça dele enquanto ele passa por onde você
 * esteve. Na fase 2 ele também **espelha** o Pix (lado oposto da arena) e, parado, solta
 * cacos de espelho; na fase 3 o atraso diminui e os cacos vêm em leque maior.
 */
export class ReflexoBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = REFLEXO_MAX_HP;
  get displayName(): string {
    return tOr('boss.reflexo', 'REFLEXO');
  }
  hp = REFLEXO_MAX_HP;

  private mode: ReflexoMode = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private cycle = 0;
  private clock = 0;
  private trail: Sample[] = [];
  private readonly home: Phaser.Math.Vector2;
  private ghostTimer = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: BossHooks,
  ) {
    super(scene, x, y, texture, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6).setFlipX(true).setAlpha(0.9);
    // Corpo um pouco menor que o do Pix: só encosta de verdade.
    this.body.setSize(10, 14).setOffset(3, 2);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 6) return 1;
    if (this.hp > 3) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && (this.mode === 'follow' || this.mode === 'mirror' || this.mode === 'shatter');
  }

  /** Recuando depois de um golpe ele fica transparente e não machuca. */
  get isActive(): boolean {
    return this.mode === 'follow' || this.mode === 'mirror' || this.mode === 'shatter';
  }

  wake(): void {
    if (this.mode !== 'sleep') return;
    this.mode = 'intro';
    this.timer = 1300;
    sfx.play('dash');
    this.hooks.shake(400, 0.006);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.invulnerable = 0;
    this.trail = [];
    this.scene.tweens.killTweensOf(this);
    this.setAlpha(0.9).setVisible(true).setScale(1).setAngle(0);
    this.body.enable = true;
    this.body.reset(this.home.x, this.home.y);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  hit(): boolean {
    if (!this.isVulnerable) return false;
    this.hp -= 1;
    this.invulnerable = 1400;
    this.hooks.onHealthChange(this.hp, this.maxHp);
    this.hooks.shake(180, 0.01);
    this.hooks.dust(this.x, this.y, 14);
    sfx.play('bossHit');
    if (this.hp <= 0) {
      this.beaten();
      return true;
    }
    // Recua pelo caminho (fica sem machucar) e volta a perseguir: o Pix ganha um respiro.
    this.mode = 'recoil';
    this.timer = 1100;
    return true;
  }

  private beaten(): void {
    this.mode = 'beaten';
    this.body.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.setAlpha(1).setFrame(0);
    this.scene.tweens.add({ targets: this, y: this.arena.groundY - 8, duration: 300 });
    this.scene.time.delayedCall(800, () => {
      const vanish = (): void => this.vanish();
      if (this.hooks.talk) {
        this.hooks.talk(
          [
            { speaker: 'reflexo', key: 'reflexo.end.1' },
            { speaker: 'pix', key: 'reflexo.end.2' },
            { speaker: 'reflexo', key: 'reflexo.end.3' },
            { speaker: 'pix', key: 'reflexo.end.4' },
          ],
          vanish,
        );
      } else vanish();
    });
  }

  /** Some como um espelho que se parte. */
  private vanish(): void {
    this.mode = 'dying';
    sfx.play('break');
    this.hooks.shake(300, 0.012);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      // Cacos só de enfeite (não machucam).
      const shard = this.scene.add.image(this.x, this.y, 'mirror-shard').setDepth(7).setRotation(a);
      this.scene.tweens.add({ targets: shard, x: this.x + Math.cos(a) * 30, y: this.y + Math.sin(a) * 30 - 10, alpha: 0, duration: 600, onComplete: () => shard.destroy() });
    }
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleX: 1.6,
      scaleY: 0.2,
      duration: 500,
      onComplete: () => {
        this.hooks.onDefeated(this.x, this.y);
        this.destroy();
      },
    });
  }

  /** Ponto do caminho do Pix de `delay` ms atrás (ou o mais antigo que existir). */
  private sampleAt(delay: number): Sample | null {
    const target = this.clock - delay;
    let best: Sample | null = null;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      best = this.trail[i];
      if (this.trail[i].t <= target) break;
    }
    return best;
  }

  private moveToward(x: number, y: number, dt: number, speed = CHASE_SPEED): void {
    const dx = x - this.x;
    const dy = y - this.y;
    const dist = Math.hypot(dx, dy);
    const step = (speed * dt) / 1000;
    if (dist <= step) this.setPosition(x, y);
    else this.setPosition(this.x + (dx / dist) * step, this.y + (dy / dist) * step);
    this.body.reset(this.x, this.y);
  }

  private shatter(player: Player): void {
    sfx.play('knife');
    const n = this.phase === 3 ? 5 : 3;
    const base = Math.atan2(player.y - this.y, player.x - this.x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.28;
      const shard = this.hooks.fireBullet(this.x, this.y, Math.cos(a) * 165, Math.sin(a) * 165, 'mirror-shard');
      shard.setRotation(a);
    }
  }

  /** Próximo ataque depois de um tempo perseguindo. */
  private nextMode(): void {
    this.cycle++;
    if (this.phase === 1) {
      this.mode = 'follow';
      this.timer = 5000;
      return;
    }
    const pick = this.cycle % 3;
    if (pick === 0) {
      this.mode = 'shatter';
      this.timer = 900;
      this.setTint(0xffffff);
    } else if (pick === 1) {
      this.mode = 'mirror';
      this.timer = 3600;
      sfx.play('dash');
    } else {
      this.mode = 'follow';
      this.timer = 4200;
    }
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'beaten' || this.mode === 'dying') return;
    const dt = Math.min(delta, 50);
    this.clock += dt;
    this.timer -= dt;
    this.invulnerable -= dt;
    // Grava o caminho do Pix (posição, quadro e lado) — é o que o Reflexo refaz.
    if (!player.dead) this.trail.push({ t: this.clock, x: player.x, y: player.y, frame: player.frame.name, flip: player.flipX });
    while (this.trail.length > 2 && this.trail[1].t < this.clock - 3000) this.trail.shift();

    const blink = this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.35 : 0.9) : 0.9;
    this.setAlpha(this.mode === 'recoil' ? 0.35 : blink);
    const { minX, maxX, groundY } = this.arena;
    const delay = REFLEXO_DELAY[this.phase - 1];

    // Rastro fantasma a cada tanto, para ler o movimento.
    this.ghostTimer -= dt;
    if (this.ghostTimer <= 0 && this.isActive) {
      this.ghostTimer = 110;
      const ghost = this.scene.add.image(this.x, this.y, this.texture.key, this.frame.name).setFlipX(this.flipX).setTint(0x5d275d).setAlpha(0.35).setDepth(5);
      this.scene.tweens.add({ targets: ghost, alpha: 0, duration: 300, onComplete: () => ghost.destroy() });
    }

    switch (this.mode) {
      case 'intro': {
        // Sai do espelho tremendo.
        this.setFrame(0).setFlipX(player.x < this.x);
        this.x = this.home.x + Math.sin(this.timer / 30) * 1.5;
        this.body.reset(this.x, this.y);
        if (this.timer <= 0) {
          this.mode = 'follow';
          this.timer = 4000;
        }
        break;
      }
      case 'follow':
      case 'recoil': {
        const s = this.sampleAt(this.mode === 'recoil' ? delay + 900 : delay);
        if (s) {
          this.moveToward(s.x, s.y, dt, this.mode === 'recoil' ? 200 : CHASE_SPEED);
          this.setFrame(s.frame).setFlipX(s.flip);
        }
        if (this.timer <= 0) {
          if (this.mode === 'recoil') {
            this.mode = 'follow';
            this.timer = 2500;
          } else this.nextMode();
        }
        break;
      }
      case 'mirror': {
        // Espelho: do lado oposto da arena, na mesma altura e virado ao contrário.
        const s = this.sampleAt(120);
        if (s) {
          const mx = Phaser.Math.Clamp(minX + maxX - s.x, minX + 10, maxX - 10);
          this.moveToward(mx, s.y, dt, 240);
          this.setFrame(s.frame).setFlipX(!s.flip);
        }
        if (this.timer <= 0) this.nextMode();
        break;
      }
      case 'shatter': {
        // Para, brilha e solta cacos de espelho na direção do Pix.
        this.setFrame(0).setFlipX(player.x < this.x);
        if (this.timer <= 450 && this.isTinted) {
          this.clearTint();
          this.shatter(player);
          if (this.phase === 3) this.scene.time.delayedCall(260, () => this.mode === 'shatter' && this.shatter(player));
        }
        if (this.timer <= 0) {
          this.mode = 'follow';
          this.timer = 3800;
        }
        break;
      }
    }
    // Nunca abaixo do chão nem fora da arena.
    if (this.y > groundY - 8) this.y = groundY - 8;
    this.x = Phaser.Math.Clamp(this.x, minX + 8, maxX - 8);
  }
}

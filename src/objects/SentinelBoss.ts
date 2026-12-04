import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';
import { warnSign } from '../gfx/warnSign';

export const SENTINEL_MAX_HP = 6;
/** Pisões que cada mão aguenta, por fase. */
export const SENTINEL_HAND_HP = [1, 2, 2] as const;

type HeadMode = 'sleep' | 'intro' | 'float' | 'glare' | 'fall' | 'dazed' | 'rise' | 'roar' | 'beaten' | 'dying';
/** Distância (px) que a cabeça mantém do jogador enquanto uma mão está presa no chão. */
const SAFE_GAP = 112;
type HandMode = 'hover' | 'track' | 'slam' | 'stuck' | 'lift' | 'sweepWind' | 'sweep' | 'broken';

interface Hand {
  side: -1 | 1;
  sprite: Phaser.Physics.Arcade.Image;
  mode: HandMode;
  timer: number;
  hp: number;
  shadow: Phaser.GameObjects.Ellipse | null;
  sign: Phaser.GameObjects.Image | null;
  vx: number;
}

export interface SentinelHooks extends BossHooks {
  /** Machuca o jogador (respeitando a invencibilidade). */
  hurt: (player: Player) => void;
}

/**
 * Sentinela da Névoa — chefe do Mundo 11 (fase 55): uma cabeça de pedra que flutua sobre a
 * arena com duas mãos enormes. Luta pensada para o pisão, sem o ciclo "joga coisas, pula
 * para longe, chega perto":
 *  - As mãos se revezam: param sobre o jogador (sombra e aviso no chão) e esmagam. Presas
 *    no chão por um instante, viram plataforma — um pisão em cima racha a mão.
 *  - Com as duas mãos quebradas, a cabeça despenca tonta no chão: pisões (ou o tremor do
 *    pisão por perto) a ferem. Depois ela sobe, as mãos se refazem e a fase muda.
 *  - Fase 2: as mãos também varrem o chão (pule por cima). Fase 3: tudo mais rápido, e às
 *    vezes as duas mãos esmagam juntas. Os olhos atiram orbes de névoa entre os golpes.
 */
export class SentinelBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = SENTINEL_MAX_HP;
  get displayName(): string {
    return tOr('boss.sentinel', 'SENTINELA DA NÉVOA');
  }
  hp = SENTINEL_MAX_HP;

  private mode: HeadMode = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private hitsThisDaze = 0;
  private turn = 0;
  private phaseShown = 1;
  private readonly hands: Hand[];
  private readonly home: Phaser.Math.Vector2;
  private readonly floatY: number;
  /** Jogador da última atualização (para a cabeça cair longe dele). */
  private lastPlayer: Player | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: { minX: number; maxX: number; groundY: number },
    private readonly hooks: SentinelHooks,
  ) {
    super(scene, x, y, 'sentinel', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.floatY = arena.groundY - 132;
    this.home = new Phaser.Math.Vector2(x, this.floatY);
    this.setDepth(6);
    // Desenho 68x56: o corpo cobre o rosto (o queixo marca o chão quando cai).
    this.body.setSize(52, 46).setOffset(8, 6);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.setPosition(this.home.x, this.home.y);
    this.hands = ([-1, 1] as const).map((side) => {
      const sprite = scene.physics.add.image(x + side * 64, this.floatY + 30, 'sentinel-hand', 0).setDepth(7);
      sprite.setFlipX(side > 0);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false).setImmovable(true).setSize(32, 20).setOffset(2, 4);
      body.enable = false;
      return { side, sprite, mode: 'hover' as HandMode, timer: 0, hp: SENTINEL_HAND_HP[0], shadow: null, sign: null, vx: 0 };
    });
  }

  /** Mãos sólidas (a cena cria a colisão com os jogadores): só valem presas no chão. */
  get solids(): Phaser.Physics.Arcade.Image[] {
    return this.hands.map((h) => h.sprite);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 4) return 1;
    if (this.hp > 2) return 2;
    return 3;
  }

  get isVulnerable(): boolean {
    return this.mode === 'dazed' && this.invulnerable <= 0;
  }

  get isActive(): boolean {
    return this.mode !== 'sleep' && this.mode !== 'dying' && this.mode !== 'beaten';
  }

  wake(): void {
    if (this.mode !== 'sleep') return;
    this.mode = 'intro';
    this.timer = 1500;
    this.setFrame(1);
    sfx.play('bossLand');
    this.hooks.shake(600, 0.01);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.turn = 0;
    this.phaseShown = 1;
    this.invulnerable = 0;
    this.scene.tweens.killTweensOf(this);
    this.setVisible(true).setFrame(0).setAlpha(1).setAngle(0);
    this.body.enable = true;
    this.body.reset(this.home.x, this.home.y);
    for (const h of this.hands) this.restoreHand(h);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  /** Pisão ou orbe de energia na cabeça tonta. */
  hit(): boolean {
    if (!this.isVulnerable) return false;
    this.hp -= 1;
    this.hitsThisDaze++;
    this.invulnerable = 700;
    this.hooks.onHealthChange(this.hp, this.maxHp);
    this.hooks.shake(220, 0.014);
    sfx.play('bossHit');
    this.setFrame(2);
    if (this.hp <= 0) {
      this.beaten();
      return true;
    }
    // Dois golpes por queda (ou acaba o tempo): sobe e muda de fase.
    if (this.hitsThisDaze >= 2) this.timer = Math.min(this.timer, 350);
    return true;
  }

  /** Orbe de energia enquanto a cabeça flutua: racha uma das mãos. */
  assistHit(): boolean {
    if (this.mode === 'dazed' || !this.isActive) return false;
    const hand = this.hands.find((h) => h.mode !== 'broken');
    if (!hand) return false;
    this.crack(hand, true);
    return true;
  }

  /** Um pisão chegou ao chão em (`player`): racha a mão presa embaixo dele, ou fere a cabeça tonta. */
  onPound(player: Player): boolean {
    const pb = player.body;
    for (const h of this.hands) {
      if (h.mode !== 'stuck' && h.mode !== 'lift') continue;
      const hb = h.sprite.body as Phaser.Physics.Arcade.Body;
      const onTop = pb.bottom >= hb.top - 6 && pb.bottom <= hb.top + 8 && pb.right > hb.left && pb.left < hb.right;
      if (onTop) {
        this.crack(h, false);
        return true;
      }
    }
    if (this.isVulnerable && Math.abs(player.x - this.x) < 56 && Math.abs(pb.bottom - this.arena.groundY) < 10) {
      this.hit();
      return true;
    }
    return false;
  }

  private crack(h: Hand, byOrb: boolean): void {
    h.hp -= 1;
    sfx.play(h.hp <= 0 ? 'break' : 'clank');
    this.hooks.shake(160, 0.01);
    this.hooks.dust(h.sprite.x, h.sprite.y, byOrb ? 20 : 12);
    h.sprite.setFrame(2);
    if (h.hp > 0) return;
    // Mão quebrada: cai no chão, sem a runa acesa.
    this.clearWarn(h);
    h.mode = 'broken';
    // Os pedaços ficam atrás da cabeça quando ela despenca em cima deles.
    h.sprite.setFrame(3).setDepth(5);
    this.scene.tweens.killTweensOf(h.sprite);
    const body = h.sprite.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    this.scene.tweens.add({ targets: h.sprite, y: this.arena.groundY - 12, duration: 260, ease: 'Quad.easeIn' });
    if (this.hands.every((o) => o.mode === 'broken')) this.collapse();
  }

  /**
   * Posição longe do jogador (SAFE_GAP px para o lado onde a cabeça já está), dentro da arena.
   * Se a parede não deixa, vai para o outro lado.
   */
  private safeX(player: Player): number {
    const { minX, maxX } = this.arena;
    const lo = minX + 40;
    const hi = maxX - 40;
    const side = this.x >= player.x ? 1 : -1;
    const first = Phaser.Math.Clamp(player.x + side * SAFE_GAP, lo, hi);
    if (Math.abs(first - player.x) >= SAFE_GAP * 0.8) return first;
    const other = Phaser.Math.Clamp(player.x - side * SAFE_GAP, lo, hi);
    return Math.abs(other - player.x) > Math.abs(first - player.x) ? other : first;
  }

  /** Sem as duas mãos, a cabeça despenca e fica tonta no chão (longe do jogador). */
  private collapse(): void {
    this.mode = 'fall';
    this.setFrame(2);
    this.body.setVelocity(0, 0);
    this.scene.tweens.killTweensOf(this);
    const player = this.lastPlayer;
    this.scene.tweens.add({
      targets: this,
      x: player ? this.safeX(player) : this.x,
      y: this.arena.groundY - 24,
      duration: 420,
      ease: 'Quad.easeIn',
      onComplete: () => {
        sfx.play('bossLand');
        this.hooks.shake(400, 0.016);
        this.hooks.dust(this.x, this.arena.groundY, 24);
        this.mode = 'dazed';
        this.hitsThisDaze = 0;
        this.timer = 3600 - this.phase * 300;
        this.setFrame(3);
      },
    });
  }

  private restoreHand(h: Hand): void {
    this.clearWarn(h);
    this.scene.tweens.killTweensOf(h.sprite);
    h.mode = 'hover';
    h.sprite.setDepth(7);
    h.hp = SENTINEL_HAND_HP[this.phase - 1];
    h.timer = 0;
    h.sprite.setFrame(0).setAngle(0);
    (h.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    h.sprite.setPosition(this.x + h.side * 64, this.y + 30);
  }

  private clearWarn(h: Hand): void {
    h.shadow?.destroy();
    h.shadow = null;
    h.sign?.destroy();
    h.sign = null;
  }

  private beaten(): void {
    this.mode = 'beaten';
    this.setFrame(3);
    for (const h of this.hands) this.clearWarn(h);
    this.scene.time.delayedCall(800, () => {
      const crumble = (): void => this.die();
      if (this.hooks.talk) {
        this.hooks.talk(
          [
            { speaker: 'sentinel', key: 'sentinel.end.1' },
            { speaker: 'pix', key: 'sentinel.end.2' },
            { speaker: 'sentinel', key: 'sentinel.end.3' },
            { speaker: 'sentinel', key: 'sentinel.end.4' },
          ],
          crumble,
        );
      } else crumble();
    });
  }

  private die(): void {
    this.mode = 'dying';
    this.body.enable = false;
    this.scene.time.addEvent({
      delay: 110,
      repeat: 12,
      callback: () => this.hooks.dust(this.x + Phaser.Math.Between(-30, 30), this.y + Phaser.Math.Between(-24, 20), 8),
    });
    // A pedra vira névoa e se desfaz.
    this.scene.tweens.add({ targets: [this, ...this.hands.map((h) => h.sprite)], alpha: 0, y: '-=20', duration: 1500, ease: 'Sine.easeIn' });
    this.scene.time.delayedCall(1600, () => {
      sfx.play('explosion');
      this.hooks.shake(600, 0.014);
      this.hooks.dust(this.x, this.y, 50);
      this.hooks.onDefeated(this.x, this.y);
      this.hands.forEach((h) => h.sprite.destroy());
      this.destroy();
    });
  }

  private overlaps(player: Player, sprite: Phaser.GameObjects.Image, shrink = 4): boolean {
    const pb = player.body;
    const w = sprite.displayWidth - shrink * 2;
    const h = sprite.displayHeight - shrink * 2;
    return pb.right > sprite.x - w / 2 && pb.left < sprite.x + w / 2 && pb.bottom > sprite.y - h / 2 && pb.top < sprite.y + h / 2;
  }

  /** Escolhe o próximo golpe das mãos. */
  private nextHandAttack(player: Player): void {
    const free = this.hands.filter((h) => h.mode === 'hover');
    if (free.length === 0) return;
    this.turn++;
    const phase = this.phase;
    const both = phase === 3 && this.turn % 4 === 0 && free.length === 2;
    const sweep = phase >= 2 && this.turn % 3 === 0;
    const hand = free.find((h) => h.side === (this.turn % 2 ? -1 : 1)) ?? free[0];
    if (sweep) {
      hand.mode = 'sweepWind';
      hand.timer = 700;
      hand.sprite.setFrame(1);
      // Vai para a borda do lado dela e varre até a outra.
      const startX = hand.side < 0 ? this.arena.minX + 24 : this.arena.maxX - 24;
      this.scene.tweens.add({ targets: hand.sprite, x: startX, y: this.arena.groundY - 12, duration: 600, ease: 'Sine.easeInOut' });
      hand.sign = warnSign(this.scene, startX, this.arena.groundY);
      return;
    }
    for (const h of both ? free : [hand]) {
      h.mode = 'track';
      h.timer = 1100 - phase * 150;
      h.sprite.setFrame(1);
      h.shadow = this.scene.add.ellipse(player.x, this.arena.groundY - 2, 36, 8, 0x1a1c2c, 0.45).setDepth(4);
      h.sign = warnSign(this.scene, player.x, this.arena.groundY);
    }
  }

  private updateHand(h: Hand, player: Player, delta: number): void {
    const { minX, maxX, groundY } = this.arena;
    const phase = this.phase;
    const body = h.sprite.body as Phaser.Physics.Arcade.Body;
    h.timer -= delta;
    switch (h.mode) {
      case 'hover': {
        // Ao lado da cabeça, balançando.
        const tx = this.x + h.side * 64;
        const ty = this.y + 30 + Math.sin(this.scene.time.now / 300 + h.side) * 4;
        h.sprite.setPosition(Phaser.Math.Linear(h.sprite.x, tx, 0.12), Phaser.Math.Linear(h.sprite.y, ty, 0.12));
        break;
      }
      case 'track': {
        // Segue o jogador pelo alto; a sombra mostra onde vai cair.
        const tx = Phaser.Math.Clamp(player.x + h.side * (this.hands.every((o) => o.mode === 'track') ? 30 : 0), minX + 20, maxX - 20);
        h.sprite.setPosition(Phaser.Math.Linear(h.sprite.x, tx, 0.08), Phaser.Math.Linear(h.sprite.y, groundY - 96, 0.1));
        h.shadow?.setX(h.sprite.x).setScale(1 + Math.sin(this.scene.time.now / 70) * 0.08);
        h.sign?.setX(h.sprite.x);
        if (h.timer <= 0) {
          this.clearWarn(h);
          h.mode = 'slam';
          h.vx = 0;
        }
        break;
      }
      case 'slam':
        h.sprite.y += (delta / 1000) * 620;
        if (this.overlaps(player, h.sprite)) this.hooks.hurt(player);
        if (h.sprite.y >= groundY - 12) {
          h.sprite.y = groundY - 12;
          h.mode = 'stuck';
          h.timer = 1700 - phase * 200;
          h.sprite.setFrame(h.hp < SENTINEL_HAND_HP[phase - 1] ? 2 : 0);
          body.enable = true;
          sfx.play('bossLand');
          this.hooks.shake(200, 0.012);
          this.hooks.dust(h.sprite.x, groundY, 12);
          // Fase 3: o impacto solta dois orbes rasteiros.
          if (phase === 3) for (const d of [-1, 1]) this.hooks.fireBullet(h.sprite.x + d * 18, groundY - 5, d * 150, 0, 'mist-orb');
        }
        break;
      case 'stuck':
        // Presa no chão: plataforma; treme antes de subir.
        h.sprite.setAngle(h.timer < 400 ? Math.sin(this.scene.time.now / 30) * 3 : 0);
        if (h.timer <= 0) {
          h.sprite.setAngle(0);
          h.mode = 'lift';
          h.timer = 300;
        }
        break;
      case 'lift':
        h.sprite.y -= (delta / 1000) * 160;
        if (h.timer <= 0) {
          body.enable = false;
          h.mode = 'hover';
          h.sprite.setFrame(h.hp < SENTINEL_HAND_HP[phase - 1] ? 2 : 0);
        }
        break;
      case 'sweepWind':
        h.sprite.setAngle(Math.sin(this.scene.time.now / 40) * 4);
        if (h.timer <= 0) {
          this.clearWarn(h);
          h.sprite.setAngle(0);
          h.mode = 'sweep';
          h.vx = -h.side * (190 + phase * 30);
        }
        break;
      case 'sweep':
        h.sprite.x += (h.vx * delta) / 1000;
        h.sprite.y = groundY - 12;
        if (Math.random() < 0.3) this.hooks.dust(h.sprite.x, groundY, 1);
        if (this.overlaps(player, h.sprite, 5)) this.hooks.hurt(player);
        if ((h.vx > 0 && h.sprite.x >= maxX - 24) || (h.vx < 0 && h.sprite.x <= minX + 24)) {
          h.mode = 'lift';
          h.timer = 500;
          h.sprite.setFrame(0);
        }
        break;
      case 'broken':
        break;
    }
  }

  private glare(player: Player): void {
    sfx.play('shoot');
    const n = this.phase === 1 ? 3 : 5;
    for (const ex of [-14, 14]) {
      const sx = this.x + ex;
      const sy = this.y - 2;
      const base = Math.atan2(player.y - sy, player.x - sx);
      for (let i = 0; i < Math.ceil(n / 2); i++) {
        const a = base + (i - (Math.ceil(n / 2) - 1) / 2) * 0.28;
        this.hooks.fireBullet(sx, sy, Math.cos(a) * 130, Math.sin(a) * 130, 'mist-orb');
      }
    }
  }

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying' || this.mode === 'beaten') return;
    this.lastPlayer = player;
    this.timer -= delta;
    this.invulnerable -= delta;
    const phase = this.phase;
    const { minX, maxX } = this.arena;

    switch (this.mode) {
      case 'intro':
      case 'roar':
        this.setFrame(Math.floor(this.timer / 120) % 2 ? 1 : 0);
        if (this.timer <= 0) {
          this.mode = 'float';
          this.timer = 900;
          this.setFrame(0);
        }
        break;

      case 'float': {
        // Flutua acompanhando o jogador devagar. Com uma mão no chão (hora de acertar),
        // se afasta dele: quando as duas quebram, a cabeça não despenca em cima do Pix.
        const opening = this.hands.some((h) => h.mode === 'slam' || h.mode === 'stuck' || h.mode === 'lift');
        const tx = opening ? this.safeX(player) : Phaser.Math.Clamp(player.x, minX + 80, maxX - 80);
        this.x = Phaser.Math.Linear(this.x, tx, opening ? 0.05 : 0.01 + phase * 0.004);
        this.y = this.floatY + Math.sin(this.scene.time.now / 500) * 6;
        if (this.timer <= 0) {
          const busy = this.hands.some((h) => h.mode !== 'hover' && h.mode !== 'broken');
          if (!busy) {
            // Entre golpes das mãos, às vezes os olhos acendem e atiram.
            if (this.turn % 2 === 1 && phase >= 1) {
              this.mode = 'glare';
              this.timer = 650;
              this.setFrame(1);
              this.turn++;
            } else {
              this.nextHandAttack(player);
              this.timer = 500;
            }
          } else this.timer = 200;
        }
        break;
      }

      case 'glare':
        this.y = this.floatY + Math.sin(this.scene.time.now / 500) * 6;
        if (this.timer <= 0) {
          this.glare(player);
          this.setFrame(0);
          this.mode = 'float';
          this.timer = 700 - phase * 100;
        }
        break;

      case 'fall':
        break;

      case 'dazed':
        // Tonta no chão: balança, com estrelinhas de poeira.
        this.setAngle(Math.sin(this.scene.time.now / 120) * 3);
        if (this.invulnerable <= 0 && this.frame.name !== '3') this.setFrame(3);
        this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.55 : 1) : 1);
        if (Math.random() < 0.05) this.hooks.dust(this.x + Phaser.Math.Between(-20, 20), this.y - 28, 2);
        if (this.timer <= 0) {
          this.setAngle(0).setAlpha(1);
          this.mode = 'rise';
          this.setFrame(1);
          this.scene.tweens.add({
            targets: this,
            y: this.floatY,
            duration: 700,
            ease: 'Quad.easeOut',
            onComplete: () => {
              for (const h of this.hands) this.restoreHand(h);
              const changed = this.phase !== this.phaseShown;
              this.phaseShown = this.phase;
              this.mode = changed ? 'roar' : 'float';
              this.timer = changed ? 1100 : 900;
              if (changed) {
                sfx.play('bossLand');
                this.hooks.shake(700, 0.016);
              }
            },
          });
        }
        break;

      case 'rise':
        break;
    }
    if (this.mode !== 'rise' && this.mode !== 'fall') for (const h of this.hands) this.updateHand(h, player, delta);
    // Mãos quebradas ficam no chão; as outras seguem a cabeça quando ela sobe.
    if (this.mode === 'rise') for (const h of this.hands) if (h.mode !== 'broken') h.sprite.setPosition(this.x + h.side * 64, this.y + 30);
  }
}

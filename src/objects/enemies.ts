import Phaser from 'phaser';
import { wispOffset } from '../logic/haunted';
import type { EnemyKind } from '../logic/levelParser';
import { sfx } from '../audio/Sfx';
import type { Player } from './Player';

/** O que um inimigo precisa saber do mundo para decidir o que fazer. */
export interface EnemyContext {
  player: Player;
  layer: Phaser.Tilemaps.TilemapLayer;
  /** Multiplicador de dificuldade (cresce a cada fase). */
  difficulty: number;
  fireBullet: (x: number, y: number, vx: number, vy: number) => void;
}

export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  abstract readonly kind: EnemyKind;
  dead = false;
  /** Se colide com o cenário (andarilhos e saltadores sim, voadores não). */
  readonly solid: boolean = true;
  /** Blindados resistem a pisões e dash: só a investida os derrota. */
  readonly armored: boolean = false;
  /** Em chamas (brasa): não pode ser pisado; encostar machuca. Só a investida apaga. */
  readonly fiery: boolean = false;
  /** Mordendo (planta aberta): como a brasa, não dá para pisar e encostar machuca. */
  get biting(): boolean {
    return false;
  }
  /** Escondido (ex.: brasa dentro da lava): não encosta em ninguém. */
  get hidden(): boolean {
    return !this.visible;
  }

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string) {
    super(scene, x, y, texture, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(5);
  }

  abstract think(ctx: EnemyContext, delta: number): void;

  /**
   * Chamado a cada passo fixo da física (h em segundos), para inimigos que seguem
   * uma trajetória. Calcular a velocidade aqui, e não no quadro desenhado, evita
   * que o corpo passe do ponto e "teleporte" em telas de 90/120/144 Hz ou após travadas.
   */
  physicsStep(_h: number): void {}

  /** Chamado ao ser derrotado (pisão ou dash). */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.anims.stop();
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.setVelocity(0, 0);
    this.setTintFill(0xffffff);
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.2,
      scaleX: 1.4,
      alpha: 0,
      y: this.y + 4,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => this.destroy(),
    });
  }
}

/** Gosma: patrulha e vira ao bater numa parede ou chegar na beirada. */
export class Walker extends Enemy {
  readonly kind: EnemyKind = 'walker';
  protected dir: 1 | -1 = -1;
  protected speed = 38;

  constructor(scene: Phaser.Scene, x: number, y: number, texture = 'walker') {
    super(scene, x, y, texture);
    this.body.setSize(14, 9).setOffset(1, 7);
    this.anims.play(`${texture}-move`);
  }

  think(ctx: EnemyContext): void {
    if (this.dead) return;
    const body = this.body;
    if (body.blocked.left) this.dir = 1;
    else if (body.blocked.right) this.dir = -1;
    else if (body.blocked.down) {
      const aheadX = this.dir > 0 ? body.right + 2 : body.left - 2;
      const ground = ctx.layer.getTileAtWorldXY(aheadX, body.bottom + 4);
      if (!ground) this.dir = this.dir > 0 ? -1 : 1;
    }
    body.setVelocityX(this.dir * this.speed * ctx.difficulty);
    this.setFlipX(this.dir > 0);
  }
}

/** Gosma blindada: capacete com espinhos, mais lenta e resistente. */
export class Armored extends Walker {
  override readonly kind: EnemyKind = 'armored';
  override readonly armored = true;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'armored');
    this.speed = 28;
    this.body.setSize(14, 11).setOffset(1, 5);
  }
}

/** Saltador: espera um pouco e pula na direção do jogador. */
export class Hopper extends Enemy {
  readonly kind = 'hopper';
  private wait = 800 + Math.random() * 600;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'hopper');
    this.body.setSize(10, 10).setOffset(3, 6);
  }

  think(ctx: EnemyContext, delta: number): void {
    if (this.dead) return;
    const body = this.body;
    if (body.blocked.down) {
      body.setVelocityX(0);
      this.setFrame(0);
      this.wait -= delta;
      if (this.wait <= 0) {
        const dx = ctx.player.x - this.x;
        const dir = Math.abs(dx) < 220 ? Math.sign(dx) || 1 : Math.random() < 0.5 ? -1 : 1;
        body.setVelocity(dir * 80 * ctx.difficulty, -290);
        this.setFlipX(dir < 0);
        this.wait = Math.max(500, 1300 - ctx.difficulty * 250) + Math.random() * 400;
      }
    } else {
      this.setFrame(1);
      if (body.blocked.left || body.blocked.right) body.setVelocityX(-body.velocity.x);
    }
  }
}

/** Morcego: voa em forma de "8" ao redor do ponto de origem. */
export class Bat extends Enemy {
  readonly kind = 'bat';
  override readonly solid = false;
  private t = Math.random() * Math.PI * 2;
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'bat');
    this.homeX = x;
    this.homeY = y;
    this.body.setAllowGravity(false);
    this.body.setSize(12, 8).setOffset(2, 4);
    this.anims.play('bat-fly');
    // Já nasce no ponto da trajetória: sem isso ele "pulava" até ela ao acordar.
    this.setPosition(this.homeX + Math.sin(this.t) * 44, this.homeY + Math.sin(this.t * 2) * 14);
  }

  private rate = 1;

  think(ctx: EnemyContext): void {
    if (this.dead) return;
    this.rate = ctx.difficulty;
    this.setFlipX(Math.cos(this.t) > 0);
  }

  override physicsStep(h: number): void {
    if (this.dead) return;
    this.t += h * 1.1 * this.rate;
    const tx = this.homeX + Math.sin(this.t) * 44;
    const ty = this.homeY + Math.sin(this.t * 2) * 14;
    this.body.setVelocity((tx - this.body.center.x) / h, (ty - this.body.center.y) / h);
  }
}

/** Torreta: vira para o jogador e atira quando ele se aproxima. */
export class Turret extends Enemy {
  readonly kind = 'turret';
  private cooldown = 1200;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'turret');
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(12, 12).setOffset(2, 4);
  }

  think(ctx: EnemyContext, delta: number): void {
    if (this.dead) return;
    const dx = ctx.player.x - this.x;
    const dy = ctx.player.y - this.y;
    const facing = dx < 0 ? -1 : 1;
    this.setFlipX(facing > 0);
    const inRange = Math.abs(dx) < 230 && Math.abs(dy) < 90 && !ctx.player.dead;
    this.cooldown -= delta;
    this.setFrame(inRange && this.cooldown < 300 ? 1 : 0);
    if (inRange && this.cooldown <= 0) {
      this.cooldown = Math.max(1100, 2400 - ctx.difficulty * 500);
      ctx.fireBullet(this.x + facing * 9, this.y - 1, facing * 125 * ctx.difficulty, 0);
      sfx.play('shoot');
    }
  }
}

/** Alcance máximo do nado do peixe para cada lado (px). */
const FISH_RANGE = 56;

/**
 * Peixe-espinho: patrulha a água de um lado para o outro, ondulando. O desenho olha para a
 * direita. O nado fica entre as paredes mais próximas e dentro da água em que ele nasceu.
 */
export class Fish extends Enemy {
  readonly kind = 'fish';
  override readonly solid = false;
  private t = Math.random() * Math.PI * 2;
  /** Onde o peixe foi colocado (para saber em que água ele está). */
  readonly homeX: number;
  readonly homeY: number;
  /** Centro e meia largura da patrulha (encolhem ao achar paredes ou a borda da água). */
  private midX: number;
  private amp = FISH_RANGE;
  private lo: number;
  private hi: number;
  private wallsChecked = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'fish');
    this.homeX = x;
    this.homeY = y;
    this.midX = x;
    this.lo = x - FISH_RANGE;
    this.hi = x + FISH_RANGE;
    this.body.setAllowGravity(false);
    this.body.setSize(14, 8).setOffset(1, 5);
    this.anims.play('fish-swim');
    this.setPosition(this.midX + Math.sin(this.t) * this.amp, this.homeY + Math.sin(this.t * 3) * 4);
  }

  private rate = 1;

  /** Limita o nado a [left, right] (ex.: a área de água onde o peixe está). */
  limitTo(left: number, right: number): void {
    this.lo = Math.max(this.lo, left + 8);
    this.hi = Math.min(this.hi, right - 8);
    this.refit();
  }

  private refit(): void {
    if (this.hi < this.lo) this.hi = this.lo;
    this.midX = (this.lo + this.hi) / 2;
    this.amp = (this.hi - this.lo) / 2;
  }

  /** Procura parede de cada lado da posição inicial (na altura do peixe). */
  private checkWalls(layer: Phaser.Tilemaps.TilemapLayer): void {
    this.wallsChecked = true;
    const home = (this.lo + this.hi) / 2;
    const ty = layer.worldToTileY(this.homeY) ?? 0;
    const tx = layer.worldToTileX(home) ?? 0;
    const solid = (x: number): boolean => {
      const tile = layer.getTileAt(x, ty);
      return !!tile && tile.index >= 0;
    };
    const steps = Math.ceil(FISH_RANGE / 16) + 1;
    for (let k = 1; k <= steps; k++) {
      if (solid(tx - k)) {
        this.lo = Math.max(this.lo, (tx - k + 1) * 16 + 8);
        break;
      }
    }
    for (let k = 1; k <= steps; k++) {
      if (solid(tx + k)) {
        this.hi = Math.min(this.hi, (tx + k) * 16 - 8);
        break;
      }
    }
    this.refit();
  }

  think(ctx: EnemyContext): void {
    if (this.dead) return;
    if (!this.wallsChecked) this.checkWalls(ctx.layer);
    this.rate = ctx.difficulty;
    // A velocidade horizontal é a derivada do seno: cosseno negativo = indo para a esquerda.
    this.setFlipX(Math.cos(this.t) < 0);
  }

  override physicsStep(h: number): void {
    if (this.dead) return;
    this.t += h * 0.8 * this.rate;
    const tx = this.midX + Math.sin(this.t) * this.amp;
    const ty = this.homeY + Math.sin(this.t * 3) * 4;
    this.body.setVelocity((tx - this.body.center.x) / h, (ty - this.body.center.y) / h);
  }
}

/** Drone: flutua e persegue o jogador devagar quando ele chega perto. */
export class Drone extends Enemy {
  readonly kind = 'drone';
  override readonly solid = false;
  private t = Math.random() * Math.PI * 2;
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'drone');
    this.homeX = x;
    this.homeY = y;
    this.body.setAllowGravity(false);
    this.body.setSize(10, 10).setOffset(3, 3);
    this.anims.play('drone-fly');
  }

  think(ctx: EnemyContext, delta: number): void {
    if (this.dead) return;
    const dt = Math.max(delta / 1000, 0.001);
    this.t += dt;
    const p = ctx.player;
    const near = !p.dead && Math.abs(p.x - this.x) < 150 && Math.abs(p.y - this.y) < 110;
    const speed = 34 * ctx.difficulty;
    let tx = this.homeX + Math.sin(this.t * 0.8) * 16;
    let ty = this.homeY + Math.sin(this.t * 2) * 6;
    if (near) {
      tx = p.x;
      ty = p.y - 4;
    }
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const v = Math.min(speed, dist * 4);
    this.body.setVelocity((dx / dist) * v, (dy / dist) * v);
    this.setFlipX(dx > 0);
  }
}

/**
 * Brasa: fica escondida na lava e salta de tempos em tempos, voltando para baixo.
 * Está em chamas: não pode ser pisada (encostar machuca); a investida apaga.
 */
export class Ember extends Enemy {
  readonly kind = 'ember';
  override readonly solid = false;
  override readonly fiery = true;
  private readonly homeY: number;
  private wait: number;
  private jumping = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y + 10, 'ember');
    this.homeY = y + 10;
    this.body.setSize(10, 10).setOffset(3, 3);
    this.body.setAllowGravity(false);
    this.setVisible(false);
    // Brasas vizinhas não saltam juntas.
    this.wait = 500 + ((x * 7 + y * 3) % 13) * 110;
    this.anims.play('ember-burn');
  }

  think(_ctx: EnemyContext, delta: number): void {
    if (this.dead) return;
    if (!this.jumping) {
      this.body.setVelocity(0, 0);
      this.y = this.homeY;
      this.wait -= delta;
      if (this.wait <= 0) {
        // Salta ~4,5 tiles de altura.
        const g = this.scene.physics.world.gravity.y;
        this.jumping = true;
        this.setVisible(true);
        this.body.setAllowGravity(true);
        this.body.setVelocity(0, -Math.sqrt(2 * g * 72));
      }
      return;
    }
    this.setFlipY(this.body.velocity.y > 0);
    if (this.body.velocity.y > 0 && this.y >= this.homeY) {
      this.jumping = false;
      this.setVisible(false);
      this.body.setAllowGravity(false);
      this.body.setVelocity(0, 0);
      this.y = this.homeY;
      this.wait = 1300 + Math.random() * 900;
    }
  }
}

/**
 * Planta papa-moscas: fica fechada (dá para pisar e derrotar) e, de tempos em tempos,
 * treme e abre a boca para morder por um instante (aí encostar machuca).
 */
export class Plant extends Enemy {
  readonly kind = 'plant';
  override readonly solid = false;
  private timer: number;
  private open = false;
  private readonly baseX: number;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'plant');
    this.baseX = x;
    this.body.setAllowGravity(false).setImmovable(true);
    this.body.setSize(10, 8).setOffset(3, 8);
    // Plantas vizinhas não mordem juntas.
    this.timer = 900 + ((x * 13 + y * 7) % 11) * 140;
  }

  override get biting(): boolean {
    return this.open;
  }

  think(ctx: EnemyContext, delta: number): void {
    if (this.dead) return;
    this.timer -= delta;
    const near = Math.abs(ctx.player.x - this.x) < 120;
    if (!this.open) {
      // Treme um pouco antes de abrir (aviso).
      this.x = this.baseX + (this.timer < 350 && near ? (Math.floor(this.timer / 50) % 2 ? 1 : -1) : 0);
      if (this.timer <= 0) {
        this.open = true;
        this.timer = 900;
        this.x = this.baseX;
        this.setFrame(1);
        this.body.setSize(12, 16).setOffset(2, 0);
        if (near) sfx.play('stomp');
      }
    } else if (this.timer <= 0) {
      this.open = false;
      this.timer = 1500 + Math.random() * 600;
      this.setFrame(0);
      this.body.setSize(10, 8).setOffset(3, 8);
    }
  }
}

/**
 * Fantasminha (Mundo 9): flutua de um lado para o outro atravessando paredes e balança
 * para cima e para baixo. Fica meio transparente; pode ser pisado ou atingido pelo dash.
 */
export class Wisp extends Enemy {
  readonly kind = 'wisp';
  override readonly solid = false;
  /** Tempo da trajetória (ms), avançado só pela física. */
  private t = 0;
  /** Tempo do brilho (só visual). */
  private glow = 0;
  private readonly phase: number;
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'wisp');
    this.homeX = x;
    this.homeY = y;
    // Fantasminhas vizinhos não andam juntos.
    this.phase = ((x * 7 + y * 13) % 628) / 100;
    this.body.setAllowGravity(false);
    this.body.setSize(10, 10).setOffset(1, 1);
    this.setAlpha(0.85);
    this.anims.play('wisp-float');
    // Já nasce no ponto da trajetória (sem "pular" até ela ao acordar).
    const o = wispOffset(0, this.phase);
    this.setPosition(x + o.dx, y + o.dy);
  }

  think(_ctx: EnemyContext, delta: number): void {
    if (this.dead) return;
    this.glow += delta;
    this.setAlpha(0.7 + Math.sin(this.glow / 260) * 0.15);
  }

  /**
   * O relógio da trajetória anda só aqui, a cada passo fixo da física. Antes ele andava por
   * quadro desenhado (e continuava andando com o fantasma longe do jogador, quando a física
   * dele não roda): ao voltar, a diferença virava uma velocidade enorme e ele "teleportava".
   */
  override physicsStep(h: number): void {
    if (this.dead) return;
    this.t += h * 1000;
    const o = wispOffset(this.t, this.phase);
    const tx = this.homeX + o.dx;
    const ty = this.homeY + o.dy;
    const c = this.body.center;
    // Longe demais do ponto (não deveria acontecer): vai direto, sem disparar.
    if (Math.abs(tx - c.x) > 24 || Math.abs(ty - c.y) > 24) this.body.reset(tx, ty);
    else this.body.setVelocity((tx - c.x) / h, (ty - c.y) / h);
    this.setFlipX(o.facing > 0);
  }
}

export function createEnemy(scene: Phaser.Scene, kind: EnemyKind, x: number, y: number): Enemy {
  switch (kind) {
    case 'walker':
      return new Walker(scene, x, y);
    case 'hopper':
      return new Hopper(scene, x, y);
    case 'bat':
      return new Bat(scene, x, y);
    case 'turret':
      return new Turret(scene, x, y);
    case 'fish':
      return new Fish(scene, x, y);
    case 'armored':
      return new Armored(scene, x, y);
    case 'drone':
      return new Drone(scene, x, y);
    case 'ember':
      return new Ember(scene, x, y);
    case 'plant':
      return new Plant(scene, x, y);
    case 'wisp':
      return new Wisp(scene, x, y);
  }
}

import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { warnSign } from '../gfx/warnSign';
import { tOr } from '../i18n';
import type { BossHooks, BossLike } from './Boss';
import type { Player } from './Player';

export const MAGMA_MAX_HP = 8;

/** Ganchos extras da Salamandra: a maré de lava da arena e avisos em texto. */
export interface MagmaHooks extends BossHooks {
  /** Altura da superfície da lava (px) ou `null` para baixar de vez. Quem estiver abaixo dela morre. */
  setTide: (y: number | null) => void;
  /** Texto curto flutuando na arena (aviso da maré, dica do primeiro encontro). */
  say: (x: number, y: number, text: string, color: number) => void;
}

export interface MagmaArena {
  minX: number;
  maxX: number;
  groundY: number;
  /** Parte de baixo do teto (px): onde a salamandra anda de cabeça para baixo. */
  ceilY: number;
  /** Altura máxima da maré: um pouco abaixo das plataformas de refúgio. */
  tideHighY: number;
  /**
   * Centros (px) dos vãos entre as plataformas baixas. A salamandra só encalha ou cai do
   * teto num vão: embaixo de uma plataforma não daria para pisar nela.
   */
  gaps: number[];
}

type MagmaState =
  | 'sleep'
  | 'intro'
  | 'crawl'
  | 'tideWarn'
  | 'tideRise'
  | 'swim'
  | 'tideFall'
  | 'cooled'
  | 'reheat'
  | 'toWall'
  | 'climb'
  | 'ceiling'
  | 'slip'
  | 'fall'
  | 'flipped'
  | 'dying';

/** Frames da folha `magma`: andando (2), rugido, esfriada (pedra) e de barriga para cima. */
const FRAME = { walkA: 0, walkB: 1, roar: 2, cooled: 3, back: 4 } as const;

/**
 * Salamandra de Magma — chefe opcional do Vale Vulcânico (depois da fase 20).
 * Não pula nem arremessa coisas o tempo todo: ela muda a própria arena.
 *  - Rastro: anda de um lado ao outro deixando poças de lava no chão (pule por cima ou suba).
 *  - Maré: faz a lava subir até quase as plataformas e nada nela cuspindo bolhas; quando a
 *    lava baixa, fica encalhada e ESFRIA (vira pedra) — a hora de pisar.
 *  - Teto (fase 2+): sobe pela parede, anda pelo teto pingando lava e acaba escorregando:
 *    cai de barriga para cima — outra hora de pisar.
 * Quente (vermelha) ela queima quem pisa; só esfriada ou virada leva dano. Um pisão por vez:
 * depois de cada golpe ela esquenta de novo e muda de ataque.
 */
export class MagmaBoss extends Phaser.Physics.Arcade.Sprite implements BossLike {
  declare body: Phaser.Physics.Arcade.Body;
  readonly maxHp = MAGMA_MAX_HP;
  get displayName(): string {
    return tOr('boss.magma', 'SALAMANDRA DE MAGMA');
  }
  hp = MAGMA_MAX_HP;

  private mode: MagmaState = 'sleep';
  private timer = 0;
  private invulnerable = 0;
  private dir: 1 | -1 = -1;
  private cycle = 0;
  private targetX = 0;
  private lastPool = 0;
  private dripIn = 0;
  private spitIn = 0;
  private travelled = 0;
  private tideY = Number.POSITIVE_INFINITY;
  private hinted = false;
  private coolHinted = false;
  private sign: Phaser.GameObjects.Image | null = null;
  private readonly pools: Phaser.Physics.Arcade.Image[] = [];
  private readonly home: Phaser.Math.Vector2;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly arena: MagmaArena,
    private readonly hooks: MagmaHooks,
  ) {
    super(scene, x, y, 'magma', FRAME.walkA);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.home = new Phaser.Math.Vector2(x, y);
    this.setDepth(6).setFlipX(true);
    this.body.setSize(50, 20).setOffset(7, 12);
    this.body.setCollideWorldBounds(true);
    this.body.setMaxVelocityY(700);
  }

  get phase(): 1 | 2 | 3 {
    if (this.hp > 5) return 1;
    if (this.hp > 2) return 2;
    return 3;
  }

  /** Só leva dano esfriada (depois da maré) ou virada (depois de cair do teto). */
  get isVulnerable(): boolean {
    return this.invulnerable <= 0 && (this.mode === 'cooled' || this.mode === 'flipped');
  }

  get isActive(): boolean {
    return this.mode !== 'sleep' && this.mode !== 'dying';
  }

  /** Quente: pisar nela queima (a cena trata como encostar). */
  get burnsOnStomp(): boolean {
    return this.isActive && !this.isVulnerable && this.mode !== 'cooled' && this.mode !== 'flipped';
  }

  private get floorY(): number {
    return this.arena.groundY - 16;
  }

  private get onGround(): boolean {
    return this.body.blocked.down || this.body.touching.down;
  }

  wake(): void {
    if (this.mode !== 'sleep') return;
    this.mode = 'intro';
    this.timer = 1500;
    this.setFrame(FRAME.roar);
    sfx.play('bossLand');
    this.hooks.shake(600, 0.01);
    this.hooks.onHealthChange(this.hp, this.maxHp);
  }

  reset(): void {
    this.hp = this.maxHp;
    this.mode = 'sleep';
    this.cycle = 0;
    this.invulnerable = 0;
    this.setTide(null);
    this.clearPools();
    this.clearSign();
    this.scene.tweens.killTweensOf(this);
    this.unsurface();
    this.setFrame(FRAME.walkA).setAlpha(1).setAngle(0).setScale(1).setFlipY(false).setFlipX(true).clearTint().setVisible(true);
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
    this.hooks.shake(200, 0.012);
    sfx.play('bossHit');
    // A crosta de pedra racha e solta pedrinhas.
    this.hooks.dust(this.x, this.y - 4, 18);
    this.setTintFill(0xf4f4f4);
    this.scene.time.delayedCall(90, () => this.active && this.clearTint());
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    // Um pisão por vez: esquenta de novo na hora e parte para outro ataque.
    this.toReheat();
    return true;
  }

  private die(): void {
    this.mode = 'dying';
    this.unsurface();
    this.setTide(null);
    this.clearPools();
    this.clearSign();
    this.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.setFlipY(false).setAngle(0).setFrame(FRAME.cooled);
    // Esfria de vez, treme, racha e vira pó.
    this.scene.tweens.add({ targets: this, x: this.x + 2, duration: 50, yoyo: true, repeat: 16 });
    this.scene.time.addEvent({ delay: 120, repeat: 10, callback: () => this.hooks.dust(this.x + Phaser.Math.Between(-24, 24), this.y + Phaser.Math.Between(-8, 8), 4) });
    this.scene.time.delayedCall(1500, () => {
      this.hooks.onDefeated(this.x, this.y);
      this.hooks.dust(this.x, this.y, 30);
      this.scene.tweens.add({ targets: this, alpha: 0, scaleY: 0.2, y: this.y + 10, duration: 500, onComplete: () => this.destroy() });
    });
  }

  private face(x: number): void {
    this.dir = x < this.x ? -1 : 1;
    this.setFlipX(this.dir < 0);
  }

  // ---------------------------------------------------------------------------
  // Ciclo de ataques
  // ---------------------------------------------------------------------------

  private nextAttack(player: Player): void {
    const order: MagmaState[][] = [[], ['crawl', 'tideWarn'], ['crawl', 'toWall', 'crawl', 'tideWarn'], ['toWall', 'crawl', 'tideWarn']];
    const list = order[this.phase];
    const next = list[this.cycle % list.length];
    this.cycle++;
    if (next === 'crawl') this.startCrawl(player);
    else if (next === 'tideWarn') this.startTide();
    else this.startWall();
  }

  /** Atravessa a arena até o outro lado, deixando poças de lava. */
  private startCrawl(player: Player): void {
    const { minX, maxX } = this.arena;
    const mid = (minX + maxX) / 2;
    // Vai para o lado oposto ao que está; se o jogador estiver no caminho, melhor ainda.
    this.targetX = this.x < mid ? maxX - 48 : minX + 48;
    if (Math.abs(this.targetX - this.x) < 120) this.targetX = player.x < mid ? maxX - 48 : minX + 48;
    this.face(this.targetX);
    this.mode = 'crawl';
    this.timer = 5000;
    this.lastPool = this.x;
  }

  private startTide(): void {
    this.mode = 'tideWarn';
    this.timer = 1600;
    this.body.setVelocityX(0);
    this.setFrame(FRAME.roar);
    sfx.play('bossLand');
    this.hooks.shake(1600, 0.006);
    const { minX, maxX, groundY } = this.arena;
    this.hooks.say((minX + maxX) / 2, groundY - 120, tOr('magma.tide', 'A LAVA VAI SUBIR!'), 0xef7d57);
  }

  private startWall(): void {
    const { minX, maxX } = this.arena;
    // Parede mais próxima.
    this.targetX = this.x - minX < maxX - this.x ? minX + 16 : maxX - 16;
    this.face(this.targetX);
    this.mode = 'toWall';
    this.timer = 4000;
  }

  private toReheat(): void {
    this.mode = 'reheat';
    this.timer = 700;
    this.clearSign();
    this.body.setVelocityX(0);
    this.setFlipY(false).setAngle(0).setFrame(FRAME.walkA);
  }

  // ---------------------------------------------------------------------------
  // Peças dos ataques
  // ---------------------------------------------------------------------------

  private setTide(y: number | null): void {
    this.tideY = y ?? Number.POSITIVE_INFINITY;
    this.hooks.setTide(y);
  }

  private dropPool(x: number): void {
    const { groundY } = this.arena;
    const pool = this.hooks.fireBullet(x, groundY - 3, 0, 0, 'magma-pool');
    (pool.body as Phaser.Physics.Arcade.Body).setSize(12, 4).setOffset(2, 1);
    pool.setDepth(5).setAlpha(0);
    this.scene.tweens.add({ targets: pool, alpha: 1, duration: 150 });
    this.pools.push(pool);
    const life = 2400 + this.phase * 400;
    this.scene.time.delayedCall(life, () => {
      if (!pool.active) return;
      this.scene.tweens.add({ targets: pool, alpha: 0, duration: 250, onComplete: () => pool.destroy() });
    });
  }

  private clearPools(): void {
    for (const p of this.pools) if (p.active) p.destroy();
    this.pools.length = 0;
  }

  private clearSign(): void {
    this.sign?.destroy();
    this.sign = null;
  }

  /** Bolha de lava em arco até onde o jogador está (sai da superfície da lava). */
  private spit(player: Player, spread = 0): void {
    const t = 1;
    const accel = 420;
    const x0 = this.x + this.dir * 10;
    const y0 = Math.min(this.tideY - 10, this.arena.tideHighY - 10);
    const dx = Phaser.Math.Clamp(player.x + spread - x0, -260, 260);
    const dy = player.y - 4 - y0;
    const vy = (dy - 0.5 * accel * t * t) / t;
    const ball = this.hooks.fireBullet(x0, y0, dx / t, Math.max(-420, vy), 'magma-ball');
    (ball.body as Phaser.Physics.Arcade.Body).setAccelerationY(accel);
    ball.setScale(1.5);
    this.hooks.dust(x0, this.tideY, 6);
    sfx.play('shoot');
  }

  /** Na primeira vez que ela fica vulnerável, avisa que é a hora de pisar. */
  private hintStomp(): void {
    if (this.coolHinted) return;
    this.coolHinted = true;
    this.hooks.say(this.x, this.y - 40, tOr('magma.stomp', 'Esfriou! Pise agora!'), 0xa7f070);
  }

  /** Vão onde encalhar quando a maré baixa: longe do jogador, mas não sempre o mesmo. */
  private beachX(player: Player): number {
    const { gaps, minX, maxX } = this.arena;
    if (gaps.length === 0) return Phaser.Math.Clamp(player.x < (minX + maxX) / 2 ? maxX - 60 : minX + 60, minX + 40, maxX - 40);
    const far = gaps.filter((g) => Math.abs(g - player.x) >= 90);
    const pool = far.length > 0 ? far : [...gaps].sort((a, b) => Math.abs(b - player.x) - Math.abs(a - player.x)).slice(0, 1);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /**
   * Nadando: só a cabeça e as costas aparecem acima da lava (o resto é cortado e o desenho
   * fica na frente da maré). Quando a lava baixa até o chão, volta ao desenho inteiro.
   */
  private surface(bob: number): void {
    const show = 20;
    const y = this.tideY - show + 16 + 2 + bob;
    if (y >= this.floorY) {
      this.unsurface();
      this.y = this.floorY;
      return;
    }
    this.setDepth(14).setCrop(0, 0, 64, show);
    this.y = y;
  }

  private unsurface(): void {
    this.setDepth(6).setCrop();
  }

  private drip(): void {
    const drop = this.hooks.fireBullet(this.x, this.y + 12, 0, 20, 'magma-drip');
    (drop.body as Phaser.Physics.Arcade.Body).setAccelerationY(380);
  }

  // ---------------------------------------------------------------------------

  think(player: Player, delta: number): void {
    if (this.mode === 'sleep' || this.mode === 'dying') return;
    this.timer -= delta;
    this.invulnerable -= delta;
    const { minX, maxX, groundY, ceilY, tideHighY } = this.arena;
    const phase = this.phase;
    const now = this.scene.time.now;
    const hot = this.burnsOnStomp;
    // Quente: brilho pulsando e faíscas subindo. Esfriada: pedra escura soltando fumaça.
    if (hot && this.mode !== 'swim' && this.mode !== 'reheat') this.setAlpha(this.invulnerable > 0 ? (Math.floor(this.invulnerable / 70) % 2 ? 0.5 : 1) : 1);
    if (hot && Math.random() < 0.06 && this.visible) this.hooks.dust(this.x + Phaser.Math.Between(-20, 20), this.y - 10, 1);

    switch (this.mode) {
      case 'intro':
        this.face(player.x);
        if (this.timer <= 0) {
          this.setFrame(FRAME.walkA);
          if (!this.hinted) {
            // Dica do primeiro encontro, depois que a faixa com o nome do chefe some.
            this.hinted = true;
            this.scene.time.delayedCall(1300, () => {
              if (this.active && this.isActive) this.hooks.say(this.x, this.y - 40, tOr('magma.hot', 'Quente demais! Espere esfriar.'), 0xffcd75);
            });
          }
          this.nextAttack(player);
        }
        break;

      case 'crawl': {
        const speed = 70 + phase * 15;
        this.body.setVelocityX(this.dir * speed);
        this.setFrame(Math.floor(now / 160) % 2 ? FRAME.walkB : FRAME.walkA);
        if (Math.abs(this.x - this.lastPool) >= 20) {
          this.lastPool = this.x;
          this.dropPool(this.x - this.dir * 22);
        }
        const arrived = this.dir > 0 ? this.x >= this.targetX : this.x <= this.targetX;
        if (arrived || this.timer <= 0) {
          this.body.setVelocityX(0);
          this.setFrame(FRAME.walkA);
          this.nextAttack(player);
        }
        break;
      }

      case 'tideWarn':
        this.setFrame(Math.floor(this.timer / 120) % 2 ? FRAME.roar : FRAME.walkA);
        if (Math.random() < 0.5) this.hooks.dust(Phaser.Math.Between(minX + 8, maxX - 8), groundY, 1);
        if (this.timer <= 0) {
          this.mode = 'tideRise';
          this.timer = 1300;
          this.clearPools();
          sfx.play('bossLand');
          this.setTide(groundY + 8);
        }
        break;

      case 'tideRise': {
        const k = Phaser.Math.Clamp(1 - this.timer / 1300, 0, 1);
        this.setTide(Phaser.Math.Linear(groundY + 8, tideHighY, Phaser.Math.Easing.Sine.Out(k)));
        // A salamandra mergulha quando a lava a cobre.
        if (this.body.enable && this.tideY < this.y - 4) {
          this.body.enable = false;
        }
        if (!this.body.enable) this.surface(0);
        if (this.timer <= 0) {
          this.body.enable = false;
          this.mode = 'swim';
          this.timer = 3600 + phase * 400;
          this.spitIn = 700;
          this.targetX = player.x;
        }
        break;
      }

      case 'swim': {
        // Nada perto da superfície (só a cabeça para fora), indo e voltando sob o jogador.
        if (Math.abs(this.targetX - this.x) < 8 || Math.random() < 0.01) this.targetX = Phaser.Math.Clamp(player.x + Phaser.Math.Between(-80, 80), minX + 40, maxX - 40);
        this.face(this.targetX);
        this.x += this.dir * (60 + phase * 10) * (delta / 1000);
        this.surface(Math.sin(now / 180) * 1.5);
        if (Math.random() < 0.12) this.hooks.dust(this.x - this.dir * 18, this.tideY, 1);
        this.setFrame(Math.floor(now / 200) % 2 ? FRAME.walkB : FRAME.walkA);
        this.spitIn -= delta;
        if (this.spitIn <= 0) {
          this.spitIn = phase === 1 ? 1300 : phase === 2 ? 1000 : 1150;
          this.face(player.x);
          this.setFrame(FRAME.roar);
          this.spit(player);
          if (phase === 3) {
            this.spit(player, -40);
            this.spit(player, 40);
          }
        }
        if (this.timer <= 0) {
          this.mode = 'tideFall';
          this.timer = 1100;
          // Encalha num vão entre plataformas, longe do jogador (dá tempo de descer e pisar).
          this.targetX = this.beachX(player);
        }
        break;
      }

      case 'tideFall': {
        const k = Phaser.Math.Clamp(1 - this.timer / 1100, 0, 1);
        this.setTide(Phaser.Math.Linear(tideHighY, groundY + 8, Phaser.Math.Easing.Sine.In(k)));
        this.face(this.targetX);
        this.x = Phaser.Math.Linear(this.x, this.targetX, Math.min(1, delta / 200));
        this.surface(0);
        if (this.timer <= 0) {
          this.setTide(null);
          this.unsurface();
          this.body.enable = true;
          this.body.reset(this.x, this.floorY);
          this.mode = 'cooled';
          this.timer = phase === 1 ? 2800 : phase === 2 ? 2400 : 2000;
          this.setFrame(FRAME.cooled).setAlpha(1);
          this.hooks.dust(this.x, this.y - 6, 14);
          this.hintStomp();
          sfx.play('stomp');
        }
        break;
      }

      case 'cooled':
        this.body.setVelocityX(0);
        this.setFrame(FRAME.cooled);
        // Fumaça e, no fim, rachaduras brilhando: vai esquentar de novo.
        if (Math.random() < 0.08) this.hooks.dust(this.x + Phaser.Math.Between(-16, 16), this.y - 12, 1);
        if (this.timer < 600) this.setTint(Math.floor(this.timer / 100) % 2 ? 0xef7d57 : 0xffffff);
        if (this.timer <= 0) {
          this.clearTint();
          this.toReheat();
        }
        break;

      case 'flipped':
        this.body.setVelocityX(0);
        this.setFrame(FRAME.back);
        // Patinhas balançando no ar.
        this.setAngle(Math.sin(now / 70) * 4);
        if (this.timer < 600) this.setTint(Math.floor(this.timer / 100) % 2 ? 0xef7d57 : 0xffffff);
        if (this.timer <= 0) {
          this.clearTint();
          this.toReheat();
          // Desvira com um pulinho.
          this.body.setVelocityY(-160);
        }
        break;

      case 'reheat':
        this.body.setVelocityX(0);
        this.setAlpha(1);
        this.setTint(Math.floor(this.timer / 90) % 2 ? 0xef7d57 : 0xffffff);
        if (this.timer <= 0 && this.onGround) {
          this.clearTint();
          this.face(player.x);
          this.nextAttack(player);
        }
        break;

      case 'toWall': {
        this.body.setVelocityX(this.dir * (110 + phase * 10));
        this.setFrame(Math.floor(now / 120) % 2 ? FRAME.walkB : FRAME.walkA);
        const atWall = this.dir > 0 ? this.x >= maxX - 34 : this.x <= minX + 34;
        if (atWall || this.timer <= 0) {
          // Gruda na parede e sobe (de lado, cabeça para cima).
          this.body.setVelocity(0, 0);
          this.body.enable = false;
          this.mode = 'climb';
          const wallX = this.dir > 0 ? maxX : minX;
          this.x = wallX - this.dir * 16;
          this.setAngle(this.dir > 0 ? -90 : 90);
          this.scene.tweens.add({
            targets: this,
            y: ceilY + 40,
            duration: 900,
            onComplete: () => {
              if (this.mode !== 'climb') return;
              // Vira para o teto e anda para o outro lado, de cabeça para baixo.
              this.setAngle(0).setFlipY(true);
              this.face(this.dir > 0 ? minX : maxX);
              this.x = wallX + this.dir * 34;
              this.y = ceilY + 16;
              this.mode = 'ceiling';
              this.travelled = 0;
              this.dripIn = 300;
            },
          });
        }
        break;
      }

      case 'climb':
        this.setFrame(Math.floor(now / 110) % 2 ? FRAME.walkB : FRAME.walkA);
        if (Math.random() < 0.2) this.hooks.dust(this.x + this.dir * 14, this.y, 1);
        break;

      case 'ceiling': {
        const speed = 80 + phase * 12;
        const step = this.dir * speed * (delta / 1000);
        this.x += step;
        this.travelled += Math.abs(step);
        this.setFrame(Math.floor(now / 150) % 2 ? FRAME.walkB : FRAME.walkA);
        this.dripIn -= delta;
        if (this.dripIn <= 0) {
          this.dripIn = phase === 3 ? 260 : 340;
          this.drip();
        }
        // Escorrega sobre um vão: o mais perto do jogador ou, se demorar, o próximo que passar.
        const span = maxX - minX;
        const gap = this.arena.gaps.find((g) => Math.abs(g - this.x) <= Math.abs(step) + 1);
        const nearPlayer = gap !== undefined && Math.abs(player.x - gap) < 70;
        const edge = this.dir > 0 ? this.x >= maxX - 40 : this.x <= minX + 40;
        if ((gap !== undefined && this.travelled > 60 && (nearPlayer || this.travelled > span * 0.45)) || edge) {
          if (gap !== undefined) this.x = gap;
          // Escorrega: treme um pouco (com a placa no chão embaixo) e cai.
          this.mode = 'slip';
          this.timer = 650;
          this.sign = warnSign(this.scene, this.x, groundY);
        }
        break;
      }

      case 'slip':
        this.setFrame(FRAME.roar);
        this.setAngle(Math.sin(now / 25) * 6);
        if (this.timer <= 0) {
          this.clearSign();
          this.setAngle(0).setFlipY(false).setFrame(FRAME.back);
          this.body.enable = true;
          this.body.setAllowGravity(true);
          this.body.reset(this.x, this.y);
          this.body.setVelocity(0, 120);
          this.mode = 'fall';
          this.timer = 200;
        }
        break;

      case 'fall':
        if (this.timer <= 0 && this.onGround) {
          this.hooks.shake(300, 0.014);
          this.hooks.dust(this.x, groundY, 18);
          sfx.play('bossLand');
          this.mode = 'flipped';
          this.timer = phase === 2 ? 2400 : 2000;
          this.hintStomp();
        }
        break;
    }
    if (this.body.enable) this.x = Phaser.Math.Clamp(this.x, minX + 30, maxX - 30);
  }
}

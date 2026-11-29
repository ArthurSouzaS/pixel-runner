import Phaser from 'phaser';
import type { TrailItem } from '../logic/shop';
import { createSheet } from './pixelArt';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

/** Partículas próprias dos rastros (brancas: a cor vem do tint). */
const TRAIL_ART: Record<string, string[]> = {
  'trail-spark': ['..w..', '..w..', 'wwwww', '..w..', '..w..'],
  'trail-flame': ['..w...', '.ww...', '.www..', 'wwwww.', 'wwwwww', 'wwwwww', '.wwww.', '..ww..'],
  'trail-bubble': ['.www.', 'w..ww', 'w...w', 'w...w', '.www.'],
  'trail-leaf': ['...ww', '.wwww', 'wwww.', 'ww...'],
  'trail-star': ['...w...', '...w...', '..www..', 'wwwwwww', '..www..', '.w...w.', 'w.....w'],
  'trail-band': ['ww', 'ww'],
};

export function createTrailTextures(scene: Phaser.Scene): void {
  for (const [key, art] of Object.entries(TRAIL_ART)) if (!scene.textures.exists(key)) createSheet(scene, key, [art]);
}

type Cfg = Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;
const SIZED_KEYS = ['scale', 'scaleX', 'scaleY', 'speed', 'speedX', 'speedY', 'gravityY'] as const;

/** Multiplica tamanhos, velocidades e deslocamentos de uma configuração de partículas. */
function sized(cfg: Cfg, k: number): Cfg {
  if (k === 1) return cfg;
  const out: Record<string, unknown> = { ...cfg };
  const mul = (v: unknown): unknown => {
    if (typeof v === 'number') return v * k;
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([key, n]) => [key, typeof n === 'number' ? n * k : n]));
    return v;
  };
  for (const key of SIZED_KEYS) if (key in out) out[key] = mul(out[key]);
  if (cfg.followOffset) out.followOffset = mul(cfg.followOffset);
  return out as Cfg;
}

export interface TrailBody {
  x: number;
  y: number;
  visible: boolean;
  onFloor: boolean;
  vx: number;
  vy: number;
  dashing: boolean;
  dead?: boolean;
}

/**
 * Rastro do Pix: um fluxo contínuo bem visível enquanto ele se move, e explosões de
 * partículas ao pular, pousar e dar dash (antes era um fiapo de pixels quase invisível).
 */
export class TrailFx {
  private streams: Emitter[] = [];
  private burstEmitter: Emitter | null = null;
  private wasOnFloor = true;
  private wasDashing = false;
  private readonly size: number;
  /** Quantidade de efeito: 1 na vitrine da loja; menos na fase, para não poluir a tela. */
  private readonly density: number;

  constructor(
    scene: Phaser.Scene,
    trail: TrailItem,
    private readonly target: Phaser.GameObjects.Components.Transform,
    depth = 9,
    /** Tamanho dos efeitos (a vitrine da loja mostra o Pix 3x maior). */
    size = 1,
  ) {
    this.size = size;
    // Na fase (tamanho normal) o rastro fica mais leve: menos partículas, mais curtas e
    // um pouco transparentes. O desenho de cada rastro é o mesmo da vitrine.
    this.density = size > 1 ? 1 : 0.5;
    const calm = this.density < 1;
    if (trail.tints.length === 0) return;
    createTrailTextures(scene);
    const add = (cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig): Emitter => {
      const tuned: Cfg = calm
        ? {
            ...cfg,
            frequency: (cfg.frequency as number) / this.density,
            lifespan: Math.round((cfg.lifespan as number) * 0.7),
            alpha: { start: 0.75, end: 0 },
          }
        : cfg;
      const e = scene.add.particles(0, 0, (cfg.texture as string) ?? 'px4', { follow: target, ...sized(tuned, size) }).setDepth(depth);
      this.streams.push(e);
      return e;
    };
    const glow = Phaser.BlendModes.ADD;
    switch (trail.id) {
      case 'sparkle':
        add({ texture: 'trail-spark', followOffset: { x: 0, y: 2 }, lifespan: 650, frequency: 22, speed: { min: 10, max: 40 }, scale: { start: 1.6, end: 0 }, alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 90 }, tint: trail.tints, blendMode: glow });
        break;
      case 'fire':
        add({ texture: 'trail-flame', followOffset: { x: 0, y: 4 }, lifespan: 520, frequency: 14, speedX: { min: -14, max: 14 }, speedY: { min: -50, max: -15 }, scale: { start: 1.5, end: 0.2 }, alpha: { start: 1, end: 0 }, tint: trail.tints });
        add({ texture: 'px4', followOffset: { x: 0, y: 2 }, lifespan: 700, frequency: 45, speedY: { min: -70, max: -30 }, speedX: { min: -10, max: 10 }, scale: { start: 0.8, end: 0 }, tint: [0xffcd75], blendMode: glow });
        break;
      case 'bubbles':
        add({ texture: 'trail-bubble', followOffset: { x: 0, y: 0 }, lifespan: 1100, frequency: 45, speedX: { min: -12, max: 12 }, speedY: { min: -45, max: -20 }, scale: { min: 1, max: 2 }, alpha: { start: 0.95, end: 0 }, tint: trail.tints });
        break;
      case 'leaves':
        add({ texture: 'trail-leaf', followOffset: { x: 0, y: 0 }, lifespan: 1200, frequency: 40, speedX: { min: -30, max: 30 }, speedY: { min: -30, max: 0 }, gravityY: 70, rotate: { start: 0, end: 360 }, scale: { min: 1.2, max: 2 }, alpha: { start: 1, end: 0 }, tint: trail.tints });
        break;
      case 'stars':
        add({ texture: 'trail-star', followOffset: { x: 0, y: 0 }, lifespan: 800, frequency: 55, speed: { min: 8, max: 35 }, rotate: { start: 0, end: 180 }, scale: { start: 1.4, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffcd75, 0xf4f4f4, 0x73eff7], blendMode: glow });
        add({ texture: 'px', followOffset: { x: 0, y: 0 }, lifespan: 500, frequency: 25, speed: { min: 0, max: 15 }, scale: { start: 1.5, end: 0 }, tint: [0xf4f4f4], blendMode: glow });
        break;
      case 'rainbow':
        // Faixa contínua: uma tira por cor, empilhadas na altura do Pix.
        trail.tints.forEach((tint, i) =>
          add({ texture: 'trail-band', followOffset: { x: 0, y: -6 + i * 2.4 }, lifespan: 420, frequency: 8, speed: 0, scaleX: 2, scaleY: { start: 1.3, end: 0.4 }, alpha: { start: 0.95, end: 0 }, tint }),
        );
        break;
      default:
        add({ texture: trail.texture, followOffset: { x: 0, y: 4 }, lifespan: 600, frequency: 20, speed: { min: 6, max: 30 }, gravityY: trail.gravity, scale: { start: 2, end: 0 }, alpha: { start: 1, end: 0 }, tint: trail.tints });
    }
    const texture = trail.id === 'fire' ? 'trail-flame' : trail.id === 'bubbles' ? 'trail-bubble' : trail.id === 'leaves' ? 'trail-leaf' : trail.id === 'stars' ? 'trail-star' : trail.id === 'sparkle' ? 'trail-spark' : 'px4';
    this.burstEmitter = scene.add
      .particles(0, 0, texture, sized({
        emitting: false,
        lifespan: calm ? 420 : 650,
        speed: calm ? { min: 30, max: 80 } : { min: 40, max: 120 },
        gravityY: trail.id === 'bubbles' || trail.id === 'fire' ? -80 : 120,
        rotate: { min: 0, max: 360 },
        scale: { start: calm ? 1.2 : 1.6, end: 0 },
        alpha: { start: calm ? 0.8 : 1, end: 0 },
        tint: trail.tints,
        blendMode: trail.id === 'sparkle' || trail.id === 'stars' ? glow : Phaser.BlendModes.NORMAL,
      }, size))
      .setDepth(depth);
  }

  get active(): boolean {
    return this.streams.length > 0;
  }

  /** Explosão de partículas (pulo, pouso, dash). */
  burst(count: number, x = this.target.x, y = this.target.y + 6 * this.size): void {
    this.burstEmitter?.explode(Math.max(3, Math.round(count * this.density)), x, y);
  }

  update(body: TrailBody): void {
    if (!this.active) return;
    const moving = Math.abs(body.vx) + Math.abs(body.vy) > 40;
    const show = !body.dead && body.visible;
    for (const s of this.streams) s.emitting = show && moving;
    if (show) {
      if (this.wasOnFloor && !body.onFloor && body.vy < -80) this.burst(10);
      if (!this.wasOnFloor && body.onFloor) this.burst(14, body.x, body.y + 8 * this.size);
      if (body.dashing && !this.wasDashing) this.burst(18, body.x, body.y);
    }
    this.wasOnFloor = body.onFloor;
    this.wasDashing = body.dashing;
  }

  setVisible(visible: boolean): void {
    for (const s of this.streams) s.setVisible(visible);
    this.burstEmitter?.setVisible(visible);
  }

  destroy(): void {
    for (const s of this.streams) s.destroy();
    this.burstEmitter?.destroy();
    this.streams = [];
    this.burstEmitter = null;
  }
}

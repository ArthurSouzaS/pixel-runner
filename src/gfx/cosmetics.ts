import Phaser from 'phaser';
import { findEffect, findPet } from '../logic/shop';
import { type PixelArt, artSize, createSheet } from './pixelArt';
import type { TrailBody } from './trails';

/**
 * Cosméticos da loja além das skins e rastros: chapéu/acessório desenhado por cima da
 * cabeça do Pix, efeito de partículas ao pular e um bichinho que segue o Pix.
 *
 * Os chapéus têm 16 colunas, como o Pix: assim o espelhamento (virar para a esquerda)
 * coincide pixel a pixel com o dele. `top` é quantas linhas o desenho sobe acima da
 * primeira linha do Pix.
 */
export const HAT_ART: Record<string, { top: number; art: PixelArt }> = {
  cap: { top: 2, art: [
    '.......kkkk.....',
    '......krrrwk....',
    '.....krrrrrrk...',
    '....krrrrrrrrkk.',
    '....kkkkkkkkkrrk',
    '............kkk.',
  ] },
  party: { top: 6, art: [
    '.........y......',
    '........kk......',
    '.......kbk......',
    '.......kyyk.....',
    '......kbbbk.....',
    '......kyyyyk....',
    '.....kbbbbbk....',
    '....kkkkkkkkk...',
  ] },
  flower: { top: 3, art: [
    '..........k.....',
    '.........krk....',
    '........krwrk...',
    '.........krk....',
    '.........kt.....',
  ] },
  headphones: { top: 1, art: [
    '......kkkkk.....',
    '.....kGGGGGk....',
    '....kG.....Gk...',
    '...kG.......Gk..',
    '..kkk.......kkk.',
    '..kcck.....kcck.',
    '..kcck.....kcck.',
    '..kkk.......kkk.',
  ] },
  wizard: { top: 8, art: [
    '.........k......',
    '........kpk.....',
    '........kpk.....',
    '.......kppk.....',
    '.......kpypk....',
    '......kyyyyyk...',
    '......kppyppk...',
    '.....kpppppppk..',
    '...kkkkkkkkkkkk.',
    '...kpppppppppk..',
  ] },
  viking: { top: 4, art: [
    '..k.........k...',
    '.kwk.kkkkk.kwk..',
    '.kwkkGgggGkkwk..',
    '..kwkGgggggGk...',
    '...kGGGGGGGGk...',
    '...kyyyyyyyyk...',
  ] },
  tophat: { top: 6, art: [
    '.....kkkkkkk....',
    '.....kdddddk....',
    '.....kdddddk....',
    '.....kdddddk....',
    '.....kdddddk....',
    '.....krrrrrk....',
    '...kkkkkkkkkkk..',
    '....kkkkkkkkk...',
  ] },
  crown: { top: 4, art: [
    '....k...k...k...',
    '...kyk.kyk.kyk..',
    '...kyykyyykyyk..',
    '...kyyyyyyyyyk..',
    '...kyryyByyryk..',
    '...kkkkkkkkkkk..',
  ] },
  halo: { top: 4, art: [
    '......kkkkk.....',
    '....kkyyyyykk...',
    '...kyykkkkkyyk..',
    '....kkyyyyykk...',
    '......kkkkk.....',
  ] },
  // Chapéu de presente do evento (santa).
  santa: { top: 5, art: [
    '........kkk.....',
    '......kkrrrk.kk.',
    '.....krrrrrrkwwk',
    '....krrrrrrrrkwk',
    '...kwwwwwwwwwwk.',
    '...kwwwwwwwwwwk.',
  ] },
  // Chapéu de presente do evento (pumpkin).
  pumpkin: { top: 5, art: [
    '.......kk.......',
    '.......ktk......',
    '....kkkkkkkk....',
    '...koooooooook..',
    '...koykoooykok..',
    '...koooooooook..',
    '...kkkkkkkkkkk..',
  ] },
  // Chapéu de presente do evento (straw).
  straw: { top: 4, art: [
    '.....kkkkkk.....',
    '....kyyyyyyk....',
    '....krrrrrrk....',
    '.kkkyyyyyyyykkk.',
    'kyyyyyyyyyyyyyyk',
    '.kkkkkkkkkkkkkk.',
  ] },
  // Chapéu de presente do evento (bunny).
  bunny: { top: 7, art: [
    '....kk....kk....',
    '...kwwk..kwwk...',
    '...kwok..kwok...',
    '...kwok..kwok...',
    '...kwok..kwok...',
    '...kwwk..kwwk...',
    '....kwkkkkwk....',
    '...kwwwwwwwwk...',
    '...kkkkkkkkkk...',
  ] },
  // Chapéu de presente do evento (feathers).
  feathers: { top: 6, art: [
    '.kbk..kyk..krk..',
    '.kbk..kyk..krk..',
    '..kbk.kyk.krk...',
    '...kbkkykkrk....',
    '...kyyyyyyyyk...',
    '...kyByyryyBk...',
    '...kkkkkkkkkk...',
  ] },
  // Chapéu de presente do evento (propeller).
  propeller: { top: 5, art: [
    '...kkkkk.kkkkk..',
    '...kccckykrrrk..',
    '.......kyk......',
    '.....kkkkkk.....',
    '....kbbrrbbk....',
    '...kbbrrrrbbkk..',
    '...kkkkkkkkkkbbk',
  ] },
};

export const PET_ART: Record<string, PixelArt[]> = {
  chick: [[
      '...kkkk....',
      '..kyyyyk...',
      '.kyyykyykk.',
      '.kyyyyyyook',
      'kyyyyyyykk.',
      'kyyyyyyyk..',
      '.kyyyyyk...',
      '..kkkkk....',
      '...ok.ok...',
    ], [
      '...kkkk....',
      '..kyyyyk...',
      '.kyyykyykk.',
      '.kyyyyyyook',
      'kyyyyyyykk.',
      'kyyyyyyyk..',
      '.kyyyyyk...',
      '..kkkkk....',
      '...ok..ok..',
    ]],
  cat: [[
      '........k..k',
      '.......kokko',
      'k......koooo',
      'ok.....kokok',
      'ok.kkkkkoooo',
      '.kkooooooook',
      '..kooooooook',
      '..kokkkkkok.',
      '..kk.....kk.',
    ], [
      '........k..k',
      '.......kokko',
      '.k.....koooo',
      '.ok....kokok',
      '.okkkkkkoooo',
      '..kooooooook',
      '..kooooooook',
      '..kokkkkkkok',
      '...kk....kk.',
    ]],
  bat: [[
      'k..........k',
      'kk..k..k..kk',
      'kdk.kkkk.kdk',
      'kddkdddwkddk',
      '.kddddddddk.',
      '..kkdddddk..',
      '....kddk....',
      '.....kk.....',
    ], [
      '............',
      '....k..k....',
      '.kk.kkkk.kk.',
      'kddkdddwkddk',
      'kdddddddddk.',
      'kdk.dddd.kdk',
      'kk..kddk..kk',
      'k....kk....k',
    ]],
  robot: [[
      '.....y......',
      '.....k......',
      '..kkkkkkk...',
      '.kgggggggk..',
      '.kgkBgkBgk..',
      '.kgggggggk..',
      '..kkGGGkk...',
      '...kGGGk....',
      '....kok.....',
      '.....o......',
    ], [
      '.....y......',
      '.....k......',
      '..kkkkkkk...',
      '.kgggggggk..',
      '.kgkBgkBgk..',
      '.kgggggggk..',
      '..kkGGGkk...',
      '...kGGGk....',
      '....kyk.....',
      '............',
    ]],
  ghost: [[
      '...kkkkk...',
      '..kwwwwwk..',
      '.kwwwwwwwk.',
      '.kwkwwkwwk.',
      '.kwwwwwwwk.',
      '.kwwwrwwwk.',
      '.kwwwwwwwk.',
      '.kwkwwkwwk.',
      '.k.k..k.k..',
    ], [
      '...kkkkk...',
      '..kwwwwwk..',
      '.kwwwwwwwk.',
      '.kwkwwkwwk.',
      '.kwwwwwwwk.',
      '.kwwwrwwwk.',
      '.kwwwwwwwk.',
      '.kwwkwwkwk.',
      '..k.k..k.k.',
    ]],
  pup: [[
      '.........k..k.',
      '........kdkkdk',
      'k.......kddddk',
      'dk......kdwddd',
      'kdk.....kdduuuk',
      '.kdkkkkkkduuuk.',
      '..kddddddduuk..',
      '..kudddddddk...',
      '..kukkkkkkuk...',
      '..kk......kk...',
    ], [
      '.........k..k.',
      '........kdkkdk',
      '.k......kddddk',
      '.dk.....kdwddd',
      '.kdk....kdduuuk',
      '..kdkkkkkduuuk.',
      '..kddddddduuk..',
      '..kudddddddk...',
      '..kuk.kkkkkuk..',
      '...kk....kk....',
    ]],
};

const FX_ART: Record<string, PixelArt> = {
  'fx-heart': ['.w.w.', 'wwwww', 'wwwww', '.www.', '..w..'],
  'fx-note': ['..www', '..w.w', '..w..', 'www..', 'ww...'],
  'fx-star': ['..w..', 'wwwww', '.www.', '.w.w.'],
  'fx-cloud': ['..ww...', '.wwwww.', 'wwwwwww', '.wwwww.'],
};

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;
type Target = Phaser.GameObjects.Sprite;

export function createCosmeticTextures(scene: Phaser.Scene): void {
  for (const [id, hat] of Object.entries(HAT_ART)) createSheet(scene, `hat-${id}`, [hat.art]);
  for (const [id, frames] of Object.entries(PET_ART)) createSheet(scene, `pet-${id}`, frames);
  for (const [key, art] of Object.entries(FX_ART)) createSheet(scene, key, [art]);
}

export interface CosmeticSet {
  hat: string;
  effect: string;
  pet: string;
}

/** Chapéu, efeito e bichinho equipados no save. */
export function equippedCosmetics(save: { equippedHat: string; equippedEffect: string; equippedPet: string }): CosmeticSet {
  return { hat: save.equippedHat, effect: save.equippedEffect, pet: save.equippedPet };
}

/** Quanto tempo (em amostras de ~16 ms) o bichinho anda atrás do Pix. */
const PET_DELAY = 12;

/** Chapéu, efeito de pulo e bichinho de um jogador. */
export class Cosmetics {
  private hat: Phaser.GameObjects.Image | null = null;
  private hatOffset = 0;
  private bobHat = false;
  private jump: Emitter | null = null;
  private pet: Phaser.GameObjects.Sprite | null = null;
  private petFlies = false;
  private petFrames = 1;
  private history: { x: number; y: number; flip: boolean }[] = [];
  private lastVy = 0;
  private wasOnFloor = true;
  private petClock = 0;
  private petFacing = 1;
  private hatVisible = true;
  private readonly scene: Phaser.Scene;

  constructor(
    scene: Phaser.Scene,
    set: CosmeticSet,
    private readonly target: Target,
    depth = 9,
    /** Tamanho do Pix (a vitrine da loja mostra 3x maior). */
    private readonly size = 1,
  ) {
    this.scene = scene;
    createCosmeticTextures(scene);
    const hat = HAT_ART[set.hat];
    if (hat) {
      this.hat = scene.add.image(target.x, target.y, `hat-${set.hat}`).setDepth(target.depth + 0.1);
      this.hatOffset = -8 - hat.top + artSize(hat.art).h / 2;
      this.bobHat = set.hat === 'halo';
      // A física move o Pix depois do update da cena: o chapéu se posiciona logo antes de
      // desenhar, senão fica um quadro atrasado e "solta" da cabeça ao pular e correr.
      scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this.syncHat, this);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.syncHat, this));
    }
    const effect = findEffect(set.effect);
    if (effect.tints.length > 0) {
      this.jump = scene.add
        .particles(0, 0, effect.texture, {
          emitting: false,
          lifespan: 520,
          speed: { min: 18 * size, max: 52 * size },
          angle: { min: 200, max: 340 },
          gravityY: 50 * size,
          scale: { start: size * (effect.texture === 'px4' ? 0.8 : 1), end: 0 },
          alpha: { start: 1, end: 0 },
          rotate: effect.id === 'notes' || effect.id === 'hearts' ? { min: -20, max: 20 } : 0,
          tint: effect.tints,
        })
        .setDepth(depth);
    }
    const pet = findPet(set.pet);
    if (PET_ART[pet.id]) {
      this.petFlies = !!pet.flies;
      this.petFrames = PET_ART[pet.id].length;
      this.pet = scene.add
        .sprite(target.x, target.y, `pet-${pet.id}`, 0)
        .setOrigin(0.5, this.petFlies ? 0.5 : 1)
        .setScale(size)
        .setDepth(target.depth - 0.1);
    }
  }

  /** Mesmo corpo usado pelo rastro: posição, chão e velocidade do Pix. */
  update(body: TrailBody, delta = 16): void {
    const t = this.target;
    const sy = t.flipY ? -1 : 1;
    this.hatVisible = body.visible;

    // Efeito de pulo: ao sair do chão subindo, e no pulo duplo (subida nova no ar).
    const vy = body.vy;
    const jumped = (this.wasOnFloor && !body.onFloor && vy < -40) || (!body.onFloor && vy < -120 && this.lastVy > -30);
    if (this.jump && jumped && body.visible && !body.dead) this.jump.explode(6, t.x, t.y + 7 * this.size * sy);
    this.wasOnFloor = body.onFloor;
    this.lastVy = vy;

    if (this.pet) this.updatePet(body, delta);
  }

  private syncHat(): void {
    const t = this.target;
    if (!this.hat || !this.hat.scene || !t.active) return;
    const sy = t.flipY ? -1 : 1;
    const bob = this.bobHat ? Math.sin(this.scene.time.now / 260) * 0.8 : 0;
    const off = (this.hatOffset + bob) * Math.abs(t.scaleY) * sy;
    const a = Phaser.Math.DegToRad(t.angle);
    this.hat
      .setPosition(t.x - Math.sin(a) * off, t.y + Math.cos(a) * off)
      .setAngle(t.angle)
      .setScale(t.scaleX, t.scaleY)
      .setFlip(t.flipX, t.flipY)
      .setVisible(this.hatVisible && t.visible)
      .setAlpha(t.alpha);
  }

  private updatePet(body: TrailBody, delta: number): void {
    const t = this.target;
    const pet = this.pet!;
    const last = this.history[this.history.length - 1];
    // Teletransporte (renascer, troca de sala): o bichinho vai junto.
    if (!last || Phaser.Math.Distance.Between(last.x, last.y, t.x, t.y) > 120 * this.size) this.history = [];
    this.history.push({ x: t.x, y: t.y, flip: t.flipX });
    while (this.history.length < PET_DELAY) this.history.unshift({ x: t.x, y: t.y, flip: t.flipX });
    if (this.history.length > PET_DELAY) this.history.shift();
    const h = this.history[0];
    const facing = h.flip ? -1 : 1;
    const sy = t.flipY ? -1 : 1;
    // Correndo rápido, o atraso deixaria o bichinho longe demais: fica no máximo a ~2 Pix de distância.
    const reach = 26 * this.size;
    const gx = Phaser.Math.Clamp(h.x - facing * 13 * this.size, t.x - reach, t.x + reach);
    const bob = this.petFlies ? Math.sin(this.scene.time.now / 220) * 2 * this.size : 0;
    const gy = this.petFlies ? h.y - 10 * this.size * sy + bob : h.y + 8 * this.size * sy;
    const dx = gx - pet.x;
    // Olha para onde anda; parado, olha para o mesmo lado do Pix.
    if (Math.abs(dx) > 0.6) this.petFacing = dx > 0 ? 1 : -1;
    else this.petFacing = facing;
    pet.setPosition(gx, gy).setFlip(this.petFacing < 0, t.flipY).setVisible(body.visible || !body.dead);
    const moving = Math.abs(dx) > 0.3 || this.petFlies;
    this.petClock += delta;
    if (this.petFrames > 1 && moving && this.petClock > (this.petFlies ? 170 : 130)) {
      this.petClock = 0;
      pet.setFrame((Number(pet.frame.name) + 1) % this.petFrames);
    } else if (!moving) pet.setFrame(0);
  }

  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.syncHat, this);
    this.hat?.destroy();
    this.jump?.destroy();
    this.pet?.destroy();
  }
}

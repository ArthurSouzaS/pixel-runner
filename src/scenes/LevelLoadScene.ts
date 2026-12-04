import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { t } from '../i18n';
import { levelName, levelSubtitle, worldName } from '../i18n/data';
import { COLORS } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { LEVELS, LEVELS_PER_WORLD, worldOfLevel } from '../levels';
import { findSkin } from '../logic/shop';
import { STAR_BITS } from '../logic/stars';
import { saveManager } from '../systems/saveManager';
import { pixelText, upperText } from '../ui/text';
import type { LevelSceneData } from './LevelScene';

export interface LevelLoadData {
  /** Fase que acabou de ser vencida. */
  from: number;
  /** Como abrir a próxima fase. */
  next: LevelSceneData & { levelIndex: number };
}

const INK: [number, number, number] = [26, 28, 44];
/** Tempo mínimo na tela antes de dar para pular, e tempo até seguir sozinha. */
const SKIP_MS = 700;
const AUTO_MS = 2300;

/**
 * Carregamento entre uma fase e a próxima do mesmo mundo (o fim de mundo continua indo
 * para a cena de história / vila). Fundo com as cores da próxima fase, a trilha das 5
 * fases do mundo com as estrelas ganhas e o Pix correndo da fase vencida até a próxima.
 */
export class LevelLoadScene extends Phaser.Scene {
  private leaving = false;

  constructor() {
    super('LevelLoad');
  }

  create(data: LevelLoadData): void {
    this.leaving = false;
    const next = data.next.levelIndex;
    const level = LEVELS[next];
    const world = worldOfLevel(next);
    const cx = GAME_WIDTH / 2;

    // Céu da próxima fase, em faixas, e morros ao longe.
    const sky = this.add.graphics();
    const bands = 18;
    const from = Phaser.Display.Color.IntegerToColor(level.theme.skyTop);
    const to = Phaser.Display.Color.IntegerToColor(level.theme.skyBottom);
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, bands - 1, i);
      sky.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(0, Math.floor((i * GAME_HEIGHT) / bands), GAME_WIDTH, Math.ceil(GAME_HEIGHT / bands) + 1);
    }
    const hills = this.add.graphics();
    const ridge = (base: number, amp: number, freq: number, color: number, phase: number): void => {
      hills.fillStyle(color, 1);
      for (let x = 0; x < GAME_WIDTH; x += 4) {
        const h = base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase) * amp * 0.4;
        hills.fillRect(x, Math.round(GAME_HEIGHT - h), 4, Math.ceil(h));
      }
    };
    ridge(96, 14, 0.018, level.theme.farHills, next);
    ridge(58, 10, 0.03, level.theme.nearHills, next * 2);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.45).setOrigin(0);

    // Faixa do título: mundo em cima.
    pixelText(this, cx, 28, upperText(t('map.world', { n: world.id, name: worldName(world.id, world.name) })), { size: 8, color: COLORS.cyan }).setOrigin(0.5);

    // Trilha das fases do mundo.
    const first = world.firstLevel;
    const gap = Math.min(64, (GAME_WIDTH - 80) / (LEVELS_PER_WORLD - 1));
    const x0 = cx - (gap * (LEVELS_PER_WORLD - 1)) / 2;
    const ty = 92;
    const nodeX = (i: number): number => Math.round(x0 + (i - first) * gap);
    const path = this.add.graphics();
    path.fillStyle(0x1a1c2c, 1).fillRect(x0 - 2, ty - 3, gap * (LEVELS_PER_WORLD - 1) + 4, 6);
    path.fillStyle(0x566c86, 1).fillRect(x0, ty - 1, gap * (LEVELS_PER_WORLD - 1), 2);
    // Trecho já percorrido em dourado (até a fase vencida), e o novo trecho acende com o Pix.
    path.fillStyle(0xffcd75, 1).fillRect(x0, ty - 1, Math.max(0, nodeX(data.from) - x0), 2);
    const lit = this.add.rectangle(nodeX(data.from), ty - 1, 0, 2, 0xffcd75).setOrigin(0, 0);
    const save = saveManager.get();
    let target: Phaser.GameObjects.Arc | null = null;
    for (let i = first; i < first + LEVELS_PER_WORLD && i < LEVELS.length; i++) {
      const x = nodeX(i);
      const done = i <= data.from || (save.stars.levels[i] ?? 0) > 0;
      const isNext = i === next;
      this.add.circle(x, ty, isNext ? 9 : 7, 0x1a1c2c);
      const face = this.add.circle(x, ty, isNext ? 7 : 5, isNext ? 0x38b764 : done ? 0xffcd75 : 0x333c57);
      if (isNext) target = face;
      pixelText(this, x, ty, String(LEVELS[i].id), { size: 8, color: done && !isNext ? COLORS.ink : COLORS.white, strokeThickness: done && !isNext ? 0 : 3 }).setOrigin(0.5);
      const mask = save.stars.levels[i] ?? 0;
      STAR_BITS.forEach((bit, k) => this.add.image(x - 6 + k * 6, ty + 14, 'star-mini', mask & bit ? 0 : 1));
    }
    if (target) this.tweens.add({ targets: target, scale: 1.25, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Pix correndo da fase vencida até a próxima.
    const skin = findSkin(save.equippedSkin);
    const key = ensurePixSkin(this, skin.id, skin.colors);
    const pix = this.add.sprite(nodeX(data.from), ty - 16, key, 0).play(`${key}-run`);
    const dist = nodeX(next) - nodeX(data.from);
    this.tweens.add({
      targets: pix,
      x: nodeX(next),
      duration: 1000,
      delay: 250,
      ease: 'Sine.easeInOut',
      onUpdate: () => lit.setSize(Math.max(0, pix.x - nodeX(data.from)), 2),
      onComplete: () => {
        pix.play(`${key}-idle`);
        sfx.play('coin');
        // Pulinho de chegada e brilho no nó.
        this.tweens.add({ targets: pix, y: pix.y - 8, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
        const ring = this.add.circle(nodeX(next), ty, 9).setStrokeStyle(2, 0xa7f070);
        this.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
      },
    });
    if (dist < 0) pix.setFlipX(true);

    // Cartão da próxima fase.
    const card = this.add.container(cx, 170);
    const cw = Math.min(GAME_WIDTH - 32, 300);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.35).fillRect(-cw / 2 + 2, -34 + 3, cw, 72);
    bg.fillStyle(0x1a1c2c, 0.92).fillRect(-cw / 2, -34, cw, 72);
    bg.fillStyle(0xffcd75, 1).fillRect(-cw / 2, -34, cw, 2).fillRect(-cw / 2, 36, cw, 2);
    card.add(bg);
    card.add(pixelText(this, 0, -22, t('hud.level', { n: level.id }), { size: 8, color: COLORS.yellow }).setOrigin(0.5));
    card.add(pixelText(this, 0, 0, upperText(levelName(level)), { size: 14, color: COLORS.white, scalable: true }).setOrigin(0.5));
    card.add(pixelText(this, 0, 22, levelSubtitle(level), { size: 8, color: COLORS.cyan, scalable: true }).setOrigin(0.5));
    card.setAlpha(0).setY(186);
    this.tweens.add({ targets: card, alpha: 1, y: 170, duration: 420, delay: 150, ease: 'Back.easeOut' });

    // Pontinhos de "carregando" embaixo.
    const dots = [0, 1, 2].map((i) => this.add.rectangle(cx - 8 + i * 8, GAME_HEIGHT - 22, 4, 4, 0xf4f4f4));
    dots.forEach((d, i) => this.tweens.add({ targets: d, y: d.y - 4, duration: 260, yoyo: true, repeat: -1, delay: i * 120, ease: 'Sine.easeInOut' }));

    this.cameras.main.fadeIn(260, ...INK);
    const go = (): void => this.go(data.next);
    this.time.delayedCall(AUTO_MS, go);
    this.time.delayedCall(SKIP_MS, () => {
      this.input.once('pointerdown', go);
      this.input.keyboard?.once('keydown', go);
    });
  }

  private go(next: LevelSceneData): void {
    if (this.leaving) return;
    this.leaving = true;
    const cam = this.cameras.main;
    cam.fadeOut(260, ...INK);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Level', next));
  }
}

import Phaser from 'phaser';
import { t, tk } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { LEVELS, LEVELS_PER_WORLD, WORLDS, worldOfLevel } from '../levels';
import { ABILITIES } from '../logic/abilities';
import { isLevelUnlocked } from '../logic/progress';
import { findSkin } from '../logic/shop';
import { formatScore, formatTime } from '../logic/score';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { usingTouch } from '../input/touchState';
import { abilityText, levelName, worldName } from '../i18n/data';

/** Posição de cada fase no mapa (pixels da tela). */
const NODES: { x: number; y: number }[] = [
  { x: 36, y: 182 },
  { x: 66, y: 150 },
  { x: 104, y: 174 },
  { x: 126, y: 128 },
  { x: 146, y: 84 },
  { x: 192, y: 92 },
  { x: 222, y: 130 },
  { x: 254, y: 100 },
  { x: 282, y: 140 },
  { x: 306, y: 86 },
  { x: 352, y: 176 },
  { x: 380, y: 136 },
  { x: 412, y: 172 },
  { x: 436, y: 124 },
  { x: 446, y: 70 },
  // Mundo 4: Vale Vulcânico (à direita; o mapa rola até ele)
  { x: 504, y: 186 },
  { x: 530, y: 150 },
  { x: 562, y: 180 },
  { x: 590, y: 142 },
  { x: 604, y: 96 },
  // Mundo 5: Abismo de Cristal (a ilha de cristais, ainda mais à direita)
  { x: 662, y: 190 },
  { x: 690, y: 150 },
  { x: 720, y: 184 },
  { x: 748, y: 146 },
  { x: 752, y: 94 },
];

/** Largura total do mapa (a câmera rola para mostrar o Mundo 4). */
const MAP_W = 790;
/** Planeta anelado: esconde a fase secreta (só abre clicando ou tocando nele). */
const PLANET = { x: 372, y: 82 };

/** Mapa de seleção de mundos e fases. */
export class WorldMapScene extends Phaser.Scene {
  private index = 0;
  private pix!: Phaser.GameObjects.Sprite;
  private nodes: Phaser.GameObjects.Container[] = [];
  private title!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private starting = false;
  private selRing!: Phaser.GameObjects.Arc;

  constructor() {
    super('WorldMap');
  }

  create(data: { world?: number } = {}): void {
    const save = saveManager.get();
    this.nodes = [];
    this.starting = false;
    this.index = Math.min(save.unlockedLevels - 1, LEVELS.length - 1);
    if (data.world !== undefined && WORLDS[data.world]) {
      // Vindo de um portal da vila: começa na última fase liberada daquele mundo.
      const w = WORLDS[data.world];
      this.index = Math.max(w.firstLevel, Math.min(w.firstLevel + LEVELS_PER_WORLD - 1, save.unlockedLevels - 1));
    }
    sfx.playMusic('worldmap');
    this.cameras.main.fadeIn(300, 26, 28, 44);

    this.drawSea();
    this.drawIslands();
    this.drawPaths(save.unlockedLevels);
    LEVELS.forEach((_, i) => this.nodes.push(this.drawNode(i)));
    this.selRing = this.add.circle(0, 0, 13).setStrokeStyle(2, COLORS.white).setDepth(9);
    this.tweens.add({ targets: this.selRing, alpha: 0.35, duration: 450, yoyo: true, repeat: -1 });

    const skin = findSkin(save.equippedSkin);
    const key = ensurePixSkin(this, skin.id, skin.colors);
    this.pix = this.add.sprite(NODES[this.index].x, NODES[this.index].y - 14, key, 0).setDepth(20);
    this.pix.play(`${key}-idle`);
    this.cameras.main.setBounds(0, 0, MAP_W, GAME_HEIGHT);
    this.cameras.main.setScroll(this.cameraXFor(NODES[this.index].x), 0);
    const ui: Phaser.GameObjects.GameObject[] = [];
    const fixed = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      ui.push(o);
      return o;
    };

    // Barra superior
    fixed(this.add.rectangle(0, 0, GAME_WIDTH, 20, COLORS.ink, 0.75).setOrigin(0).setDepth(30));
    fixed(pixelText(this, 8, 6, t('map.title'), { size: 8, color: COLORS.yellow }).setDepth(31));
    fixed(pixelText(this, GAME_WIDTH / 2, 6, t('menu.record', { score: formatScore(save.highScore) }), { size: 8, color: COLORS.cyan }).setOrigin(0.5, 0).setDepth(31));
    fixed(this.add.image(GAME_WIDTH - 60, 10, 'coin', 0).setDepth(31));
    fixed(pixelText(this, GAME_WIDTH - 52, 6, String(save.wallet), { size: 8, color: COLORS.yellow }).setDepth(31));

    // Painel inferior
    fixed(this.add.rectangle(0, GAME_HEIGHT - 48, GAME_WIDTH, 48, COLORS.ink, 0.85).setOrigin(0).setDepth(30).setInteractive());
    this.title = fixed(pixelText(this, 10, GAME_HEIGHT - 42, '', { size: 8, color: COLORS.cyan }).setDepth(31));
    this.info = fixed(pixelText(this, 10, GAME_HEIGHT - 28, '', { size: 8 }).setDepth(31).setLineSpacing(4));
    this.hint = fixed(pixelText(this, GAME_WIDTH - 10, GAME_HEIGHT - 16, '', { size: 8, color: COLORS.lightGreen }).setOrigin(1, 0.5).setDepth(31));
    this.hint.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.play());
    fixed(
      pixelText(this, GAME_WIDTH - 10, GAME_HEIGHT - 38, tk('map.back'), { size: 8, color: COLORS.gray })
        .setOrigin(1, 0.5)
        .setDepth(31)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.back()),
    );
    // No celular, "Vila" e "JOGAR" viram botões (sem Esc/Enter).
    if (usingTouch()) {
      this.hint.setPadding(4, 3, 4, 3).setBackgroundColor('#333c57');
      (ui[ui.length - 1] as Phaser.GameObjects.Text).setPadding(4, 3, 4, 3).setBackgroundColor('#333c57').setColor('#f4f4f4');
    }
    // Barras e textos ficam parados enquanto o mapa rola.
    ui.forEach((o) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0));

    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => this.select(this.index - 1));
    kb?.on('keydown-A', () => this.select(this.index - 1));
    kb?.on('keydown-RIGHT', () => this.select(this.index + 1));
    kb?.on('keydown-D', () => this.select(this.index + 1));
    kb?.on('keydown-UP', () => this.switchWorld(1));
    kb?.on('keydown-W', () => this.switchWorld(1));
    kb?.on('keydown-DOWN', () => this.switchWorld(-1));
    kb?.on('keydown-S', () => this.switchWorld(-1));
    kb?.on('keydown-ENTER', () => this.play());
    kb?.on('keydown-SPACE', () => this.play());
    kb?.on('keydown-ESC', () => this.back());
    this.refresh(false);
  }

  // -------------------------------------------------------------------------
  // Desenho
  // -------------------------------------------------------------------------

  private drawSea(): void {
    const g = this.add.graphics();
    const bands = [0x29366f, 0x2e4588, 0x3b5dc9, 0x3b6bd4];
    bands.forEach((c, i) => {
      g.fillStyle(c);
      g.fillRect(0, (i * GAME_HEIGHT) / bands.length, MAP_W, GAME_HEIGHT / bands.length + 1);
    });
    // Ondinhas animadas
    for (let i = 0; i < 34; i++) {
      const wave = this.add.rectangle(Phaser.Math.Between(0, MAP_W), Phaser.Math.Between(26, GAME_HEIGHT - 52), 6, 1, 0x73eff7, 0.6);
      this.tweens.add({ targets: wave, x: wave.x + 10, alpha: 0.1, duration: Phaser.Math.Between(1200, 2400), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private blob(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, color: number, seed: number): void {
    const points: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const wobble = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2);
      points.push(new Phaser.Math.Vector2(Math.round(cx + Math.cos(a) * rx * wobble), Math.round(cy + Math.sin(a) * ry * wobble)));
    }
    g.fillStyle(color);
    g.fillPoints(points, true);
  }

  private drawIslands(): void {
    const g = this.add.graphics();
    // Mundo 1: ilha verde com praia
    this.blob(g, 90, 140, 84, 66, 0xffcd75, 1);
    this.blob(g, 90, 138, 74, 56, 0x38b764, 1);
    this.blob(g, 80, 152, 44, 28, 0xa7f070, 4);
    g.fillStyle(0x566c86);
    g.fillTriangle(126, 104, 146, 62, 166, 104);
    g.fillStyle(0xf4f4f4);
    g.fillTriangle(141, 72, 146, 62, 151, 72);
    // Mundo 2: ilhas flutuantes de nuvem e gelo
    this.blob(g, 250, 114, 74, 56, 0xc4cfdb, 2);
    this.blob(g, 250, 110, 66, 48, 0xf4f4f4, 2);
    this.blob(g, 236, 122, 34, 20, 0x73eff7, 5);
    g.fillStyle(0x5d275d);
    g.fillTriangle(292, 98, 306, 60, 320, 98);
    // Mundo 3: região espacial com planeta e estrelas
    this.blob(g, 404, 128, 70, 82, 0x1a1c2c, 3);
    this.blob(g, 404, 128, 62, 74, 0x29366f, 3);
    for (let i = 0; i < 30; i++) g.fillStyle(0xf4f4f4).fillRect(Phaser.Math.Between(346, 462), Phaser.Math.Between(58, 200), 1, 1);
    this.drawPlanet();
    // Mundo 4: vulcão com rios de lava
    this.blob(g, 556, 140, 66, 70, 0x1a1c2c, 6);
    this.blob(g, 556, 140, 58, 62, 0x5e3a28, 6);
    this.blob(g, 548, 156, 34, 22, 0x8b5a3c, 9);
    g.fillStyle(0x333c57).fillTriangle(578, 118, 604, 66, 630, 118);
    g.fillStyle(0xb13e53).fillTriangle(597, 80, 604, 66, 611, 80);
    g.fillStyle(0xef7d57).fillRect(601, 78, 6, 4);
    g.fillStyle(0xef7d57);
    for (const [x0, y0, x1, y1] of [[600, 84, 584, 132], [606, 84, 618, 124], [520, 120, 548, 176]]) {
      for (let s = 0; s <= 1; s += 0.04) g.fillRect(Math.round(x0 + (x1 - x0) * s), Math.round(y0 + (y1 - y0) * s + Math.sin(s * 9) * 3), 3, 2);
    }
    pixelText(this, 70, 36, worldName(1, WORLDS[0].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    pixelText(this, 250, 176, worldName(2, WORLDS[1].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    pixelText(this, 404, 212, worldName(3, WORLDS[2].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    pixelText(this, 556, 214, worldName(4, WORLDS[3].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    // Mundo 5: ilha escura cheia de cristais
    this.blob(g, 712, 142, 66, 70, 0x1a1c2c, 4);
    this.blob(g, 712, 142, 58, 62, 0x5d275d, 4);
    this.blob(g, 706, 160, 30, 22, 0x29366f, 7);
    const crystal = (x: number, y: number, h: number, c: number): void => {
      g.fillStyle(0x1a1c2c).fillTriangle(x - 6, y, x, y - h - 2, x + 6, y);
      g.fillStyle(c).fillTriangle(x - 4, y, x, y - h, x + 4, y);
      g.fillStyle(0xf4f4f4, 0.7).fillRect(x - 1, y - h + 4, 1, h / 3);
    };
    for (const [x, y, h, c] of [[672, 120, 16, 0x73eff7], [700, 108, 22, 0xd9a0ff], [736, 124, 18, 0x73eff7], [764, 112, 24, 0xd9a0ff], [682, 170, 12, 0x41a6f6], [744, 180, 14, 0xd9a0ff], [722, 100, 12, 0x73eff7]] as const) crystal(x, y, h, c);
    pixelText(this, 712, 214, worldName(5, WORLDS[4].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
  }

  /**
   * Planeta anelado do Mundo 3. Esconde a fase secreta: só abre clicando com o mouse
   * ou tocando com o dedo (as setas nunca chegam nele).
   */
  private drawPlanet(): void {
    const planet = this.add.container(PLANET.x, PLANET.y).setDepth(5);
    const g = this.add.graphics();
    g.fillStyle(0xef7d57).fillCircle(0, 0, 10);
    g.fillStyle(0xffcd75).fillCircle(-3, -3, 4);
    g.lineStyle(1, 0xffcd75).strokeEllipse(0, 0, 30, 8);
    planet.add(g);
    planet.setSize(34, 24).setInteractive();
    planet.on('pointerdown', () => this.openSecret(planet));
  }

  private openSecret(planet: Phaser.GameObjects.Container): void {
    if (this.starting) return;
    // O sinal só aparece depois de chegar à Fronteira Estelar.
    if (saveManager.get().unlockedLevels <= WORLDS[2].firstLevel) {
      this.tweens.add({ targets: planet, angle: { from: -8, to: 8 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => planet.setAngle(0) });
      return;
    }
    this.starting = true;
    sfx.unlock();
    sfx.play('ability');
    const ring = this.add.circle(PLANET.x, PLANET.y, 6, 0xffcd75, 0).setStrokeStyle(2, 0xffcd75).setDepth(40);
    this.tweens.add({ targets: ring, radius: 60, alpha: 0, duration: 700 });
    this.tweens.add({ targets: planet, scale: 1.8, duration: 700, ease: 'Back.easeIn' });
    this.time.delayedCall(450, () => {
      this.cameras.main.fadeOut(400, 255, 255, 255);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('SecretPlanet'));
    });
  }

  /** A câmera centraliza o Pix, sem passar das bordas do mapa. */
  private cameraXFor(x: number): number {
    return Phaser.Math.Clamp(x - GAME_WIDTH / 2, 0, MAP_W - GAME_WIDTH);
  }

  private drawPaths(unlocked: number): void {
    const g = this.add.graphics();
    for (let i = 0; i < NODES.length - 1; i++) {
      const a = NODES[i];
      const b = NODES[i + 1];
      const open = isLevelUnlocked(i + 1, unlocked);
      const steps = Math.ceil(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) / 6);
      g.fillStyle(open ? 0xf4f4f4 : 0x333c57);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        g.fillRect(Math.round(a.x + (b.x - a.x) * t) - 1, Math.round(a.y + (b.y - a.y) * t) - 1, 2, 2);
      }
    }
  }

  private drawNode(i: number): Phaser.GameObjects.Container {
    const save = saveManager.get();
    const { x, y } = NODES[i];
    const unlocked = isLevelUnlocked(i, save.unlockedLevels);
    const cleared = save.bestTimes[i] !== undefined;
    const boss = !!LEVELS[i].boss;
    const c = this.add.container(x, y).setDepth(10);
    const fill = !unlocked ? COLORS.darkGray : cleared ? COLORS.green : COLORS.yellow;
    const r = boss ? 11 : 9;
    c.add(this.add.circle(0, 2, r, COLORS.ink));
    c.add(this.add.circle(0, 0, r, fill).setStrokeStyle(2, COLORS.ink));
    if (unlocked) c.add(pixelText(this, 0, 1, String(i + 1), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5));
    else c.add(this.add.image(0, 0, 'lock'));
    if (cleared) c.add(this.add.image(r - 2, -r + 2, 'star'));
    // Rosto do chefe desenhado no tamanho certo (encolher o sprite grande deixava ele borrado).
    if (boss && unlocked) c.add(this.add.image(0, -r - 8, `boss-icon-${LEVELS[i].boss}`));
    c.setSize(r * 2 + 10, r * 2 + 10).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      if (this.index === i) this.play();
      else this.select(i);
    });
    return c;
  }

  // -------------------------------------------------------------------------
  // Navegação
  // -------------------------------------------------------------------------

  private select(i: number): void {
    if (this.starting || i < 0 || i >= LEVELS.length || i === this.index) return;
    this.index = i;
    sfx.play('select');
    this.refresh(true);
  }

  private switchWorld(dir: number): void {
    const world = worldOfLevel(this.index);
    const target = WORLDS[Phaser.Math.Clamp(WORLDS.indexOf(world) + dir, 0, WORLDS.length - 1)];
    if (target === world) return;
    const unlocked = saveManager.get().unlockedLevels;
    // Vai para a última fase liberada daquele mundo (ou a primeira, se nenhuma).
    const last = Math.min(target.firstLevel + LEVELS_PER_WORLD - 1, Math.max(target.firstLevel, unlocked - 1));
    this.select(last);
  }

  private refresh(animate: boolean): void {
    const save = saveManager.get();
    const level = LEVELS[this.index];
    const world = worldOfLevel(this.index);
    const unlocked = isLevelUnlocked(this.index, save.unlockedLevels);
    const node = NODES[this.index];
    // Seleção por anel (aumentar a bolinha distorcia o número dentro dela).
    const sel = this.nodes[this.index];
    this.selRing.setPosition(sel.x, sel.y).setRadius((LEVELS[this.index].boss ? 11 : 9) + 4);
    if (animate) {
      this.tweens.killTweensOf(this.pix);
      this.tweens.add({ targets: this.cameras.main, scrollX: this.cameraXFor(node.x), duration: 300, ease: 'Sine.easeInOut' });
      this.pix.setFlipX(node.x < this.pix.x);
      this.tweens.add({ targets: this.pix, x: node.x, duration: 260, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: this.pix, y: node.y - 26, duration: 130, yoyo: true, ease: 'Quad.easeOut', onComplete: () => this.pix.setY(node.y - 14) });
    }
    this.pix.setAlpha(unlocked ? 1 : 0.4);

    this.title.setText(t('map.world', { n: world.id, name: worldName(world.id, world.name).toUpperCase() }));
    if (!unlocked) {
      this.info.setText(`${t('map.level', { n: level.id, name: levelName(level) })}\n${t('map.locked')}`).setColor(hex(COLORS.gray));
      this.hint.setText(t('map.lockedTag')).setColor(hex(COLORS.red));
      return;
    }
    const best = save.bestTimes[this.index];
    const extras = [best !== undefined ? t('map.best', { time: formatTime(best) }) : t('map.notCleared')];
    if (level.ability) extras.push(t('map.orb', { name: abilityText(level.ability, 'name', ABILITIES[level.ability].name) }));
    if (level.boss) extras.push(t('map.boss'));
    this.info.setText(`${t('map.level', { n: level.id, name: levelName(level) })}\n${extras.join('  ·  ')}`).setColor(hex(COLORS.white));
    this.hint.setText(tk('map.play')).setColor(hex(COLORS.lightGreen));
  }

  private play(): void {
    if (this.starting) return;
    if (!isLevelUnlocked(this.index, saveManager.get().unlockedLevels)) {
      sfx.play('hurt');
      this.cameras.main.shake(120, 0.005);
      return;
    }
    this.starting = true;
    sfx.unlock();
    sfx.play('confirm');
    this.cameras.main.fadeOut(300, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Level', { levelIndex: this.index }));
  }

  private back(): void {
    sfx.play('select');
    this.scene.start('Hub');
  }
}

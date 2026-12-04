import Phaser from 'phaser';
import { screenPoint } from '../gfx/renderScale';
import { t } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { LEVELS, LEVELS_PER_WORLD, WORLDS, worldOfLevel } from '../levels';
import { ABILITIES } from '../logic/abilities';
import { isLevelUnlocked, nextPendingLevel } from '../logic/progress';
import { PRE_ITEMS, type PreItemId, preItemsCost, togglePreItem } from '../logic/preItems';
import { findSkin } from '../logic/shop';
import { formatScore, formatTime } from '../logic/score';
import { saveManager } from '../systems/saveManager';
import { announceStarRewards } from '../systems/starRewards';
import { STAR_BITS, STAR_TIME, countStars, totalStars } from '../logic/stars';
import { hardUnlocked } from '../logic/hardMode';
import { playableCount } from '../systems/devMode';
import { pixelText } from '../ui/text';
import { onTap } from '../ui/tap';
import { addEventFx } from '../gfx/eventFx';
import { currentEvent } from '../systems/events';
import { PixelButton } from '../ui/Button';
import { abilityText, levelName, worldName } from '../i18n/data';
import { VOLCANO_BOSS } from '../story/secretBosses';

/** Posição de cada fase no mapa (pixels da tela). */
const NODES: { x: number; y: number }[] = [
  { x: 36, y: 182 },
  { x: 66, y: 150 },
  { x: 104, y: 174 },
  { x: 126, y: 128 },
  { x: 131, y: 98 },
  { x: 200, y: 98 },
  { x: 222, y: 130 },
  { x: 254, y: 100 },
  { x: 282, y: 140 },
  { x: 296, y: 96 },
  { x: 366, y: 166 },
  { x: 380, y: 136 },
  { x: 412, y: 172 },
  { x: 436, y: 124 },
  { x: 446, y: 70 },
  // Mundo 4: Vale Vulcânico (à direita; o mapa rola até ele)
  { x: 512, y: 176 },
  { x: 530, y: 150 },
  { x: 562, y: 180 },
  { x: 590, y: 142 },
  { x: 590, y: 98 },
  // Mundo 5: Abismo de Cristal (a ilha de cristais, ainda mais à direita)
  { x: 674, y: 178 },
  { x: 690, y: 150 },
  { x: 720, y: 184 },
  { x: 748, y: 146 },
  { x: 752, y: 94 },
  // Mundo 6: Floresta Encantada (a última ilha, à direita)
  { x: 830, y: 180 },
  { x: 856, y: 146 },
  { x: 884, y: 178 },
  { x: 908, y: 142 },
  { x: 900, y: 98 },
  // Mundo 7: Fortaleza Mecânica (ilha de metal)
  { x: 988, y: 180 },
  { x: 1012, y: 146 },
  { x: 1042, y: 178 },
  { x: 1066, y: 142 },
  { x: 1060, y: 96 },
  // Mundo 8: Areias Douradas (ilha de deserto)
  { x: 1148, y: 180 },
  { x: 1172, y: 146 },
  { x: 1202, y: 178 },
  { x: 1226, y: 142 },
  { x: 1218, y: 96 },
  // Mundo 9: Vale Assombrado (ilha sombria com a mansão)
  { x: 1308, y: 180 },
  { x: 1332, y: 146 },
  { x: 1362, y: 178 },
  { x: 1386, y: 142 },
  { x: 1378, y: 96 },
  // Mundo 10: Reino Doce (ilha de bolo com cobertura)
  { x: 1468, y: 180 },
  { x: 1492, y: 146 },
  { x: 1522, y: 178 },
  { x: 1546, y: 142 },
  { x: 1538, y: 96 },
];

/** Largura total do mapa (a câmera rola para mostrar o Mundo 4). */
/** Ilha misteriosa "em breve" depois do último mundo (espaço para as próximas atualizações). */
const MYSTERY = { x: 1664, y: 140 };

const MAP_W = 1740;
/** Planeta anelado: esconde a fase secreta (só abre clicando ou tocando nele). */
const PLANET = { x: 372, y: 82 };
/** Lago de lava do Vale Vulcânico: toca da Salamandra de Magma (chefe opcional). */
const MAGMA_LAIR = { x: 522, y: 110 };

/** Mapa de seleção de mundos e fases. */
export class WorldMapScene extends Phaser.Scene {
  private index = 0;
  private pix!: Phaser.GameObjects.Sprite;
  private nodes: Phaser.GameObjects.Container[] = [];
  private title!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;
  private hint!: PixelButton;
  private backBtn!: PixelButton;
  private pendingBtn!: PixelButton;
  /** Itens escolhidos para a próxima fase (pagos ao jogar). */
  private chosenItems: PreItemId[] = [];
  private itemBar!: Phaser.GameObjects.Container;
  private itemNote!: Phaser.GameObjects.Text;
  private itemChips: { id: PreItemId; ring: Phaser.GameObjects.Rectangle; body: Phaser.GameObjects.Container }[] = [];
  private hardBtn: PixelButton | null = null;
  private starting = false;
  private selRing!: Phaser.GameObjects.Arc;
  /** Arraste do mapa com o dedo ou o mouse (para ver os outros mundos sem escolher fase). */
  private drag: { x: number; scroll: number } | null = null;
  private dragged = false;
  private magmaLair: Phaser.GameObjects.Container | null = null;
  private itemInfo: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('WorldMap');
  }

  create(data: { world?: number } = {}): void {
    // Saves de antes das estrelas podem já ter prêmios alcançados.
    announceStarRewards(this);
    const save = saveManager.get();
    this.nodes = [];
    this.starting = false;
    this.magmaLair = null;
    this.itemInfo = null;
    // Modo desenvolvedor: todas as fases abrem (sem mudar o progresso salvo).
    const playable = playableCount();
    this.index = Math.min(save.unlockedLevels - 1, LEVELS.length - 1);
    if (data.world !== undefined && WORLDS[data.world]) {
      // Vindo de um portal da vila: começa na última fase liberada daquele mundo.
      const w = WORLDS[data.world];
      this.index = Math.max(w.firstLevel, Math.min(w.firstLevel + LEVELS_PER_WORLD - 1, playable - 1));
    }
    sfx.playMusic('worldmap');
    this.cameras.main.fadeIn(300, 26, 28, 44);

    this.drawSea();
    this.drawIslands();
    this.drawPaths(playable);
    LEVELS.forEach((_, i) => this.nodes.push(this.drawNode(i)));
    this.selRing = this.add.circle(0, 0, 13).setStrokeStyle(2, COLORS.white).setDepth(9);
    this.tweens.add({ targets: this.selRing, alpha: 0.35, duration: 450, yoyo: true, repeat: -1 });

    const skin = findSkin(save.equippedSkin);
    const key = ensurePixSkin(this, skin.id, skin.colors);
    this.pix = this.add.sprite(NODES[this.index].x, NODES[this.index].y - 14, key, 0).setDepth(20);
    this.pix.play(`${key}-idle`);
    this.cameras.main.setBounds(0, 0, MAP_W, GAME_HEIGHT);
    this.cameras.main.setScroll(this.cameraXFor(NODES[this.index].x), 0);
    this.drag = null;
    this.dragged = false;
    this.setupDrag();
    const ui: Phaser.GameObjects.GameObject[] = [];
    const fixed = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      ui.push(o);
      return o;
    };

    // Evento por data: enfeites sobre o mapa (embaixo das barras).
    addEventFx(this, currentEvent(), 29, 20);

    // Barra superior
    fixed(this.add.rectangle(0, 0, GAME_WIDTH, 20, COLORS.ink, 0.75).setOrigin(0).setDepth(30));
    fixed(pixelText(this, 8, 6, t('map.title'), { size: 8, color: COLORS.yellow }).setDepth(31));
    fixed(pixelText(this, GAME_WIDTH / 2, 6, t('menu.record', { score: formatScore(save.highScore) }), { size: 8, color: COLORS.cyan }).setOrigin(0.5, 0).setDepth(31));
    // Total de estrelas, ao lado das moedas.
    // Da direita para a esquerda: moedas, ícone, estrelas, ícone (larguras medidas, sem encostar).
    const wallet = fixed(pixelText(this, GAME_WIDTH - 8, 6, String(save.wallet), { size: 8, color: COLORS.yellow }).setOrigin(1, 0).setDepth(31));
    const coinX = wallet.x - wallet.width - 8;
    fixed(this.add.image(coinX, 10, 'coin', 0).setDepth(31));
    const starText = fixed(pixelText(this, coinX - 12, 6, t('map.stars', { n: totalStars(save.stars), total: LEVELS.length * 3 }), { size: 8, color: COLORS.yellow }).setOrigin(1, 0).setDepth(31));
    // Estrela grande (a pequena de 5 px nem parecia estrela).
    fixed(this.add.image(starText.x - starText.width - 9, 9, 'star-big', 0).setDepth(31));

    // Modo difícil (depois de zerar): chave ao lado do título.
    if (hardUnlocked(save.bestTimes, LEVELS.length)) {
      const hardBtn = fixed(new PixelButton(this, 50, 10, '', () => this.toggleHard(), { size: 8, padX: 5, padY: 1, anchor: [0, 0.5], minWidth: 56 }).setDepth(31));
      this.hardBtn = hardBtn;
      this.paintHard();
    } else this.hardBtn = null;

    // Painel inferior
    fixed(this.add.rectangle(0, GAME_HEIGHT - 48, GAME_WIDTH, 48, COLORS.ink, 0.85).setOrigin(0).setDepth(30).setInteractive());
    this.title = fixed(pixelText(this, 10, GAME_HEIGHT - 42, '', { size: 8, color: COLORS.cyan }).setDepth(31));
    this.info = fixed(pixelText(this, 10, GAME_HEIGHT - 28, '', { size: 8 }).setDepth(31).setLineSpacing(4));
    // "Vila" e "Jogar" lado a lado, como botões de verdade.
    this.hint = fixed(new PixelButton(this, GAME_WIDTH - 10, GAME_HEIGHT - 24, t('map.playButton'), () => this.play(), { variant: 'primary', size: 10, anchor: [1, 0.5], minWidth: 78, padY: 5 }).setDepth(31));
    // O botão de jogar vira "BLOQUEADA" nas fases trancadas: fica sempre com a largura do
    // rótulo mais comprido, e o "< Vila" é posto ao lado dele (nunca por cima).
    const playW = Math.max(this.hint.setLabel(t('map.lockedTag')).buttonWidth, this.hint.setLabel(t('map.playButton')).buttonWidth);
    this.hint.setMinWidth(playW);
    this.backBtn = fixed(new PixelButton(this, GAME_WIDTH - 18 - playW, GAME_HEIGHT - 24, t('map.backButton'), () => this.back(), { variant: 'secondary', size: 10, anchor: [1, 0.5], minWidth: 70, padY: 5 }).setDepth(31));
    // Segunda faixa, logo abaixo da barra de cima: itens à esquerda e o atalho à direita
    // (embaixo eles cobriam as fases e os nomes dos mundos).
    const rowY = 30;
    fixed(this.add.rectangle(0, 20, GAME_WIDTH, 20, COLORS.ink, 0.55).setOrigin(0).setDepth(30));
    // Atalho para a próxima fase que falta (não concluída; depois, sem as 3 estrelas).
    this.pendingBtn = fixed(new PixelButton(this, GAME_WIDTH - 8, rowY, t('map.pending'), () => this.goPending(), { variant: 'accent', size: 8, anchor: [1, 0.5], padY: 3 }).setDepth(31));
    // Itens para a próxima fase (escudo, ímã, vida extra), à esquerda, acima do painel.
    this.chosenItems = [];
    this.itemChips = [];
    this.itemBar = fixed(this.add.container(8, rowY).setDepth(31));
    const label = pixelText(this, 0, 0, t('map.items'), { size: 8, color: COLORS.white }).setOrigin(0, 0.5);
    this.itemBar.add(label);
    let ix = label.width + 6;
    for (const item of PRE_ITEMS) {
      const body = this.add.container(ix, 0);
      const price = pixelText(this, 18, 0, String(item.price), { size: 8, color: COLORS.yellow }).setOrigin(0, 0.5);
      const w = 18 + price.width + 12 + 4;
      const ring = this.add.rectangle(-3, 0, w, 15, COLORS.ink, 0.85).setOrigin(0, 0.5).setStrokeStyle(1, 0x566c86);
      body.add([ring, this.add.circle(6, 0, 5, item.color).setStrokeStyle(1, COLORS.white), pixelText(this, 6, 0, t(`power.${item.id}.icon`), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5), price, this.add.image(18 + price.width + 6, 0, 'coin', 0)]);
      // O fundo do selo recebe o toque (dentro de um container, o toque usa o scrollFactor
      // do próprio objeto: fixa também, senão erra quando o mapa rola).
      ring.setScrollFactor(0).setInteractive({ useHandCursor: true });
      onTap(ring, () => this.toggleItem(item.id));
      this.itemBar.add(body);
      this.itemChips.push({ id: item.id, ring, body });
      ix += w + 4;
    }
    // Botão "i": explica o que cada item faz.
    const info = this.add.container(ix + 7, 0);
    const infoRing = this.add.circle(0, 0, 7, COLORS.blue).setStrokeStyle(1, COLORS.white);
    info.add([infoRing, pixelText(this, 0, 1, 'i', { size: 8, color: COLORS.white, strokeThickness: 0 }).setOrigin(0.5)]);
    infoRing.setScrollFactor(0).setInteractive({ useHandCursor: true });
    onTap(infoRing, () => this.openItemInfo());
    this.tweens.add({ targets: info, scale: 1.12, duration: 600, yoyo: true, repeat: 2, delay: 800 });
    this.itemBar.add(info);
    ix += 18;
    // Lembrete: com itens, a fase não dá a estrela de tempo.
    this.itemNote = pixelText(this, ix + 2, 0, t('map.itemsNote'), { size: 8, color: COLORS.orange }).setOrigin(0, 0.5).setBackgroundColor('rgba(26,28,44,0.85)').setPadding(3, 2, 3, 2);
    this.itemBar.add(this.itemNote);
    // Barras e textos ficam parados enquanto o mapa rola.
    ui.forEach((o) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0));

    const kb = this.input.keyboard;
    // Com a janela de itens aberta, as teclas só a fecham.
    const on = (key: string, fn: () => void) =>
      kb?.on(`keydown-${key}`, () => {
        if (this.itemInfo) {
          if (['ESC', 'ENTER', 'SPACE', 'I'].includes(key)) this.closeItemInfo();
          return;
        }
        fn();
      });
    on('I', () => this.openItemInfo());
    on('LEFT', () => this.select(this.index - 1));
    on('A', () => this.select(this.index - 1));
    on('RIGHT', () => this.select(this.index + 1));
    on('D', () => this.select(this.index + 1));
    on('UP', () => this.switchWorld(1));
    on('W', () => this.switchWorld(1));
    on('DOWN', () => this.switchWorld(-1));
    on('S', () => this.switchWorld(-1));
    on('H', () => this.toggleHard());
    on('N', () => this.goPending());
    on('ONE', () => this.toggleItem('shield'));
    on('TWO', () => this.toggleItem('magnet'));
    on('THREE', () => this.toggleItem('life'));
    on('ENTER', () => this.play());
    on('SPACE', () => this.play());
    on('ESC', () => this.back());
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

  private blob(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, color: number, seed: number, alpha = 1): void {
    const points: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const wobble = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2);
      points.push(new Phaser.Math.Vector2(Math.round(cx + Math.cos(a) * rx * wobble), Math.round(cy + Math.sin(a) * ry * wobble)));
    }
    g.fillStyle(color, alpha);
    g.fillPoints(points, true);
  }

  /** Água rasa, espuma e sombra de penhasco embaixo de cada ilha (dá volume ao mapa). */
  private drawShores(g: Phaser.GameObjects.Graphics): void {
    const islands: [number, number, number, number, number, number][] = [
      [90, 140, 84, 66, 1, 0x8b5a3c],
      [250, 114, 74, 56, 2, 0x94b0c2],
      [404, 128, 70, 82, 3, 0x1a1c2c],
      [556, 136, 68, 78, 6, 0x1a1c2c],
      [712, 142, 66, 70, 4, 0x1a1c2c],
      [868, 140, 64, 70, 5, 0x5e3a28],
      [1028, 140, 64, 70, 3, 0x1a1c2c],
      [1188, 140, 64, 70, 2, 0x8b5a3c],
      [1348, 140, 64, 70, 4, 0x1a1c2c],
      [1508, 140, 64, 70, 6, 0x8b5a3c],
    ];
    for (const [cx, cy, rx, ry, seed] of islands) {
      this.blob(g, cx, cy + 4, rx + 14, ry + 12, 0x73eff7, seed, 0.18);
      this.blob(g, cx, cy + 2, rx + 7, ry + 6, 0x41a6f6, seed, 0.45);
    }
    for (const [cx, cy, rx, ry, seed, cliff] of islands) this.blob(g, cx, cy + 6, rx, ry, cliff, seed);
    // Espuma: tracinhos brancos que piscam na beira de cada ilha.
    for (const [cx, cy, rx, ry, seed] of islands) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + seed;
        const wobble = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2);
        const foam = this.add.rectangle(cx + Math.cos(a) * (rx + 5) * wobble, cy + 4 + Math.sin(a) * (ry + 4) * wobble, 4, 1, 0xf4f4f4, 0.8);
        this.tweens.add({ targets: foam, alpha: 0.15, duration: 900 + (i % 4) * 250, yoyo: true, repeat: -1, delay: i * 120 });
      }
    }
  }

  /**
   * Vale Vulcânico: ilha de rocha escura com camadas, vulcão sombreado com cratera
   * brilhando, lava escorrendo pela encosta até um lago de lava, espinhos de obsidiana,
   * brasas subindo e fumaça.
   */
  private drawVolcanoIsland(g: Phaser.GameObjects.Graphics): void {
    this.blob(g, 556, 136, 68, 78, 0x1a1c2c, 6);
    this.blob(g, 556, 136, 61, 71, 0x3d2418, 6);
    this.blob(g, 552, 146, 52, 56, 0x5e3a28, 7);
    this.blob(g, 540, 170, 30, 18, 0x8b5a3c, 9);
    // Manchas de cinza
    for (const [x, y, w] of [[574, 186, 16], [520, 132, 12], [566, 150, 10]] as const) g.fillStyle(0x566c86, 0.5).fillEllipse(x, y, w, 5);
    // Lago de lava com brilho pulsando
    g.fillStyle(0x1a1c2c).fillEllipse(522, 112, 34, 18);
    g.fillStyle(0xb13e53).fillEllipse(522, 112, 30, 14);
    g.fillStyle(0xef7d57).fillEllipse(522, 112, 22, 9);
    g.fillStyle(0xffcd75).fillEllipse(520, 111, 10, 4);
    const lakeGlow = this.add.ellipse(522, 112, 44, 24, 0xef7d57, 0.18);
    this.tweens.add({ targets: lakeGlow, alpha: 0.45, scale: 1.1, duration: 1000, yoyo: true, repeat: -1 });
    // Vulcão: lado iluminado, lado na sombra e cratera
    g.fillStyle(0x1a1c2c).fillTriangle(560, 124, 590, 70, 612, 124);
    g.fillStyle(0x566c86).fillTriangle(562, 123, 584, 80, 590, 123);
    g.fillStyle(0x333c57).fillTriangle(584, 80, 596, 80, 610, 123).fillTriangle(584, 80, 590, 123, 610, 123);
    g.fillStyle(0x94b0c2, 0.5).fillTriangle(566, 120, 582, 88, 576, 120);
    g.fillStyle(0x1a1c2c).fillRect(582, 76, 16, 6);
    g.fillStyle(0xb13e53).fillRect(583, 77, 14, 4);
    g.fillStyle(0xffcd75).fillRect(587, 77, 6, 2);
    const crater = this.add.ellipse(590, 76, 22, 10, 0xef7d57, 0.35);
    this.tweens.add({ targets: crater, alpha: 0.75, duration: 600, yoyo: true, repeat: -1 });
    // Rios de lava: da cratera pela encosta até o lago e até a praia
    const river = (pts: number[][]): void => {
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, y0] = pts[k];
        const [x1, y1] = pts[k + 1];
        for (let s = 0; s <= 1; s += 0.08) {
          const x = Math.round(x0 + (x1 - x0) * s);
          const y = Math.round(y0 + (y1 - y0) * s);
          g.fillStyle(0xb13e53).fillRect(x - 1, y, 4, 3);
          g.fillStyle(0xef7d57).fillRect(x, y, 2, 2);
        }
      }
      // Gotas de lava que descem pelo rio
      for (let d = 0; d < 3; d++) {
        const drop = this.add.rectangle(pts[0][0], pts[0][1], 2, 2, 0xffcd75);
        const path = new Phaser.Curves.Spline(pts.map(([x, y]) => new Phaser.Math.Vector2(x, y)));
        const state = { t: 0 };
        this.tweens.add({
          targets: state,
          t: 1,
          duration: 2600,
          delay: d * 860,
          repeat: -1,
          onUpdate: () => {
            const p = path.getPoint(state.t);
            drop.setPosition(Math.round(p.x), Math.round(p.y));
          },
        });
      }
    };
    river([[586, 82], [578, 98], [566, 106], [548, 108], [538, 112]]);
    river([[595, 82], [601, 100], [606, 118], [602, 134]]);
    // Rachaduras de lava brilhando no chão
    const cracks = this.add.graphics();
    for (const pts of [[[536, 132], [544, 138], [540, 146], [548, 152]], [[578, 140], [572, 148], [580, 156]], [[528, 188], [536, 184], [542, 190], [552, 186]], [[598, 160], [592, 168], [598, 176]]]) {
      for (let k = 0; k < pts.length - 1; k++) {
        cracks.lineStyle(3, 0x1a1c2c).lineBetween(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
        cracks.lineStyle(1, 0xef7d57).lineBetween(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
      }
    }
    this.tweens.add({ targets: cracks, alpha: 0.55, duration: 1100, yoyo: true, repeat: -1 });
    // Colunas de basalto
    for (const [x, h] of [[594, 14], [600, 18], [606, 12], [612, 9]] as const) {
      g.fillStyle(0x1a1c2c).fillRect(x - 3, 196 - h, 7, h);
      g.fillStyle(0x333c57).fillRect(x - 2, 197 - h, 5, h - 1);
      g.fillStyle(0x566c86).fillRect(x - 2, 197 - h, 5, 2);
    }
    // Espinhos de obsidiana
    for (const [x, y, h] of [[500, 126, 12], [606, 170, 10], [544, 92, 8], [616, 150, 9]] as const) {
      g.fillStyle(0x1a1c2c).fillTriangle(x - 5, y, x, y - h - 1, x + 5, y);
      g.fillStyle(0x5d275d).fillTriangle(x - 3, y, x, y - h, x + 3, y);
      g.fillStyle(0xd9a0ff, 0.6).fillRect(x - 1, y - h + 3, 1, 3);
    }
    // Brasas subindo do lago e fumaça saindo do vulcão
    for (let i = 0; i < 6; i++) {
      const ember = this.add.rectangle(512 + i * 4, 110, 1, 1, 0xffcd75);
      this.tweens.add({ targets: ember, y: 86, x: 508 + i * 5, alpha: 0, duration: 1400 + i * 120, repeat: -1, delay: i * 260 });
    }
    for (let i = 0; i < 5; i++) {
      const puff = this.add.circle(590, 72, 4, 0x566c86, 0.7);
      this.tweens.add({ targets: puff, y: 32, x: 596 + i * 4, radius: 10, alpha: 0, duration: 2600, repeat: -1, delay: i * 520 });
    }
  }

  /** Fortaleza Mecânica: ilha de metal com chaminés, engrenagens girando e a torre do Titã. */
  private drawFortressIsland(g: Phaser.GameObjects.Graphics): void {
    this.blob(g, 1028, 140, 64, 70, 0x1a1c2c, 3);
    this.blob(g, 1028, 140, 57, 63, 0x333c57, 3);
    this.blob(g, 1024, 150, 44, 46, 0x566c86, 4);
    // Placas de metal com rebites
    for (const [x, y] of [[1000, 128], [1046, 160], [1018, 196], [990, 160]] as const) {
      g.fillStyle(0x1a1c2c).fillRect(x - 9, y - 6, 18, 12);
      g.fillStyle(0x94b0c2).fillRect(x - 8, y - 5, 16, 10);
      g.fillStyle(0x566c86).fillRect(x - 7, y - 4, 1, 1).fillRect(x + 6, y - 4, 1, 1).fillRect(x - 7, y + 3, 1, 1).fillRect(x + 6, y + 3, 1, 1);
    }
    // Chaminés soltando fumaça
    for (const [x, y] of [[1002, 104], [1088, 156]] as const) {
      g.fillStyle(0x1a1c2c).fillRect(x - 4, y - 16, 9, 18);
      g.fillStyle(0xb13e53).fillRect(x - 3, y - 15, 7, 16);
      g.fillStyle(0xf4f4f4, 0.6).fillRect(x - 3, y - 11, 7, 2);
      for (let i = 0; i < 3; i++) {
        const puff = this.add.circle(x, y - 18, 3, 0x94b0c2, 0.7);
        this.tweens.add({ targets: puff, y: y - 44, x: x + 6, radius: 7, alpha: 0, duration: 2200, repeat: -1, delay: i * 730 });
      }
    }
    // Engrenagens girando
    for (const [x, y, r] of [[1040, 118, 8], [1080, 120, 6], [998, 182, 7]] as const) {
      const gear = this.add.container(x, y);
      const gg = this.add.graphics();
      gg.fillStyle(0x1a1c2c).fillCircle(0, 0, r + 1);
      gg.fillStyle(0xffcd75).fillCircle(0, 0, r);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        gg.fillStyle(0xef7d57).fillRect(Math.cos(a) * r - 2, Math.sin(a) * r - 2, 4, 4);
      }
      gg.fillStyle(0x333c57).fillCircle(0, 0, 2);
      gear.add(gg);
      this.tweens.add({ targets: gear, angle: x % 2 ? 360 : -360, duration: 4000, repeat: -1 });
    }
    // Torre do Titã perto da fase 35
    g.fillStyle(0x1a1c2c).fillRect(1050, 66, 22, 40);
    g.fillStyle(0x566c86).fillRect(1052, 68, 18, 38);
    g.fillStyle(0x333c57).fillRect(1060, 68, 10, 38);
    g.fillStyle(0xb13e53).fillRect(1056, 74, 10, 4);
    const lamp = this.add.circle(1061, 62, 3, 0xb13e53);
    this.tweens.add({ targets: lamp, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
  }

  /** Areias Douradas: ilha de dunas com pirâmide, oásis, cactos e a esfinge do escaravelho. */
  private drawDesertIsland(g: Phaser.GameObjects.Graphics): void {
    this.blob(g, 1188, 140, 64, 70, 0x8b5a3c, 2);
    this.blob(g, 1188, 140, 58, 64, 0xe8b07a, 2);
    this.blob(g, 1184, 150, 46, 48, 0xffcd75, 3);
    // Dunas (ondas mais escuras)
    g.fillStyle(0xe8b07a);
    for (const [x, y, w] of [[1160, 128, 30], [1200, 196, 34], [1150, 196, 24]] as const) g.fillEllipse(x, y, w, 7);
    // Pirâmide com sombra
    g.fillStyle(0x1a1c2c).fillTriangle(1144, 120, 1168, 86, 1192, 120);
    g.fillStyle(0xffcd75).fillTriangle(1146, 119, 1168, 88, 1168, 119);
    g.fillStyle(0xc99a5a).fillTriangle(1168, 88, 1168, 119, 1190, 119);
    g.fillStyle(0x1a1c2c).fillRect(1165, 112, 6, 7);
    // Oásis com palmeira
    g.fillStyle(0x1a1c2c).fillEllipse(1206, 112, 24, 12);
    g.fillStyle(0x41a6f6).fillEllipse(1206, 112, 20, 8);
    g.fillStyle(0x8b5a3c).fillRect(1214, 100, 2, 10);
    g.fillStyle(0x38b764).fillTriangle(1215, 100, 1207, 104, 1210, 98).fillTriangle(1215, 100, 1223, 104, 1220, 98);
    // Cactos
    for (const [x, y] of [[1146, 168], [1236, 166], [1186, 202]] as const) {
      g.fillStyle(0x1a1c2c).fillRect(x - 2, y - 11, 5, 12);
      g.fillStyle(0x38b764).fillRect(x - 1, y - 10, 3, 10).fillRect(x - 4, y - 7, 2, 4).fillRect(x + 3, y - 6, 2, 3);
    }
    // Esfinge do escaravelho perto da fase 40
    g.fillStyle(0x1a1c2c).fillRect(1206, 70, 26, 18);
    g.fillStyle(0xffcd75).fillRect(1207, 71, 24, 16);
    g.fillStyle(0xef7d57).fillRect(1209, 79, 20, 2);
    g.fillStyle(0x1a1c2c).fillRect(1212, 74, 3, 3).fillRect(1223, 74, 3, 3);
    // Areia voando
    for (let i = 0; i < 6; i++) {
      const grain = this.add.rectangle(1140 + i * 18, 150 + (i % 3) * 14, 2, 1, 0xffcd75);
      this.tweens.add({ targets: grain, x: grain.x + 24, alpha: 0, duration: 1600 + i * 200, repeat: -1, delay: i * 250 });
    }
  }

  private drawHauntedIsland(g: Phaser.GameObjects.Graphics): void {
    this.blob(g, 1348, 140, 64, 70, 0x1a1c2c, 4);
    this.blob(g, 1348, 140, 58, 64, 0x333c57, 4);
    this.blob(g, 1344, 150, 46, 48, 0x257179, 5);
    // Lua cheia atrás da mansão
    g.fillStyle(0xf4f4f4, 0.9).fillCircle(1392, 66, 9);
    g.fillStyle(0x94b0c2, 0.6).fillCircle(1395, 64, 2).fillCircle(1389, 69, 1.5);
    // Mansão com torre do relógio e janelas acesas
    g.fillStyle(0x1a1c2c).fillRect(1300, 90, 40, 30).fillTriangle(1298, 91, 1320, 72, 1342, 91);
    g.fillStyle(0x5d275d).fillRect(1302, 92, 36, 27);
    g.fillStyle(0x1a1c2c).fillRect(1326, 64, 12, 30).fillTriangle(1324, 65, 1332, 54, 1340, 65);
    g.fillStyle(0x333c57).fillRect(1328, 66, 8, 26);
    g.fillStyle(0xf4f4f4).fillCircle(1332, 72, 3);
    g.fillStyle(0x1a1c2c).fillRect(1332, 70, 1, 3).fillRect(1332, 72, 2, 1);
    g.fillStyle(0xffcd75);
    for (const [x, y] of [[1306, 98], [1316, 98], [1306, 108], [1316, 108]] as const) g.fillRect(x, y, 4, 5);
    g.fillStyle(0x1a1c2c).fillRect(1309, 112, 6, 7);
    // Árvores secas
    for (const [x, y] of [[1290, 164], [1394, 176], [1372, 120]] as const) {
      g.fillStyle(0x1a1c2c).fillRect(x - 1, y - 16, 3, 16).fillRect(x - 6, y - 14, 6, 2).fillRect(x + 2, y - 11, 6, 2).fillRect(x - 6, y - 16, 2, 3).fillRect(x + 6, y - 13, 2, 3);
    }
    // Lápides
    for (const [x, y] of [[1350, 120], [1360, 124], [1300, 140], [1318, 200]] as const) {
      g.fillStyle(0x1a1c2c).fillRoundedRect(x - 4, y - 8, 9, 9, { tl: 4, tr: 4, bl: 0, br: 0 });
      g.fillStyle(0x94b0c2).fillRoundedRect(x - 3, y - 7, 7, 8, { tl: 3, tr: 3, bl: 0, br: 0 });
    }
    // Névoa passando e fantasminha
    for (let i = 0; i < 4; i++) {
      const fog = this.add.ellipse(1310 + i * 22, 150 + (i % 2) * 30, 34, 8, 0xc2c3c7, 0.18);
      this.tweens.add({ targets: fog, x: fog.x + 20, alpha: 0.05, duration: 2400 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const ghost = this.add.image(1372, 160, 'wisp', 0).setAlpha(0.8);
    this.tweens.add({ targets: ghost, x: 1392, y: 154, alpha: 0.4, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private drawSweetsIsland(g: Phaser.GameObjects.Graphics): void {
    // Ilha de bolo: massa por baixo, cobertura rosa com gotas escorrendo.
    this.blob(g, 1508, 140, 64, 70, 0x8b5a3c, 6);
    this.blob(g, 1508, 140, 58, 64, 0xe8b07a, 6);
    this.blob(g, 1504, 146, 48, 52, 0xff9ecb, 7);
    g.fillStyle(0xff9ecb);
    for (const [x, y, h] of [[1460, 150, 10], [1474, 180, 8], [1550, 160, 12], [1530, 192, 7]] as const) g.fillRoundedRect(x - 3, y, 6, h, 3);
    // Granulado colorido
    const sprinkles = [0x73eff7, 0xa7f070, 0xffcd75, 0xf4f4f4, 0x41a6f6];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 12 + (i * 7) % 34;
      g.fillStyle(sprinkles[i % sprinkles.length]).fillRect(1504 + Math.cos(a) * r, 146 + Math.sin(a) * r * 0.9, 3, 1);
    }
    // Palácio de doces com torres de casquinha
    g.fillStyle(0x1a1c2c).fillRect(1472, 92, 30, 24);
    g.fillStyle(0xf4f4f4).fillRect(1473, 93, 28, 22);
    g.fillStyle(0xff9ecb).fillRect(1473, 93, 28, 4);
    for (const tx of [1468, 1500]) {
      g.fillStyle(0x1a1c2c).fillRect(tx, 82, 10, 34).fillTriangle(tx - 2, 83, tx + 5, 68, tx + 12, 83);
      g.fillStyle(0x73eff7).fillRect(tx + 1, 83, 8, 32);
      g.fillStyle(0xe8b07a).fillTriangle(tx, 82, tx + 5, 70, tx + 10, 82);
    }
    g.fillStyle(0x1a1c2c).fillRect(1484, 104, 6, 11);
    // Pirulitos espalhados
    for (const [x, y, c] of [[1548, 120, 0xa7f070], [1456, 176, 0x73eff7], [1528, 204, 0xffcd75]] as const) {
      g.fillStyle(0x1a1c2c).fillRect(x - 1, y - 2, 3, 12).fillCircle(x, y - 5, 6);
      g.fillStyle(0xf4f4f4).fillRect(x, y - 1, 1, 10);
      g.fillStyle(c).fillCircle(x, y - 5, 5);
      g.fillStyle(0xf4f4f4).fillCircle(x, y - 5, 2);
    }
    // Pudim no lugar do chefe
    this.add.image(1556, 82, 'boss-icon-pudding').setScale(1.5);
  }

  /** Ilha ainda desconhecida, coberta de névoa, com "?" e "Em breve": o próximo mundo chega numa atualização. */
  private drawMysteryIsland(cx: number, cy: number): void {
    const g = this.add.graphics();
    this.blob(g, cx, cy + 4, 70, 76, 0x73eff7, 7, 0.12);
    this.blob(g, cx, cy, 60, 66, 0x1a1c2c, 7, 0.55);
    this.blob(g, cx, cy, 52, 58, 0x333c57, 7, 0.55);
    for (let i = 0; i < 9; i++) {
      const fog = this.add.ellipse(cx - 60 + (i % 3) * 60, cy - 50 + Math.floor(i / 3) * 50, 70, 26, 0xf4f4f4, 0.22);
      this.tweens.add({ targets: fog, x: fog.x + 14, alpha: 0.08, duration: 2400 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const q = pixelText(this, cx, cy - 6, '?', { size: 28, color: COLORS.white, strokeThickness: 5 }).setOrigin(0.5).setAlpha(0.8);
    this.tweens.add({ targets: q, y: q.y - 4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    pixelText(this, cx, cy + 34, t('map.soon'), { size: 8, color: COLORS.yellow }).setOrigin(0.5);
  }

  /** Floresta Encantada: ilha verde cheia de árvores, lago, cogumelos e a Árvore Anciã no alto. */
  private drawForestIsland(g: Phaser.GameObjects.Graphics): void {
    this.blob(g, 868, 140, 64, 70, 0x1a1c2c, 5);
    this.blob(g, 868, 140, 57, 63, 0x257179, 5);
    this.blob(g, 864, 150, 44, 46, 0x38b764, 6);
    this.blob(g, 872, 166, 22, 12, 0xa7f070, 8);
    // Lago com vitórias-régias
    g.fillStyle(0x1a1c2c).fillEllipse(842, 112, 26, 14);
    g.fillStyle(0x41a6f6).fillEllipse(842, 112, 22, 10);
    g.fillStyle(0x38b764).fillCircle(838, 111, 2).fillCircle(846, 113, 2);
    g.fillStyle(0xd9a0ff).fillRect(845, 112, 1, 1);
    // Árvores em volta (longe das fases)
    const tree = (x: number, y: number, c: number, r = 6): void => {
      g.fillStyle(0x5e3a28).fillRect(x - 1, y - 2, 2, 5);
      g.fillStyle(0x1a1c2c).fillCircle(x, y - 5, r + 1);
      g.fillStyle(c).fillCircle(x, y - 5, r);
      g.fillStyle(0xa7f070, 0.6).fillCircle(x - 2, y - 7, 2);
    };
    for (const [x, y, c] of [[818, 132, 0x257179], [826, 150, 0x38b764], [872, 120, 0x257179], [890, 158, 0x38b764], [918, 168, 0x257179], [850, 196, 0x38b764], [904, 196, 0x257179], [830, 106, 0x38b764]] as const) tree(x, y, c);
    // Cogumelos azuis
    for (const [x, y] of [[862, 196], [922, 120]] as const) {
      g.fillStyle(0xf4f4f4).fillRect(x - 1, y - 4, 2, 4);
      g.fillStyle(0x1a1c2c).fillEllipse(x, y - 5, 10, 5);
      g.fillStyle(0x3b5dc9).fillEllipse(x, y - 5, 8, 4);
    }
    // Árvore Anciã, gigante, perto da fase 30
    g.fillStyle(0x1a1c2c).fillRect(892, 88, 16, 26);
    g.fillStyle(0x8b5a3c).fillRect(894, 88, 12, 26);
    g.fillStyle(0x5e3a28).fillRect(896, 96, 2, 14);
    g.fillStyle(0x1a1c2c).fillCircle(900, 78, 18).fillCircle(886, 84, 11).fillCircle(914, 84, 11);
    g.fillStyle(0x257179).fillCircle(900, 78, 17).fillCircle(886, 84, 10).fillCircle(914, 84, 10);
    g.fillStyle(0x38b764).fillCircle(897, 75, 13);
    g.fillStyle(0xa7f070).fillCircle(892, 70, 5);
    // Vaga-lumes piscando
    for (const [x, y] of [[836, 140], [878, 136], [912, 156], [856, 172], [884, 112]] as const) {
      const fly = this.add.rectangle(x, y, 2, 2, 0xa7f070);
      this.tweens.add({ targets: fly, alpha: 0.1, x: x + 4, y: y - 3, duration: 900 + x % 400, yoyo: true, repeat: -1 });
    }
  }

  /** Detalhes de cada mundo (desenhados longe das bolinhas das fases). */
  private decorateIslands(g: Phaser.GameObjects.Graphics): void {
    const tree = (x: number, y: number, c = 0x257179): void => {
      g.fillStyle(0x5e3a28).fillRect(x - 1, y - 2, 2, 5);
      g.fillStyle(0x1a1c2c).fillCircle(x, y - 5, 6);
      g.fillStyle(c).fillCircle(x, y - 5, 5);
      g.fillStyle(0xa7f070, 0.6).fillCircle(x - 2, y - 7, 2);
    };
    const palm = (x: number, y: number): void => {
      g.fillStyle(0x8b5a3c).fillRect(x, y - 10, 2, 10);
      g.fillStyle(0x38b764).fillTriangle(x + 1, y - 11, x - 7, y - 7, x - 4, y - 12).fillTriangle(x + 1, y - 11, x + 9, y - 7, x + 6, y - 12).fillTriangle(x + 1, y - 12, x - 2, y - 16, x + 4, y - 16);
    };
    const house = (x: number, y: number, roof: number): void => {
      g.fillStyle(0x1a1c2c).fillRect(x - 6, y - 7, 12, 8);
      g.fillStyle(0xf4f4f4).fillRect(x - 5, y - 6, 10, 6);
      g.fillStyle(roof).fillTriangle(x - 8, y - 6, x + 8, y - 6, x, y - 13);
      g.fillStyle(0x5e3a28).fillRect(x - 1, y - 4, 3, 4);
      g.fillStyle(0x73eff7).fillRect(x + 2, y - 5, 2, 2);
    };
    const pine = (x: number, y: number): void => {
      g.fillStyle(0x5e3a28).fillRect(x - 1, y - 2, 2, 3);
      g.fillStyle(0x1a1c2c).fillTriangle(x - 6, y - 1, x + 6, y - 1, x, y - 15);
      g.fillStyle(0x257179).fillTriangle(x - 5, y - 2, x + 5, y - 2, x, y - 14);
      g.fillStyle(0xf4f4f4).fillTriangle(x - 3, y - 8, x + 3, y - 8, x, y - 14);
    };
    const rock = (x: number, y: number, c = 0x566c86): void => {
      g.fillStyle(0x1a1c2c).fillEllipse(x, y, 10, 7);
      g.fillStyle(c).fillEllipse(x, y - 1, 8, 5);
    };
    const flowers = (x0: number, y0: number, n: number, seed: number): void => {
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i * 37 + seed * 11) % 30) - 15;
        const y = y0 + ((i * 23 + seed * 7) % 16) - 8;
        g.fillStyle([0xffcd75, 0xf4f4f4, 0xb13e53][i % 3]).fillRect(x, y, 1, 1);
      }
    };

    // Mundo 1: bosque, a vila e praia com coqueiros
    flowers(80, 150, 18, 1);
    flowers(48, 130, 12, 2);
    for (const [x, y] of [[40, 124], [56, 112], [86, 110], [100, 120], [74, 194], [20, 160]]) tree(x, y);
    tree(160, 150, 0x38b764);
    house(90, 140, 0xb13e53);
    house(104, 150, 0x3b5dc9);
    palm(24, 178);
    palm(150, 182);
    // Riozinho descendo da montanha
    g.fillStyle(0x41a6f6);
    for (let s = 0; s <= 1; s += 0.05) g.fillRect(Math.round(140 + 16 * s + Math.sin(s * 8) * 3), Math.round(114 + 52 * s), 3, 2);

    // Mundo 2: pinheiros nevados, cristais de gelo e nuvens fofas
    for (const [x, y] of [[232, 84], [270, 82], [206, 114], [298, 118], [248, 150]]) pine(x, y);
    g.fillStyle(0xc4cfdb).fillTriangle(262, 126, 266, 114, 270, 126);
    g.fillStyle(0x73eff7).fillTriangle(264, 126, 266, 118, 268, 126);
    for (const [x, y, s] of [[186, 146, 1], [312, 150, 1.2], [238, 172, 0.9], [196, 64, 0.8]]) {
      const cloud = this.add.container(x, y);
      for (const [dx, dy, r] of [[-7, 0, 5], [0, -3, 7], [8, 0, 5]]) cloud.add(this.add.circle(dx * s, dy * s, r * s, 0xf4f4f4, 0.95));
      this.tweens.add({ targets: cloud, x: x + 6, duration: 2600 + x * 3, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // Mundo 3: estrelas piscando, lua, cometa e satélite
    for (let i = 0; i < 16; i++) {
      const sx = 350 + ((i * 53) % 110);
      const sy = 64 + ((i * 37) % 130);
      if (NODES.some((n) => Math.abs(n.x - sx) < 14 && Math.abs(n.y - sy) < 14)) continue;
      const star = this.add.rectangle(sx, sy, 2, 2, 0xffcd75);
      this.tweens.add({ targets: star, alpha: 0.1, duration: 500 + (i % 5) * 200, yoyo: true, repeat: -1, delay: i * 90 });
    }
    g.fillStyle(0xf4f4f4).fillCircle(420, 96, 7);
    g.fillStyle(0x29366f).fillCircle(423, 94, 6);
    g.fillStyle(0x566c86).fillRect(356, 108, 8, 4);
    g.fillStyle(0x41a6f6).fillRect(350, 109, 5, 2).fillRect(365, 109, 5, 2);
    const comet = this.add.container(470, 60);
    comet.add([this.add.rectangle(-8, 0, 14, 1, 0x73eff7, 0.6), this.add.circle(0, 0, 2, 0xf4f4f4)]);
    comet.setAngle(150);
    this.tweens.add({ targets: comet, x: 440, y: 76, alpha: 0, duration: 1800, repeat: -1, repeatDelay: 2500 });

    // Mundo 4: rochas e árvores queimadas (o resto fica em drawVolcanoIsland)
    for (const [x, y] of [[578, 162], [548, 196], [506, 146]]) rock(x, y, 0x333c57);
    g.lineStyle(1, 0x1a1c2c);
    for (const [x, y] of [[552, 136], [588, 196], [526, 196]]) g.lineBetween(x, y, x, y - 9).lineBetween(x, y - 5, x - 3, y - 8).lineBetween(x, y - 6, x + 3, y - 9);

    // Mundo 5: entrada da caverna e brilhos nos cristais
    g.fillStyle(0x1a1c2c).fillEllipse(714, 128, 22, 14);
    g.fillStyle(0x73eff7, 0.25).fillEllipse(714, 130, 14, 8);
    for (const [x, y] of [[672, 108], [700, 90], [736, 110], [764, 92], [682, 162], [744, 170]]) {
      const spark = this.add.rectangle(x, y, 2, 2, 0xf4f4f4);
      this.tweens.add({ targets: spark, alpha: 0, scale: 2, duration: 700, yoyo: true, repeat: -1, delay: (x * 13) % 900 });
    }

    // Mar: barquinho indo e voltando e gaivotas
    const boat = this.add.container(170, 214);
    const bg = this.add.graphics();
    bg.fillStyle(0x8b5a3c).fillRect(-7, 0, 14, 3);
    bg.fillStyle(0xf4f4f4).fillTriangle(0, -1, 0, -10, 7, -1);
    boat.add(bg);
    this.tweens.add({ targets: boat, x: 330, duration: 9000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onYoyo: () => boat.setScale(-1, 1), onRepeat: () => boat.setScale(1, 1) });
    this.tweens.add({ targets: boat, y: 216, duration: 700, yoyo: true, repeat: -1 });
    for (const [x, y] of [[160, 40], [480, 44], [640, 36]]) {
      const gull = this.add.graphics();
      gull.lineStyle(1, 0xf4f4f4).lineBetween(-3, -1, 0, 1).lineBetween(0, 1, 3, -1);
      gull.setPosition(x, y);
      this.tweens.add({ targets: gull, x: x + 30, y: y + 6, duration: 4000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private drawIslands(): void {
    this.drawShores(this.add.graphics());
    const g = this.add.graphics();
    // Mundo 1: ilha verde com praia
    this.blob(g, 90, 140, 84, 66, 0xffcd75, 1);
    this.blob(g, 90, 138, 74, 56, 0x38b764, 1);
    this.blob(g, 80, 152, 44, 28, 0xa7f070, 4);
    g.fillStyle(0x1a1c2c).fillTriangle(108, 114, 131, 78, 154, 114);
    g.fillStyle(0x94b0c2).fillTriangle(110, 113, 131, 80, 131, 113);
    g.fillStyle(0x566c86).fillTriangle(131, 80, 131, 113, 152, 113);
    g.fillStyle(0xf4f4f4).fillTriangle(124, 91, 131, 80, 138, 91);
    // Mundo 2: ilhas flutuantes de nuvem e gelo
    this.blob(g, 250, 114, 74, 56, 0xc4cfdb, 2);
    this.blob(g, 250, 110, 66, 48, 0xf4f4f4, 2);
    this.blob(g, 236, 122, 34, 20, 0x73eff7, 5);
    g.fillStyle(0x1a1c2c).fillTriangle(280, 110, 296, 76, 312, 110);
    g.fillStyle(0x7b3f7b).fillTriangle(282, 109, 296, 78, 296, 109);
    g.fillStyle(0x5d275d).fillTriangle(296, 78, 296, 109, 310, 109);
    // Mundo 3: região espacial com planeta e estrelas
    this.blob(g, 404, 128, 70, 82, 0x1a1c2c, 3);
    this.blob(g, 404, 128, 62, 74, 0x29366f, 3);
    for (let i = 0; i < 30; i++) g.fillStyle(0xf4f4f4).fillRect(Phaser.Math.Between(346, 462), Phaser.Math.Between(58, 200), 1, 1);
    this.drawPlanet();
    this.drawMagmaLair();
    this.drawVolcanoIsland(g);
    this.decorateIslands(this.add.graphics());
    pixelText(this, 70, 50, worldName(1, WORLDS[0].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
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
    this.drawForestIsland(g);
    pixelText(this, 868, 214, worldName(6, WORLDS[5].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    this.drawFortressIsland(g);
    pixelText(this, 1028, 214, worldName(7, WORLDS[6].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    this.drawDesertIsland(g);
    this.drawHauntedIsland(g);
    this.drawSweetsIsland(g);
    pixelText(this, 1508, 214, worldName(10, WORLDS[9].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    pixelText(this, 1348, 214, worldName(9, WORLDS[8].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    pixelText(this, 1188, 214, worldName(8, WORLDS[7].name), { size: 8, color: COLORS.white }).setOrigin(0.5);
    this.drawMysteryIsland(MYSTERY.x, MYSTERY.y);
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
    onTap(planet, () => {
      if (!this.dragged) this.openSecret(planet);
    });
  }

  /**
   * Chefe opcional do Vale Vulcânico: depois de vencer a fase 20, a Salamandra de Magma
   * aparece nadando no lago de lava. Tocar nela (ou apertar V) abre a luta.
   */
  private drawMagmaLair(): void {
    const save = saveManager.get();
    if (save.bestTimes[VOLCANO_BOSS.afterLevel] === undefined) return;
    const beaten = save.storySeen.includes(`secret-cleared:${VOLCANO_BOSS.id}`);
    const lair = this.add.container(MAGMA_LAIR.x, MAGMA_LAIR.y).setDepth(9);
    // Ondinhas na lava em volta da cabeça.
    const ripple = this.add.ellipse(0, 3, 18, 5).setStrokeStyle(1, COLORS.yellow, 0.8);
    this.tweens.add({ targets: ripple, scaleX: 1.6, scaleY: 1.6, alpha: 0, duration: 1100, repeat: -1 });
    const head = this.add.image(0, -1, 'boss-icon-magma');
    this.tweens.add({ targets: head, y: -4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    lair.add([ripple, head]);
    if (!beaten) {
      // Balãozinho com "!" enquanto ela não for vencida.
      const bubble = this.add.container(9, -13);
      bubble.add(this.add.circle(0, 0, 5, COLORS.ink));
      bubble.add(this.add.circle(0, 0, 4, COLORS.white));
      bubble.add(pixelText(this, 0, 0, '!', { size: 8, color: COLORS.red, strokeThickness: 0 }).setOrigin(0.5).setScale(0.75));
      this.tweens.add({ targets: bubble, scale: 1.2, duration: 500, yoyo: true, repeat: -1 });
      lair.add(bubble);
      if (!save.storySeen.includes('magma-hint')) {
        saveManager.markStory('magma-hint');
        this.time.delayedCall(700, () => {
          const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
          toast?.notify?.(t('map.magma'), t('map.magmaTap'), 'boss-icon-magma');
        });
      }
    }
    lair.setSize(30, 26).setInteractive({ useHandCursor: true });
    onTap(lair, () => {
      if (!this.dragged) this.openMagma();
    });
    this.input.keyboard?.on('keydown-V', () => !this.itemInfo && this.openMagma());
    this.magmaLair = lair;
  }

  private openMagma(): void {
    const lair = this.magmaLair;
    if (this.starting || !lair) return;
    this.starting = true;
    sfx.unlock();
    sfx.play('confirm');
    const ring = this.add.circle(MAGMA_LAIR.x, MAGMA_LAIR.y, 6, COLORS.orange, 0).setStrokeStyle(2, COLORS.yellow).setDepth(40);
    this.tweens.add({ targets: ring, radius: 50, alpha: 0, duration: 600 });
    this.tweens.add({ targets: lair, scale: 1.6, duration: 500, ease: 'Back.easeIn' });
    this.time.delayedCall(400, () => this.scene.start('Level', { levelIndex: 0, custom: VOLCANO_BOSS.level, secret: VOLCANO_BOSS.id }));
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

  /** Arrastar para os lados (fora das barras de cima e de baixo) rola o mapa. */
  private setupDrag(): void {
    const cam = this.cameras.main;
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const p = screenPoint(pointer);
      this.dragged = false;
      if (this.itemInfo || p.y < 40 || p.y > GAME_HEIGHT - 48) return;
      this.drag = { x: p.x, scroll: cam.scrollX };
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.drag || !pointer.isDown) return;
      const dx = screenPoint(pointer).x - this.drag.x;
      // Um pequeno tremor do dedo não conta como arraste (senão tocar na fase falharia).
      if (!this.dragged && Math.abs(dx) < 6) return;
      if (!this.dragged) this.tweens.killTweensOf(cam);
      this.dragged = true;
      cam.scrollX = Phaser.Math.Clamp(this.drag.scroll - dx, 0, Math.max(0, MAP_W - GAME_WIDTH));
    });
    this.input.on('pointerup', () => {
      this.drag = null;
      // O "pointerup" das fases roda antes: só depois esquecemos que houve arraste.
      this.time.delayedCall(0, () => (this.dragged = false));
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
    const unlocked = isLevelUnlocked(i, playableCount());
    const cleared = save.bestTimes[i] !== undefined;
    const boss = !!LEVELS[i].boss;
    const c = this.add.container(x, y).setDepth(10);
    const fill = !unlocked ? COLORS.darkGray : cleared ? COLORS.green : COLORS.yellow;
    const r = boss ? 11 : 9;
    c.add(this.add.circle(0, 2, r, COLORS.ink));
    c.add(this.add.circle(0, 0, r, fill).setStrokeStyle(2, COLORS.ink));
    if (unlocked) c.add(pixelText(this, 0, 1, String(i + 1), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5));
    else c.add(this.add.image(0, 0, 'lock'));
    // Concluída no modo difícil: marquinha vermelha no canto.
    if (save.hard.levels.includes(i)) {
      c.add(this.add.circle(-r + 1, -r + 1, 3.5, COLORS.ink));
      c.add(this.add.circle(-r + 1, -r + 1, 2.5, COLORS.red));
    }
    // Três estrelinhas embaixo da bolinha (cheias as já ganhas).
    if (unlocked) {
      const mask = save.stars.levels[i] ?? 0;
      STAR_BITS.forEach((bit, k) => c.add(this.add.image((k - 1) * 6, r + 5, 'star-mini', mask & bit ? 0 : 1)));
    }
    // Rosto do chefe desenhado no tamanho certo (encolher o sprite grande deixava ele borrado).
    if (boss && unlocked) c.add(this.add.image(0, -r - 8, `boss-icon-${LEVELS[i].boss}`));
    c.setSize(r * 2 + 10, r * 2 + 10).setInteractive({ useHandCursor: true });
    // Solta o dedo/mouse em cima da fase para escolher (se não foi um arraste do mapa).
    onTap(c, () => {
      if (this.dragged) return;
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
    const unlocked = playableCount();
    // Vai para a última fase liberada daquele mundo (ou a primeira, se nenhuma).
    const last = Math.min(target.firstLevel + LEVELS_PER_WORLD - 1, Math.max(target.firstLevel, unlocked - 1));
    this.select(last);
  }

  private refresh(animate: boolean): void {
    const save = saveManager.get();
    const level = LEVELS[this.index];
    const world = worldOfLevel(this.index);
    const unlocked = isLevelUnlocked(this.index, playableCount());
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
    const pending = this.pendingTarget();
    this.pendingBtn.setVisible(pending !== null);
    if (pending !== null) this.pendingBtn.setLabel(t(save.bestTimes[pending] === undefined ? 'map.pending' : 'map.pendingStars'));
    this.paintItems();

    this.title.setText(t('map.world', { n: world.id, name: worldName(world.id, world.name).toUpperCase() }));
    if (!unlocked) {
      this.info.setText(`${t('map.level', { n: level.id, name: levelName(level) })}\n${t('map.locked')}`).setColor(hex(COLORS.gray));
      this.hint.setLabel(t('map.lockedTag')).setVariant('danger');
      return;
    }
    const best = save.bestTimes[this.index];
    const extras = [best !== undefined ? t('map.best', { time: formatTime(best) }) : t('map.notCleared')];
    // Tempo-alvo da estrela de tempo, enquanto ela não foi ganha.
    if (level.par > 0 && !((save.stars.levels[this.index] ?? 0) & STAR_TIME)) extras.push(t('map.target', { time: formatTime(level.par) }));
    if (level.ability) extras.push(t('map.orb', { name: abilityText(level.ability, 'name', ABILITIES[level.ability].name) }));
    if (level.boss) extras.push(t('map.boss'));
    // As estrelas já aparecem sob a bolinha: são as primeiras a sair se a linha não couber.
    if (best !== undefined) extras.push(t('map.starsLine', { n: countStars(save.stars.levels[this.index] ?? 0) }));
    // Na tela estreita (480) a linha de detalhes não pode passar por baixo dos botões:
    // aperta o separador e, se ainda não couber, tira primeiro o "ainda não concluída".
    const head = t('map.level', { n: level.id, name: levelName(level) });
    const room = this.backBtn.getBounds().left - 6;
    const fits = (): boolean => this.info.getBounds().right <= room;
    this.info.setText(`${head}\n${extras.join('  ·  ')}`).setColor(hex(COLORS.white));
    if (!fits()) this.info.setText(`${head}\n${extras.join(' · ')}`);
    // Ainda não coube: tira itens do fim (orbe/chefe já aparecem no mapa) até caber.
    while (!fits() && extras.length > 1) {
      extras.pop();
      this.info.setText(`${head}\n${extras.join(' · ')}`);
    }
    this.hint.setLabel(t('map.playButton')).setVariant('primary');
  }

  /** Itens só nas fases da história liberadas, fora do modo difícil. */
  /** Janela com a explicação de cada item (fecha no botão, tocando fora ou com Esc). */
  private openItemInfo(): void {
    if (this.itemInfo || this.starting) return;
    sfx.play('select');
    const W = Math.min(390, GAME_WIDTH - 24);
    const box = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(60).setScrollFactor(0);
    const shade = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.6).setScrollFactor(0).setInteractive();
    box.add(shade);
    const parts: Phaser.GameObjects.GameObject[] = [];
    const title = pixelText(this, 0, 0, t('map.itemInfo.title'), { size: 10, color: COLORS.yellow }).setOrigin(0.5, 0);
    parts.push(title);
    let y = title.height + 8;
    const textX = -W / 2 + 30;
    for (const item of PRE_ITEMS) {
      const icon = this.add.circle(-W / 2 + 16, y + 6, 7, item.color).setStrokeStyle(1, COLORS.white);
      const letter = pixelText(this, -W / 2 + 16, y + 7, t(`power.${item.id}.icon`), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5);
      const name = pixelText(this, textX, y, `${t(`power.${item.id}.name`)} · ${item.price}`, { size: 8, color: COLORS.cyan });
      const coin = this.add.image(textX + name.width + 6, y + 4, 'coin', 0);
      const desc = pixelText(this, textX, y + name.height + 3, t(`map.itemInfo.${item.id}`), { size: 8, color: COLORS.white, wrap: W - 40 }).setLineSpacing(2);
      parts.push(icon, letter, name, coin, desc);
      y = desc.y + desc.height + 6;
    }
    const note = pixelText(this, 0, y, t('map.itemInfo.note'), { size: 8, color: COLORS.orange, align: 'center', wrap: W - 20 }).setOrigin(0.5, 0).setLineSpacing(2);
    parts.push(note);
    y = note.y + note.height + 8;
    const close = new PixelButton(this, 0, y + 9, t('map.itemInfo.close'), () => this.closeItemInfo(), { variant: 'primary', size: 8, padY: 3 });
    y += 22;
    // Painel em volta (altura medida pelo conteúdo) e tudo centralizado na tela.
    const panel = this.add.rectangle(0, 0, W, y + 16, COLORS.ink, 0.97).setOrigin(0.5, 0).setStrokeStyle(2, COLORS.yellow).setScrollFactor(0).setInteractive();
    const inner = this.add.container(0, -(y + 16) / 2);
    inner.add(panel);
    const content = this.add.container(0, 8);
    content.add(parts);
    inner.add([content, close]);
    close.setY(8 + y - 13);
    box.add(inner);
    box.each((o: Phaser.GameObjects.GameObject) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor?.(0));
    close.each((o: Phaser.GameObjects.GameObject) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor?.(0));
    close.setScrollFactor(0);
    onTap(shade, () => this.closeItemInfo());
    box.setScale(0.8).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 160, ease: 'Back.easeOut' });
    this.itemInfo = box;
  }

  private closeItemInfo(): void {
    const box = this.itemInfo;
    if (!box) return;
    this.itemInfo = null;
    sfx.play('select');
    this.tweens.add({ targets: box, alpha: 0, scale: 0.9, duration: 120, onComplete: () => box.destroy() });
  }

  private itemsAvailable(): boolean {
    return isLevelUnlocked(this.index, playableCount()) && !saveManager.get().hard.on;
  }

  private toggleItem(id: PreItemId): void {
    if (this.starting || !this.itemsAvailable()) return;
    const before = this.chosenItems.length;
    const had = this.chosenItems.includes(id);
    this.chosenItems = togglePreItem(this.chosenItems, id, saveManager.get().wallet);
    if (!had && this.chosenItems.length === before) {
      // Sem moedas para mais este item.
      sfx.play('hurt');
      this.cameras.main.shake(80, 0.003);
      return;
    }
    sfx.play(had ? 'select' : 'confirm');
    this.paintItems();
  }

  private paintItems(): void {
    const show = this.itemsAvailable();
    this.itemBar.setVisible(show);
    if (!show) return;
    const wallet = saveManager.get().wallet;
    const cost = preItemsCost(this.chosenItems);
    for (const c of this.itemChips) {
      const on = this.chosenItems.includes(c.id);
      const price = PRE_ITEMS.find((p) => p.id === c.id)!.price;
      const affordable = on || cost + price <= wallet;
      c.ring.setFillStyle(on ? 0x257179 : COLORS.ink, 0.88).setStrokeStyle(on ? 2 : 1, on ? COLORS.yellow : 0x566c86);
      c.body.setAlpha(affordable ? 1 : 0.45);
    }
    // Só aparece se couber antes do botão "Próxima pendente".
    const room = this.pendingBtn?.visible ? this.pendingBtn.getBounds().left - 6 : GAME_WIDTH - 6;
    this.itemNote.setVisible(cost > 0 && this.itemBar.x + this.itemNote.x + this.itemNote.width <= room);
  }

  private pendingTarget(): number | null {
    const save = saveManager.get();
    return nextPendingLevel(this.index, Math.min(playableCount(), LEVELS.length), (i) => save.bestTimes[i] !== undefined, (i) => countStars(save.stars.levels[i] ?? 0));
  }

  /** Pula para a próxima fase pendente (o mapa rola até ela, se for de outro mundo). */
  private goPending(): void {
    const target = this.pendingTarget();
    if (target === null || this.starting) return;
    this.select(target);
  }

  private toggleHard(): void {
    if (!this.hardBtn) return;
    const on = !saveManager.get().hard.on;
    saveManager.setHard(on);
    sfx.play(on ? 'confirm' : 'select');
    if (on) {
      this.cameras.main.shake(140, 0.004);
      const toast = this.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
      toast?.notify?.(t('map.hard.on'), t('map.hard.toast'), 'heart');
    }
    this.paintHard();
    // Modo difícil não tem itens.
    if (on) this.chosenItems = [];
    this.paintItems();
  }

  private paintHard(): void {
    const on = saveManager.get().hard.on;
    this.hardBtn?.setLabel(on ? t('map.hard.on') : t('map.hard.off')).setVariant(on ? 'danger' : 'secondary');
  }

  private play(): void {
    if (this.starting) return;
    if (!isLevelUnlocked(this.index, playableCount())) {
      sfx.play('hurt');
      this.cameras.main.shake(120, 0.005);
      return;
    }
    this.starting = true;
    sfx.unlock();
    sfx.play('confirm');
    this.cameras.main.fadeOut(300, 26, 28, 44);
    // Paga os itens escolhidos agora (se a carteira mudou e não der, joga sem eles).
    const items = this.itemsAvailable() && this.chosenItems.length && saveManager.spendCoins(preItemsCost(this.chosenItems)) ? [...this.chosenItems] : undefined;
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Level', { levelIndex: this.index, items }));
  }

  private back(): void {
    sfx.play('select');
    this.scene.start('Hub');
  }
}

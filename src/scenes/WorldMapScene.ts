import Phaser from 'phaser';
import { screenPoint } from '../gfx/renderScale';
import { t } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { LEVELS, LEVELS_PER_WORLD, MAIN_LEVELS, WORLDS, worldOfLevel } from '../levels';
import { ABILITIES } from '../logic/abilities';
import { isLevelUnlocked, nextPendingLevel } from '../logic/progress';
import { createMapArt } from '../gfx/mapArt';
import { ISLANDS } from './mapIslands';
import { elevationAt, paintIsland } from '../gfx/islandPainter';
import { PRE_ITEMS, type PreItemId, preItemsCost, togglePreItem } from '../logic/preItems';
import { findSkin } from '../logic/shop';
import { formatScore, formatTime } from '../logic/score';
import { saveManager } from '../systems/saveManager';
import { announceStarRewards } from '../systems/starRewards';
import { STAR_BITS, STAR_TIME, countStars, totalStars } from '../logic/stars';
import { hardUnlocked } from '../logic/hardMode';
import { playableCount } from '../systems/devMode';
import { pixelText, upperText } from '../ui/text';
import { onTap } from '../ui/tap';
import { addEventFx } from '../gfx/eventFx';
import { currentEvent } from '../systems/events';
import { PixelButton } from '../ui/Button';
import { abilityText, levelName, worldName } from '../i18n/data';
import { VOLCANO_BOSS } from '../story/secretBosses';
import { BONUS_LEVELS, bonusCleared, bonusOpen } from '../story/bonusLevels';

/** Posição de cada fase no mapa (pixels da tela). */
/**
 * Posição de cada fase no mapa. Em cada ilha as 5 fases formam um caminho em "S" com espaço
 * parecido entre elas, do pé da ilha até o chefe, no marco do mundo (montanha, vulcão, torre...).
 */
const NODES: { x: number; y: number }[] = [
  // Mundo 1: Terras de Pix
  { x: 34, y: 176 },
  { x: 64, y: 186 },
  { x: 96, y: 174 },
  { x: 112, y: 140 },
  { x: 131, y: 100 },
  // Mundo 2: Arquipélago Celeste
  { x: 202, y: 122 },
  { x: 226, y: 146 },
  { x: 258, y: 150 },
  { x: 274, y: 120 },
  { x: 296, y: 96 },
  // Mundo 3: Fronteira Estelar
  { x: 368, y: 172 },
  { x: 398, y: 182 },
  { x: 422, y: 156 },
  { x: 414, y: 122 },
  { x: 440, y: 86 },
  // Mundo 4: Vale Vulcânico
  { x: 514, y: 180 },
  { x: 544, y: 188 },
  { x: 574, y: 172 },
  { x: 582, y: 138 },
  { x: 590, y: 100 },
  // Mundo 5: Abismo de Cristal
  { x: 676, y: 180 },
  { x: 706, y: 188 },
  { x: 736, y: 170 },
  { x: 734, y: 138 },
  { x: 752, y: 98 },
  // Mundo 6: Floresta Encantada
  { x: 832, y: 182 },
  { x: 864, y: 184 },
  { x: 892, y: 166 },
  { x: 876, y: 134 },
  { x: 900, y: 98 },
  // Mundo 7: Fortaleza Mecânica
  { x: 992, y: 182 },
  { x: 1024, y: 184 },
  { x: 1052, y: 166 },
  { x: 1036, y: 134 },
  { x: 1060, y: 96 },
  // Mundo 8: Areias Douradas
  { x: 1152, y: 182 },
  { x: 1184, y: 184 },
  { x: 1212, y: 166 },
  { x: 1196, y: 134 },
  { x: 1218, y: 96 },
  // Mundo 9: Vale Assombrado
  { x: 1312, y: 182 },
  { x: 1344, y: 184 },
  { x: 1372, y: 166 },
  { x: 1356, y: 134 },
  { x: 1378, y: 96 },
  // Mundo 10: Reino Doce
  { x: 1472, y: 182 },
  { x: 1504, y: 184 },
  { x: 1532, y: 166 },
  { x: 1516, y: 134 },
  { x: 1538, y: 96 },
  // Mundo 11: Ilha da Névoa
  { x: 1632, y: 182 },
  { x: 1664, y: 184 },
  { x: 1692, y: 166 },
  { x: 1676, y: 134 },
  { x: 1698, y: 96 },
];

/** Estilo da trilha de cada mundo: borda, chão e detalhe a cada `every` pixels. */
const TRAILS: { edge: number; fill: number; dot: number; every: number; dotW: number }[] = [
  { edge: 0x8b5a3c, fill: 0xe8b07a, dot: 0xffe2a0, every: 5, dotW: 1 },
  { edge: 0x94b0c2, fill: 0xe4ecf2, dot: 0xc4cfdb, every: 4, dotW: 2 },
  { edge: 0x29366f, fill: 0x41a6f6, dot: 0xffcd75, every: 5, dotW: 1 },
  { edge: 0x1a1c2c, fill: 0x566c86, dot: 0xef7d57, every: 6, dotW: 1 },
  { edge: 0x3d1f45, fill: 0xd9a0ff, dot: 0x73eff7, every: 5, dotW: 1 },
  { edge: 0x5e3a28, fill: 0xc99a5a, dot: 0xa7f070, every: 6, dotW: 1 },
  { edge: 0x1a1c2c, fill: 0xc4cfdb, dot: 0x566c86, every: 4, dotW: 1 },
  { edge: 0xc99a5a, fill: 0xfff0c0, dot: 0xe8b07a, every: 5, dotW: 2 },
  { edge: 0x1a1c2c, fill: 0x94b0c2, dot: 0x566c86, every: 3, dotW: 1 },
  { edge: 0xe07bb0, fill: 0xf4f4f4, dot: 0xb13e53, every: 3, dotW: 2 },
  { edge: 0x5e5384, fill: 0xc9bde6, dot: 0x8f80b8, every: 4, dotW: 1 },
];

/** Largura total do mapa (a câmera rola para mostrar o Mundo 4). */
/** Ilha misteriosa "em breve" depois do último mundo (espaço para as próximas atualizações). */
const MYSTERY = { x: 1824, y: 140 };

const MAP_W = 1900;
/** Planeta anelado: esconde a fase secreta (só abre clicando ou tocando nele). */
const PLANET = { x: 372, y: 82 };
/** Lago de lava do Vale Vulcânico: toca da Salamandra de Magma (chefe opcional). */
const MAGMA_LAIR = { x: 522, y: 110 };

/** Mapa de seleção de mundos e fases. */
/** As duas fases ficam no mesmo mundo (o caminho a pé liga só fases da mesma ilha). */
function sameWorld(a: number, b: number): boolean {
  return a >= 0 && b < LEVELS.length && worldOfLevel(a).id === worldOfLevel(b).id;
}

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
  /** O Pix está andando de uma fase para a outra (teclas esperam). */
  private walking = false;
  private magmaLair: Phaser.GameObjects.Container | null = null;
  private bonusBubbles = new Map<string, Phaser.GameObjects.Container>();
  /** Decorações das ilhas (usado para conferir que nenhuma fica embaixo de uma fase). */
  decorImages: Phaser.GameObjects.Image[] = [];
  private itemInfo: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('WorldMap');
  }

  create(data: { world?: number; walkFrom?: number } = {}): void {
    // Saves de antes das estrelas podem já ter prêmios alcançados.
    announceStarRewards(this);
    const save = saveManager.get();
    this.nodes = [];
    this.starting = false;
    this.magmaLair = null;
    this.bonusBubbles = new Map();
    this.itemInfo = null;
    // Modo desenvolvedor: todas as fases abrem (sem mudar o progresso salvo).
    const playable = playableCount();
    this.index = Math.min(save.unlockedLevels - 1, LEVELS.length - 1);
    if (data.world !== undefined && WORLDS[data.world]) {
      // Vindo de um portal da vila: começa na última fase liberada daquele mundo.
      const w = WORLDS[data.world];
      this.index = Math.max(w.firstLevel, Math.min(w.firstLevel + LEVELS_PER_WORLD - 1, playable - 1));
    }
    // Vindo de uma fase vencida: o Pix sai dela e anda pelo caminho até a próxima.
    const from = data.walkFrom;
    const walk = from !== undefined && sameWorld(from, from + 1) && isLevelUnlocked(from + 1, playable) ? from : null;
    if (walk !== null) this.index = walk + 1;
    this.walking = walk !== null;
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
    const startNode = NODES[walk ?? this.index];
    this.pix = this.add.sprite(startNode.x, startNode.y - 14, key, 0).setDepth(20);
    this.pix.play(`${key}-idle`);
    this.cameras.main.setBounds(0, 0, MAP_W, GAME_HEIGHT);
    this.cameras.main.setScroll(this.cameraXFor(startNode.x), 0);
    if (walk !== null) this.time.delayedCall(450, () => this.walkTo(walk, key));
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
    if (hardUnlocked(save.bestTimes, MAIN_LEVELS)) {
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
      body.add([ring, this.add.image(6, 0, `preitem-${item.id}`), price, this.add.image(18 + price.width + 6, 0, 'coin', 0)]);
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

  /** Uma decoração (pixel art) apoiada no chão, com sombra suave embaixo. */
  private deco(list: [string, number, number, boolean?][], key: string, x: number, y: number, shadow = true): void {
    list.push([key, x, this.lift(x, y), shadow]);
  }

  /** Posição na tela de um ponto do chão (sobe junto com as montanhas pintadas). */
  private lift(x: number, y: number): number {
    const spec = ISLANDS.find((s) => Math.abs(x - s.cx) < s.rx * 1.3 && Math.abs(y - s.cy) < s.ry * 1.3);
    return spec ? y - elevationAt(spec, x, y) : y;
  }

  /** Pontos das trilhas dentro das ilhas (as decorações desviam delas). */
  private trailPoints(): Phaser.Math.Vector2[] {
    const out: Phaser.Math.Vector2[] = [];
    for (let w = 0; w * 5 < NODES.length; w++) {
      const pts = NODES.slice(w * 5, w * 5 + 5);
      const curve = new Phaser.Curves.Spline(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y)));
      out.push(...curve.getSpacedPoints(Math.ceil(curve.getLength() / 3)));
    }
    return out;
  }

  /**
   * Desenha as decorações de baixo para cima (as mais embaixo na tela ficam na frente). Cada
   * uma desvia das fases e das trilhas, tentando posições próximas; se não couber, fica de fora.
   * Os marcos dos chefes (torre do Titã, Árvore Anciã) ficam de propósito atrás da fase.
   */
  private placeDecor(list: [string, number, number, boolean?][]): Phaser.GameObjects.Image[] {
    const trail = this.trailPoints();
    const landmarks = ['map-tower', 'map-elder'];
    const offsets = [[0, 0], [-6, 0], [6, 0], [0, -5], [0, 5], [-12, 0], [12, 0], [-8, -6], [8, -6], [-8, 6], [8, 6], [-18, 0], [18, 0], [-14, -10], [14, -10], [-14, 10], [14, 10], [0, -12], [0, 12]];
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const free = (x: number, y: number, w: number, h: number): boolean => {
      const left = x - w / 2;
      const top = y - h;
      for (const n of NODES) if (left < n.x + 13 && left + w > n.x - 13 && top < n.y + 19 && y > n.y - 13) return false;
      // O pé da decoração (parte de baixo) não pode ficar em cima da trilha.
      for (const p of trail) if (p.x > left - 2 && p.x < left + w + 2 && p.y > y - Math.min(8, h * 0.5) - 2 && p.y < y + 3) return false;
      for (const o of placed) if (left < o.x + o.w - 2 && left + w > o.x + 2 && top < o.y + o.h - 3 && y > o.y + 3) return false;
      return true;
    };
    const shadows = this.add.graphics();
    const out: Phaser.GameObjects.Image[] = [];
    for (const [key, x0, y0, shadow] of list.sort((a, b) => a[2] - b[2])) {
      const frame = this.textures.getFrame(key);
      const w = frame.width;
      const h = frame.height;
      let spot: [number, number] | null = landmarks.includes(key) ? [x0, y0] : null;
      for (const [dx, dy] of landmarks.includes(key) ? [] : offsets) {
        if (free(x0 + dx, y0 + dy, w, h)) {
          spot = [x0 + dx, y0 + dy];
          break;
        }
      }
      if (!spot) continue;
      const [x, y] = spot;
      placed.push({ x: x - w / 2, y: y - h, w, h });
      const img = this.add.image(Math.round(x), Math.round(y), key).setOrigin(0.5, 1);
      if (shadow !== false) shadows.fillStyle(0x1a1c2c, 0.28).fillEllipse(x + 1, y, Math.max(6, w * 0.8), 4);
      out.push(img);
    }
    return out;
  }

  /** Rio de lava descendo a encosta, com gotas brilhando que correm por ele. */
  private lavaRiver(g: Phaser.GameObjects.Graphics, pts: number[][]): void {
    pts = pts.map(([x, y]) => [x, this.lift(x, y)]);
    const path = new Phaser.Curves.Spline(pts.map(([x, y]) => new Phaser.Math.Vector2(x, y)));
    const samples = path.getSpacedPoints(Math.ceil(path.getLength() / 1.5));
    for (const p of samples) g.fillStyle(0x1a1c2c).fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 4);
    for (const p of samples) g.fillStyle(0xb13e53).fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 2);
    for (const p of samples) g.fillStyle(0xef7d57).fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    for (let d = 0; d < 3; d++) {
      const drop = this.add.rectangle(pts[0][0], pts[0][1], 2, 2, 0xffcd75);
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
  }

  private drawIslands(): void {
    createMapArt(this);
    for (const spec of ISLANDS) {
      const p = paintIsland(this, spec);
      this.add.image(p.x, p.y, p.key).setOrigin(0);
    }
    const g = this.add.graphics();
    const d: [string, number, number, boolean?][] = [];

    // Mundo 1: bosque, vila, praia com coqueiros e riacho descendo da montanha
    const river = new Phaser.Curves.Spline(([[140, 112], [146, 128], [143, 140], [152, 154], [158, 172]] as const).map(([x, y]) => new Phaser.Math.Vector2(x, this.lift(x, y))));
    for (const p of river.getSpacedPoints(60)) g.fillStyle(0x1a1c2c).fillRect(Math.round(p.x) - 2, Math.round(p.y), 4, 2);
    for (const p of river.getSpacedPoints(60)) g.fillStyle(0x41a6f6).fillRect(Math.round(p.x) - 1, Math.round(p.y), 2, 1);
    for (let i = 0; i < 4; i++) {
      const sparkle = this.add.rectangle(0, 0, 1, 1, 0xf4f4f4);
      const st = { t: 0 };
      this.tweens.add({ targets: st, t: 1, duration: 3000, delay: i * 750, repeat: -1, onUpdate: () => { const p = river.getPoint(st.t); sparkle.setPosition(Math.round(p.x), Math.round(p.y)); } });
    }
    for (const [x, y, k] of [[40, 126, 'map-tree'], [56, 114, 'map-tree-2'], [84, 112, 'map-tree'], [102, 122, 'map-tree-2'], [76, 198, 'map-tree'], [22, 162, 'map-tree-2'], [162, 150, 'map-tree'], [50, 196, 'map-bush'], [118, 196, 'map-bush'], [30, 140, 'map-bush']] as const) this.deco(d, k, x, y);
    this.deco(d, 'map-house', 88, 144);
    this.deco(d, 'map-house-blue', 108, 156);
    this.deco(d, 'map-palm', 22, 180);
    this.deco(d, 'map-palm', 150, 188);
    for (let i = 0; i < 26; i++) {
      const x = 40 + ((i * 37) % 90);
      const y = 120 + ((i * 23) % 70);
      if (NODES.some((n) => Math.abs(n.x - x) < 10 && Math.abs(n.y - y) < 10)) continue;
      g.fillStyle([0xffcd75, 0xf4f4f4, 0xb13e53, 0xd9a0ff][i % 4]).fillRect(x, y, 1, 1);
    }

    // Mundo 2: pinheiros nevados, pontas de gelo e nuvens fofas passando
    for (const [x, y] of [[232, 88], [270, 86], [206, 118], [300, 124], [250, 154], [316, 104]] as const) this.deco(d, 'map-pine', x, y);
    for (const [x, y] of [[266, 128], [212, 144], [284, 160]] as const) this.deco(d, 'map-ice', x, y);
    for (const [x, y, k] of [[184, 150, 'map-cloud'], [314, 156, 'map-cloud-2'], [238, 178, 'map-cloud'], [196, 66, 'map-cloud-2']] as const) {
      const c = this.add.image(x, y, k);
      this.tweens.add({ targets: c, x: x + 6, duration: 2600 + x * 3, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // Mundo 3: estrelas piscando, lua, cometa e satélite
    for (let i = 0; i < 16; i++) {
      const sx = 350 + ((i * 53) % 110);
      const sy = 64 + ((i * 37) % 130);
      if (NODES.some((n) => Math.abs(n.x - sx) < 14 && Math.abs(n.y - sy) < 14)) continue;
      const star = this.add.star(sx, sy, 4, 1, 2.5, 0xffcd75);
      this.tweens.add({ targets: star, alpha: 0.1, duration: 500 + (i % 5) * 200, yoyo: true, repeat: -1, delay: i * 90 });
    }
    g.fillStyle(0x1a1c2c).fillCircle(420, 96, 8);
    g.fillStyle(0xf4f4f4).fillCircle(420, 96, 7);
    g.fillStyle(0x94b0c2).fillCircle(417, 99, 1.5).fillCircle(415, 93, 1);
    g.fillStyle(0x29366f).fillCircle(424, 94, 6);
    const sat = this.add.image(358, 110, 'map-satellite');
    this.tweens.add({ targets: sat, y: 106, angle: 8, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const comet = this.add.container(470, 60);
    comet.add([this.add.rectangle(-8, 0, 14, 1, 0x73eff7, 0.6), this.add.circle(0, 0, 2, 0xf4f4f4)]);
    comet.setAngle(150);
    this.tweens.add({ targets: comet, x: 440, y: 76, alpha: 0, duration: 1800, repeat: -1, repeatDelay: 2500 });
    this.drawPlanet();

    // Mundo 4: vulcão (relevo pintado), rios de lava, lago de lava, basalto, obsidiana e fumaça
    const craterY = this.lift(590, 96);
    const crater = this.add.ellipse(590, craterY, 14, 7, 0xffcd75, 0.35);
    this.tweens.add({ targets: crater, alpha: 0.8, duration: 600, yoyo: true, repeat: -1 });
    this.lavaRiver(g, [[586, 98], [580, 106], [568, 110], [552, 110], [538, 112]]);
    this.lavaRiver(g, [[594, 98], [601, 108], [606, 120], [603, 134]]);
    const lakeGlow = this.add.ellipse(522, 112, 40, 22, 0xef7d57, 0.16);
    this.tweens.add({ targets: lakeGlow, alpha: 0.4, scale: 1.1, duration: 1000, yoyo: true, repeat: -1 });
    const cracks = this.add.graphics();
    for (const pts of [[[536, 132], [544, 138], [540, 146], [548, 152]], [[578, 158], [572, 164], [580, 170]], [[528, 188], [536, 184], [542, 190], [552, 186]]]) {
      for (let k = 0; k < pts.length - 1; k++) {
        cracks.lineStyle(3, 0x1a1c2c).lineBetween(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
        cracks.lineStyle(1, 0xef7d57).lineBetween(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
      }
    }
    this.tweens.add({ targets: cracks, alpha: 0.55, duration: 1100, yoyo: true, repeat: -1 });
    this.deco(d, 'map-basalt', 604, 200);
    for (const [x, y] of [[500, 128], [608, 172], [546, 94], [616, 152]] as const) this.deco(d, 'map-obsidian', x, y);
    for (const [x, y] of [[578, 186], [548, 198], [506, 148]] as const) this.deco(d, 'map-rock-dark', x, y);
    for (const [x, y] of [[552, 136], [526, 198], [612, 118]] as const) this.deco(d, 'map-dead-tree', x, y);
    for (let i = 0; i < 6; i++) {
      const ember = this.add.rectangle(512 + i * 4, 110, 1, 1, 0xffcd75);
      this.tweens.add({ targets: ember, y: 86, x: 508 + i * 5, alpha: 0, duration: 1400 + i * 120, repeat: -1, delay: i * 260 });
    }
    for (let i = 0; i < 5; i++) {
      const puff = this.add.circle(590, craterY - 4, 4, 0x566c86, 0.7);
      this.tweens.add({ targets: puff, y: craterY - 44, x: 596 + i * 4, radius: 10, alpha: 0, duration: 2600, repeat: -1, delay: i * 520 });
    }
    this.drawMagmaLair();
    this.drawBonusBubbles();

    // Mundo 5: cristais grandes, entrada da caverna e brilhos
    for (const [x, y, k] of [[672, 124, 'map-crystal'], [700, 112, 'map-crystal-lilac'], [736, 128, 'map-crystal'], [766, 116, 'map-crystal-lilac'], [682, 200, 'map-crystal'], [746, 200, 'map-crystal-lilac'], [722, 104, 'map-crystal'], [658, 160, 'map-crystal-lilac'], [770, 170, 'map-crystal']] as const) this.deco(d, k, x, y);
    this.deco(d, 'map-cave', 714, 134, false);
    const caveGlow = this.add.ellipse(714, 131, 10, 5, 0x73eff7, 0.3);
    this.tweens.add({ targets: caveGlow, alpha: 0.7, duration: 1200, yoyo: true, repeat: -1 });
    for (const [x, y] of [[672, 108], [700, 94], [736, 114], [766, 98], [682, 186], [746, 186]]) {
      const spark = this.add.star(x, y, 4, 1, 3, 0xf4f4f4);
      this.tweens.add({ targets: spark, alpha: 0, scale: 1.6, duration: 700, yoyo: true, repeat: -1, delay: (x * 13) % 900 });
    }

    // Mundo 6: floresta densa, lago, cogumelos e a Árvore Anciã
    for (const [x, y, k] of [[818, 134, 'map-tree-dark'], [826, 154, 'map-tree'], [872, 124, 'map-tree-dark'], [890, 162, 'map-tree'], [920, 172, 'map-tree-dark'], [850, 200, 'map-tree'], [904, 200, 'map-tree-dark'], [830, 110, 'map-tree'], [930, 126, 'map-tree-dark'], [868, 202, 'map-bush-dark'], [812, 176, 'map-bush']] as const) this.deco(d, k, x, y);
    for (const [x, y] of [[862, 196], [924, 122], [846, 170]] as const) this.deco(d, 'map-mushroom', x, y);
    this.deco(d, 'map-elder', 900, 118);
    for (const [x, y] of [[836, 140], [878, 136], [912, 156], [856, 172], [884, 112]] as const) {
      const fly = this.add.rectangle(x, y, 2, 2, 0xa7f070);
      this.tweens.add({ targets: fly, alpha: 0.1, x: x + 4, y: y - 3, duration: 900 + (x % 400), yoyo: true, repeat: -1 });
    }

    // Mundo 7: chaminés soltando fumaça, engrenagens girando e a torre do Titã
    for (const [x, y] of [[1002, 112], [1080, 166]] as const) {
      this.deco(d, 'map-chimney', x, y);
      for (let i = 0; i < 3; i++) {
        const puff = this.add.circle(x, y - 15, 3, 0x94b0c2, 0.7);
        this.tweens.add({ targets: puff, y: y - 42, x: x + 6, radius: 7, alpha: 0, duration: 2200, repeat: -1, delay: i * 730 });
      }
    }
    for (const [x, y, r] of [[1040, 118, 8], [1084, 124, 6], [998, 182, 7]] as const) {
      const gear = this.add.container(x, y);
      const gg = this.add.graphics();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        gg.fillStyle(0x1a1c2c).fillCircle(Math.cos(a) * r, Math.sin(a) * r, 2.6);
        gg.fillStyle(0xef7d57).fillCircle(Math.cos(a) * r, Math.sin(a) * r, 1.8);
      }
      gg.fillStyle(0x1a1c2c).fillCircle(0, 0, r + 1);
      gg.fillStyle(0xffcd75).fillCircle(0, 0, r);
      gg.fillStyle(0xef7d57).fillCircle(1, 1, r - 2);
      gg.fillStyle(0xffcd75).fillCircle(0, 0, r - 3);
      gg.fillStyle(0x333c57).fillCircle(0, 0, 2);
      gear.add(gg);
      this.tweens.add({ targets: gear, angle: x % 2 ? 360 : -360, duration: 4000, repeat: -1 });
    }
    this.deco(d, 'map-tower', 1061, 110);
    const lamp = this.add.circle(1061, 84, 2.5, 0xb13e53);
    this.tweens.add({ targets: lamp, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

    // Mundo 8: pirâmide, esfinge, oásis com palmeira e cactos
    this.deco(d, 'map-pyramid', 1160, 122);
    this.deco(d, 'map-sphinx', 1192, 90);
    this.deco(d, 'map-palm', 1200, 110);
    this.deco(d, 'map-palm', 1238, 124);
    for (const [x, y] of [[1146, 170], [1238, 168], [1186, 204], [1252, 128]] as const) this.deco(d, 'map-cactus', x, y);
    for (let i = 0; i < 6; i++) {
      const grain = this.add.rectangle(1140 + i * 18, 150 + (i % 3) * 14, 2, 1, 0xffe2a0);
      this.tweens.add({ targets: grain, x: grain.x + 24, alpha: 0, duration: 1600 + i * 200, repeat: -1, delay: i * 250 });
    }

    // Mundo 9: lua cheia, mansão com torre do relógio, árvores secas, lápides, névoa e fantasma
    g.fillStyle(0x1a1c2c).fillCircle(1392, 64, 10);
    g.fillStyle(0xf4f4f4).fillCircle(1392, 64, 9);
    g.fillStyle(0xc4cfdb).fillCircle(1395, 62, 2).fillCircle(1389, 67, 1.5).fillCircle(1396, 68, 1);
    this.deco(d, 'map-mansion', 1318, 124);
    for (const [x, y] of [[1290, 166], [1396, 178], [1372, 122], [1408, 132]] as const) this.deco(d, 'map-dead-tree', x, y);
    for (const [x, y] of [[1350, 124], [1360, 128], [1300, 146], [1320, 202], [1342, 200]] as const) this.deco(d, 'map-tomb', x, y);
    for (let i = 0; i < 4; i++) {
      const fog = this.add.ellipse(1310 + i * 22, 150 + (i % 2) * 30, 34, 8, 0xc2c3c7, 0.18);
      this.tweens.add({ targets: fog, x: fog.x + 20, alpha: 0.05, duration: 2400 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // Mundo 10: castelo de doces, pirulitos e arbustos de algodão-doce
    this.deco(d, 'map-castle', 1487, 120);
    for (const [x, y, k] of [[1552, 124, 'map-lollipop-green'], [1456, 180, 'map-lollipop-blue'], [1530, 200, 'map-lollipop'], [1566, 168, 'map-lollipop']] as const) this.deco(d, k, x, y);
    for (const [x, y] of [[1470, 140], [1500, 204], [1556, 196]] as const) this.deco(d, 'map-bush-candy', x, y);

    // Mundo 11: menires, arbustos de névoa e o pico do Sentinela
    this.deco(d, 'map-summit', 1700, 112);
    for (const [x, y] of [[1612, 160], [1648, 204], [1716, 176], [1650, 112]] as const) this.deco(d, 'map-menhir', x, y);
    for (const [x, y] of [[1630, 140], [1680, 206], [1722, 150]] as const) this.deco(d, 'map-bush-mist', x, y);

    this.decorImages = this.placeDecor(d);
    const ghost = this.add.image(1372, 160, 'wisp', 0).setAlpha(0.8);
    this.tweens.add({ targets: ghost, x: 1392, y: 154, alpha: 0.4, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.image(1556, 82, 'boss-icon-pudding').setScale(1.5);
    this.add.image(1716, 82, 'boss-icon-sentinel').setScale(1.5);
    for (let i = 0; i < 5; i++) {
      const mist = this.add.ellipse(1620 + i * 24, 128 + (i % 2) * 40, 40, 9, 0xf4f4f4, 0.2);
      this.tweens.add({ targets: mist, x: mist.x + 16, alpha: 0.06, duration: 2600 + i * 280, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // Barquinho e gaivotas no mar
    const boat = this.add.container(170, 214);
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1c2c).fillRect(-8, -1, 16, 5);
    bg.fillStyle(0x8b5a3c).fillRect(-7, 0, 14, 3);
    bg.fillStyle(0x5e3a28).fillRect(-7, 2, 14, 1);
    bg.fillStyle(0xf4f4f4).fillTriangle(0, -1, 0, -11, 7, -1);
    bg.fillStyle(0xc4cfdb).fillTriangle(0, -1, 0, -6, 4, -1);
    boat.add(bg);
    this.tweens.add({ targets: boat, x: 330, duration: 9000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onYoyo: () => boat.setScale(-1, 1), onRepeat: () => boat.setScale(1, 1) });
    this.tweens.add({ targets: boat, y: 216, duration: 700, yoyo: true, repeat: -1 });
    for (const [x, y] of [[160, 40], [480, 44], [640, 36]]) {
      const gull = this.add.graphics();
      gull.lineStyle(1, 0xf4f4f4).lineBetween(-3, -1, 0, 1).lineBetween(0, 1, 3, -1);
      gull.setPosition(x, y);
      this.tweens.add({ targets: gull, x: x + 30, y: y + 6, duration: 4000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    const labels: [number, number][] = [[70, 50], [250, 176], [404, 212], [556, 214], [712, 214], [868, 214], [1028, 214], [1188, 214], [1348, 214], [1508, 214], [1668, 214]];
    labels.forEach(([x, y], i) => pixelText(this, x, y, worldName(i + 1, WORLDS[i].name), { size: 8, color: COLORS.white }).setOrigin(0.5));
    this.drawMysteryIsland(MYSTERY.x, MYSTERY.y);
  }

  /** Ilha ainda desconhecida, coberta de névoa, com "?" e "Em breve": o próximo mundo chega numa atualização. */
  private drawMysteryIsland(cx: number, cy: number): void {
    for (let i = 0; i < 9; i++) {
      const fog = this.add.ellipse(cx - 60 + (i % 3) * 60, cy - 50 + Math.floor(i / 3) * 50, 70, 26, 0xf4f4f4, 0.22);
      this.tweens.add({ targets: fog, x: fog.x + 14, alpha: 0.08, duration: 2400 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const q = pixelText(this, cx, cy - 6, '?', { size: 28, color: COLORS.white, strokeThickness: 5 }).setOrigin(0.5).setAlpha(0.8);
    this.tweens.add({ targets: q, y: q.y - 4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    pixelText(this, cx, cy + 34, t('map.soon'), { size: 8, color: COLORS.yellow }).setOrigin(0.5);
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

  /**
   * Fases bônus já encontradas: bolha dourada com estrela ao lado da fase que tem a saída
   * secreta. Tocar nela (ou apertar B com essa fase escolhida) abre a fase bônus.
   */
  private drawBonusBubbles(): void {
    const save = saveManager.get();
    for (const bonus of BONUS_LEVELS) {
      if (!bonusOpen(save.storySeen, bonus.id)) continue;
      const node = NODES[bonus.fromLevel];
      const done = bonusCleared(save.storySeen, bonus.id);
      const bubble = this.add.container(node.x + 15, node.y - 15).setDepth(9);
      bubble.add(this.add.circle(0, 0, 8, COLORS.ink));
      bubble.add(this.add.circle(0, 0, 7, done ? 0x38b764 : 0xffcd75));
      bubble.add(this.add.image(0, 0, 'star').setScale(0.75).setTint(done ? 0xffffff : 0xb13e53));
      if (!done) this.tweens.add({ targets: bubble, scale: 1.15, duration: 500, yoyo: true, repeat: -1 });
      bubble.setSize(20, 20).setInteractive({ useHandCursor: true });
      onTap(bubble, () => {
        if (!this.dragged) this.openBonus(bonus.id, bubble);
      });
      this.bonusBubbles.set(bonus.id, bubble);
    }
    this.input.keyboard?.on('keydown-B', () => {
      const here = BONUS_LEVELS.find((b) => b.fromLevel === this.index);
      const bubble = here && this.bonusBubbles.get(here.id);
      if (here && bubble && !this.itemInfo) this.openBonus(here.id, bubble);
    });
  }

  private openBonus(id: string, bubble: Phaser.GameObjects.Container): void {
    const bonus = BONUS_LEVELS.find((b) => b.id === id);
    if (this.starting || !bonus) return;
    this.starting = true;
    sfx.unlock();
    sfx.play('confirm');
    const ring = this.add.circle(bubble.x, bubble.y, 6, COLORS.yellow, 0).setStrokeStyle(2, COLORS.yellow).setDepth(40);
    this.tweens.add({ targets: ring, radius: 40, alpha: 0, duration: 500 });
    this.tweens.add({ targets: bubble, scale: 1.8, duration: 400, ease: 'Back.easeIn' });
    this.time.delayedCall(400, () => this.scene.start('Level', { levelIndex: 0, custom: bonus.level, secret: bonus.id }));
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

  /**
   * Trilhas entre as fases: dentro de cada ilha uma trilha curva no tema do mundo (terra,
   * neve pisada, poeira de estrelas, pedra, cristal, passarela de metal, areia, calçamento,
   * bengala de doce); entre as ilhas, uma rota de barco tracejada pelo mar. Os trechos ainda
   * fechados ficam apagados.
   */
  private drawPaths(unlocked: number): void {
    const g = this.add.graphics();
    const perWorld = 5;
    for (let w = 0; w * perWorld < NODES.length; w++) {
      const pts = NODES.slice(w * perWorld, w * perWorld + perWorld);
      const style = TRAILS[w % TRAILS.length];
      const curve = new Phaser.Curves.Spline(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y)));
      for (let k = 0; k < pts.length - 1; k++) {
        const i = w * perWorld + k;
        const open = isLevelUnlocked(i + 1, unlocked);
        const alpha = open ? 1 : 0.4;
        const t0 = k / (pts.length - 1);
        const t1 = (k + 1) / (pts.length - 1);
        const len = Phaser.Math.Distance.Between(pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y) * 1.2;
        const n = Math.ceil(len);
        const samples: Phaser.Math.Vector2[] = [];
        for (let s = 0; s <= n; s++) samples.push(curve.getPoint(t0 + ((t1 - t0) * s) / n));
        for (const p of samples) g.fillStyle(style.edge, alpha * 0.9).fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 4);
        for (const p of samples) g.fillStyle(style.fill, alpha).fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 2);
        // Detalhe a cada poucos pixels (pedrinhas, pegadas, estrelas, listras de doce)
        samples.forEach((p, s) => {
          if (s % style.every !== 0 || s === 0 || s === samples.length - 1) return;
          g.fillStyle(style.dot, alpha).fillRect(Math.round(p.x) - (s % (style.every * 2) === 0 ? 1 : 0), Math.round(p.y), style.dotW, 1);
        });
      }
      // Rota de barco até a próxima ilha
      const last = pts[pts.length - 1];
      const next = NODES[(w + 1) * perWorld];
      if (!next) continue;
      const open = isLevelUnlocked((w + 1) * perWorld, unlocked);
      const mid = new Phaser.Math.Vector2((last.x + next.x) / 2, Math.max(last.y, next.y) + 18);
      const route = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(last.x, last.y), mid, new Phaser.Math.Vector2(next.x, next.y));
      // Traços de 4 px com contorno escuro, a cada 7 px.
      const len = route.getLength();
      for (let s = 10; s < len - 10; s += 7) {
        for (let q = 0; q < 4; q++) {
          const p = route.getPoint(Math.min(1, (s + q) / len));
          g.fillStyle(0x1a1c2c, open ? 0.55 : 0.35).fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
        }
        for (let q = 0; q < 4; q++) {
          const p = route.getPoint(Math.min(1, (s + q) / len));
          g.fillStyle(open ? 0xf4f4f4 : 0x94b0c2, open ? 0.95 : 0.55).fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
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

  /**
   * Animação de fase vencida: o Pix comemora no nó da fase, corre pelo caminho até a
   * próxima (a câmera acompanha) e a bolinha nova "acende" quando ele chega.
   */
  private walkTo(from: number, key: string): void {
    const to = from + 1;
    const w = Math.floor(from / LEVELS_PER_WORLD);
    const pts = NODES.slice(w * LEVELS_PER_WORLD, w * LEVELS_PER_WORLD + LEVELS_PER_WORLD).map((p) => new Phaser.Math.Vector2(p.x, p.y));
    const curve = new Phaser.Curves.Spline(pts);
    const k = from - w * LEVELS_PER_WORLD;
    const t0 = k / (pts.length - 1);
    const t1 = (k + 1) / (pts.length - 1);
    const a = NODES[from];
    const b = NODES[to];
    const dist = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
    this.pix.setFlipX(b.x < a.x);
    this.selRing.setVisible(false);
    // Pulinho de comemoração antes de sair.
    this.tweens.add({
      targets: this.pix,
      y: a.y - 26,
      duration: 160,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (!this.pix.active) return;
        this.pix.play(`${key}-run`);
        const step = { v: 0 };
        let last = 0;
        this.tweens.add({
          targets: step,
          v: 1,
          duration: Phaser.Math.Clamp(dist * 14, 600, 1600),
          ease: 'Sine.easeInOut',
          onUpdate: () => {
            const p = curve.getPoint(t0 + (t1 - t0) * step.v);
            const prevX = this.pix.x;
            // Passinhos: sobe e desce um pouco enquanto corre.
            this.pix.setPosition(p.x, p.y - 14 - Math.abs(Math.sin(step.v * Math.PI * 6)) * 3);
            if (Math.abs(p.x - prevX) > 0.05) this.pix.setFlipX(p.x < prevX);
            this.cameras.main.setScroll(this.cameraXFor(p.x), 0);
            // Poeirinha atrás a cada trecho.
            if (step.v - last > 0.12) {
              last = step.v;
              const dust = this.add.circle(p.x, p.y - 4, 2, 0xf4f4f4, 0.7).setDepth(19);
              this.tweens.add({ targets: dust, alpha: 0, scale: 2, y: p.y - 8, duration: 380, onComplete: () => dust.destroy() });
            }
          },
          onComplete: () => this.arrive(to, key),
        });
      },
    });
  }

  private arrive(i: number, key: string): void {
    if (!this.pix.active) return;
    const node = NODES[i];
    this.pix.play(`${key}-idle`).setPosition(node.x, node.y - 14);
    sfx.play('coin');
    // Anel que se abre na bolinha nova.
    const ring = this.add.circle(node.x, node.y, 8).setStrokeStyle(2, COLORS.yellow).setDepth(18);
    this.tweens.add({ targets: ring, radius: 22, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    const nodeObj = this.nodes[i];
    this.tweens.add({ targets: nodeObj, scale: 1.25, duration: 120, yoyo: true });
    this.tweens.add({ targets: this.pix, y: node.y - 24, duration: 140, yoyo: true, ease: 'Quad.easeOut', onComplete: () => this.pix.setY(node.y - 14) });
    this.selRing.setVisible(true);
    this.walking = false;
  }

  private select(i: number): void {
    if (this.walking) return;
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

    this.title.setText(t('map.world', { n: world.id, name: upperText(worldName(world.id, world.name)) }));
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
    const bonusHere = BONUS_LEVELS.find((b) => b.fromLevel === this.index && bonusOpen(save.storySeen, b.id));
    if (bonusHere) extras.splice(1, 0, t('map.bonusKey'));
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
      const icon = this.add.image(-W / 2 + 16, y + 6, `preitem-${item.id}`).setScale(1.5);
      const name = pixelText(this, textX, y, `${t(`power.${item.id}.name`)} · ${item.price}`, { size: 8, color: COLORS.cyan });
      const coin = this.add.image(textX + name.width + 6, y + 4, 'coin', 0);
      const desc = pixelText(this, textX, y + name.height + 3, t(`map.itemInfo.${item.id}`), { size: 8, color: COLORS.white, wrap: W - 40 }).setLineSpacing(2);
      parts.push(icon, name, coin, desc);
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
    if (this.starting || this.walking) return;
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

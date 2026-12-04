import Phaser from 'phaser';
import { renderScale, screenPoint } from '../gfx/renderScale';
import { t, tk } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { createMoverTexture, createTileset, GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { THEME_KEYS, THEME_NAMES, themeByKey } from '../levels/themes';
import {
  EDITOR_HEIGHT,
  EDITOR_SLOTS,
  EDITOR_TOOLS,
  TOOL_CATEGORIES,
  type CustomLevel,
  type EditorSlots,
  type EditorTool,
  type ToolCategory,
  countChar,
  createCustomLevel,
  deserializeCustomLevel,
  getCell,
  hasWater,
  normalizeWater,
  levelWidth,
  loadEditorSlots,
  decodeShareCode,
  encodeShareCode,
  MAX_NAME_LENGTH,
  resizeLevel,
  saveEditorSlot,
  serializeCustomLevel,
  setCell,
  toLevelData,
  validateCustomLevel,
} from '../logic/editor';
import { TILE_SIZE, TileIndex } from '../logic/levelParser';
import { saveManager } from '../systems/saveManager';
import { SAMPLE_LEVELS } from '../logic/editorSamples';
import { drawPanel, PixelButton } from '../ui/Button';
import { pixelText } from '../ui/text';
import { themeName, toolLabel } from '../i18n/data';

const TOP = 24;
const PALETTE_H = 42;
/** Zoom que faz as 17 linhas caberem exatamente entre a barra de cima e a paleta. */
const MAP_ZOOM = (GAME_HEIGHT - TOP - PALETTE_H) / (EDITOR_HEIGHT * TILE_SIZE);
const REGISTRY_KEY = 'editor-working';
const MINI_W = 120;
const ENEMY_CHARS = 'whbtafdecg';

interface WorkingState {
  level: CustomLevel;
  slot: number;
  scrollX: number;
  category?: ToolCategory;
}

interface IconSpec {
  key: string;
  frame?: number | string;
  dy?: number;
  /** Textura de faixa/tile: mostra só o primeiro quadrado de 16 px, encostado no canto. */
  crop?: boolean;
}

/** Ícone (textura + frame) de cada ferramenta, para a paleta e para o mapa. */
const ICONS: Record<string, IconSpec> = {
  '^': { key: 'spike' },
  o: { key: 'coin', frame: 0 },
  K: { key: 'checkpoint', frame: 1 },
  S: { key: 'spring', frame: 0 },
  F: { key: 'faller', dy: -4 },
  Y: { key: 'stalactite' },
  V: { key: 'flipper', frame: 0 },
  w: { key: 'walker', frame: 0 },
  h: { key: 'hopper', frame: 0 },
  b: { key: 'bat', frame: 0 },
  t: { key: 'turret', frame: 0 },
  a: { key: 'armored', frame: 0 },
  f: { key: 'fish', frame: 0 },
  d: { key: 'drone', frame: 0 },
  e: { key: 'ember', frame: 0 },
  c: { key: 'plant', frame: 0 },
  g: { key: 'wisp', frame: 0 },
  P: { key: 'pix', frame: 0 },
  G: { key: 'goal-icon' },
  L: { key: 'lava', crop: true },
  R: { key: 'quicksand', crop: true },
  J: { key: 'jelly-block', crop: true },
  N: { key: 'mist-block', crop: true },
  C: { key: 'crystal-platform', crop: true },
  O: { key: 'switch-blue', crop: true },
  E: { key: 'switch-orange', crop: true },
  '>': { key: 'ed-conv-r' },
  '<': { key: 'ed-conv-l' },
  U: { key: 'vent', dy: 4 },
  M: { key: 'crusher', crop: true },
  '!': { key: 'laser-emitter' },
  '*': { key: 'saw' },
  '@': { key: 'warp', frame: 0, dy: -4 },
  '~': { key: 'ed-water', crop: true },
  W: { key: 'ed-updraft', crop: true },
  '.': { key: 'ed-erase' },
};

const TERRAIN: Record<string, number> = { '#': TileIndex.Top, X: TileIndex.Block, '-': TileIndex.Platform, I: TileIndex.Ice, Q: TileIndex.Breakable, Z: TileIndex.Heavy };

/** Cor de cada caractere nas miniaturas (minimapa e slots). */
function thumbColor(ch: string, above: string): number | null {
  if (ch === '.') return null;
  if (ch === '#') return above === '#' ? 0x5d3d2a : 0x38b764;
  if ('XZQ'.includes(ch)) return 0x566c86;
  if (ch === '-' || ch === '=') return 0xc2a26b;
  if (ch === 'I' || ch === 'C') return 0x73eff7;
  if (ch === 'L' || ch === 'U') return 0xef7d57;
  if (ch === '~') return 0x3b5dc9;
  if (ch === 'W') return 0x94b0c2;
  if (ch === 'R') return 0xe8b07a;
  if (ch === 'J') return 0xff77a8;
  if (ch === 'N') return 0xc2d3df;
  if (ch === 'o') return 0xffcd75;
  if (ch === '^' || ch === '*' || ch === 'M' || ch === '!') return 0xf4f4f4;
  if (ENEMY_CHARS.includes(ch)) return 0xb13e53;
  if (ch === 'P') return 0xffffff;
  if (ch === 'G') return 0xa7f070;
  if (ch === 'K') return 0x41a6f6;
  return 0xd9a0ff;
}

/** Miniatura da fase inteira (cada coluna vira uma fração de pixel). */
function drawThumb(g: Phaser.GameObjects.Graphics, level: CustomLevel, x: number, y: number, w: number, h: number): void {
  const width = levelWidth(level);
  const theme = themeByKey(level.theme);
  g.fillStyle(theme.skyTop).fillRect(x, y, w, h / 2);
  g.fillStyle(theme.skyBottom).fillRect(x, y + h / 2, w, h / 2);
  const sx = w / width;
  const sy = h / EDITOR_HEIGHT;
  for (let r = 0; r < EDITOR_HEIGHT; r++) {
    for (let c = 0; c < width; c++) {
      const ch = level.map[r][c];
      const color = thumbColor(ch === '.' && level.water?.[r]?.[c] === '~' ? '~' : ch, level.map[r - 1]?.[c] ?? '.');
      if (color === null) continue;
      g.fillStyle(color).fillRect(x + Math.floor(c * sx), y + Math.floor(r * sy), Math.max(1, Math.ceil(sx)), Math.max(1, Math.ceil(sy)));
    }
  }
}

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

interface MenuEntry {
  obj: Phaser.GameObjects.Container;
  w: number;
  h: number;
  action: () => void;
}

/** Editor de fases: grade de tiles, objetos, inimigos e mecânicas; salvar, exportar, importar e testar. */
export class EditorScene extends Phaser.Scene {
  private level!: CustomLevel;
  private slot = 0;
  private slots: EditorSlots = [];
  private tool: EditorTool = EDITOR_TOOLS[0];
  private category: ToolCategory = 'terreno';
  private undoStack: CustomLevel[] = [];
  private dirty = false;

  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private mapLayer: Phaser.GameObjects.Layer | null = null;
  private uiLayer!: Phaser.GameObjects.Layer;
  private tilemap: Phaser.Tilemaps.Tilemap | null = null;
  private terrain: Phaser.Tilemaps.TilemapLayer | null = null;
  private entities = new Map<string, Phaser.GameObjects.Image>();
  private waterCells = new Map<string, Phaser.GameObjects.Image>();
  /** Última célula pintada no traço atual (não repete a mesma célula ao arrastar). */
  private lastCell = '';
  private cursorRect!: Phaser.GameObjects.Rectangle;
  private ghost: Phaser.GameObjects.Image | null = null;
  private painting = false;
  private eraseStroke = false;
  private scrollDir = 0;

  private nameText!: Phaser.GameObjects.Text;
  private toolText!: Phaser.GameObjects.Text;
  private toolPill!: Phaser.GameObjects.Graphics;
  private toastText!: Phaser.GameObjects.Text;
  private toastPill!: Phaser.GameObjects.Graphics;
  private mini!: Phaser.GameObjects.Graphics;
  private miniView!: Phaser.GameObjects.Graphics;
  private miniX = 0;
  private miniDirty = true;
  private miniDragging = false;
  private tabBox!: Phaser.GameObjects.Container;
  private toolBox!: Phaser.GameObjects.Container;
  private toolButtons: { tool: EditorTool; g: Phaser.GameObjects.Graphics; x: number; y: number }[] = [];
  private hoverTool: EditorTool | null = null;
  private menuPanel: Phaser.GameObjects.Container | null = null;
  private menuEntries: MenuEntry[] = [];
  private menuFocus = 0;
  private menuFocusGfx: Phaser.GameObjects.Graphics | null = null;
  /** Próximo exemplo a abrir (cada vez abre o seguinte). */
  private sampleIndex = 0;
  private keys!: Record<'left' | 'right' | 'a' | 'd', Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Editor');
  }

  create(): void {
    this.slots = loadEditorSlots(getStorage());
    const working = this.registry.get(REGISTRY_KEY) as WorkingState | undefined;
    this.level = normalizeWater(working?.level ?? this.slots[0] ?? createCustomLevel());
    this.slot = working?.slot ?? 0;
    this.category = working?.category ?? 'terreno';
    this.tool = EDITOR_TOOLS.find((tool) => tool.category === this.category) ?? EDITOR_TOOLS[0];
    this.undoStack = [];
    this.entities = new Map();
    this.waterCells = new Map();
    this.toolButtons = [];
    this.menuPanel = null;
    this.menuEntries = [];
    this.mapLayer = null;
    this.ghost = null;
    this.miniDirty = true;
    sfx.playMusic('menu');
    this.makeEditorTextures();

    // Câmera principal = mapa (com zoom); câmera de UI fixa por cima.
    const cam = this.cameras.main;
    cam.setViewport(0, TOP * renderScale(), GAME_WIDTH * renderScale(), (GAME_HEIGHT - TOP - PALETTE_H) * renderScale()).setZoom(MAP_ZOOM * renderScale()).setBackgroundColor(0x1a1c2c);
    this.uiCam = this.cameras.add(0, 0, GAME_WIDTH * renderScale(), GAME_HEIGHT * renderScale(), false, 'ui');
    this.uiLayer = this.add.layer().setDepth(100);
    cam.ignore(this.uiLayer);

    this.buildUi();
    this.rebuildMap();
    cam.scrollX = working?.scrollX ?? 0;
    this.input.mouse?.disableContextMenu();
    this.setupInput();
    this.toast(tk('editor.welcome'));
  }

  /** Texturas só do editor: água, corrente de ar e borracha (no jogo elas são desenhadas de outro jeito). */
  private makeEditorTextures(): void {
    const make = (key: string, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      draw(g);
      g.generateTexture(key, 16, 16);
      g.destroy();
    };
    make('ed-water', (g) => {
      g.fillStyle(COLORS.blue, 0.55).fillRect(0, 0, 16, 16);
      g.fillStyle(COLORS.cyan, 0.9).fillRect(0, 1, 5, 1).fillRect(8, 1, 5, 1);
      g.fillStyle(0xf4f4f4, 0.6).fillRect(4, 9, 1, 1).fillRect(11, 6, 1, 1);
    });
    make('ed-updraft', (g) => {
      g.fillStyle(0xc2d3df, 0.22).fillRect(0, 0, 16, 16);
      g.fillStyle(0xf4f4f4, 0.75);
      for (const ax of [4, 11]) g.fillRect(ax, 5, 1, 8).fillRect(ax - 1, 6, 3, 1).fillRect(ax - 2, 7, 5, 1);
    });
    // Esteiras: a mesma faixa do jogo, com setas mostrando para onde empurram.
    for (const [key, dir] of [['ed-conv-r', 1], ['ed-conv-l', -1]] as const) {
      make(key, (g) => {
        g.fillStyle(COLORS.ink).fillRect(0, 4, 16, 9);
        g.fillStyle(0x566c86).fillRect(0, 5, 16, 2);
        g.fillStyle(0x333c57).fillRect(0, 7, 16, 5);
        g.fillStyle(COLORS.yellow);
        for (const ax of [4, 11]) for (let k = 0; k < 3; k++) g.fillRect(ax + (dir > 0 ? k : -k), 7 + k, 1, 1).fillRect(ax + (dir > 0 ? k : -k), 11 - k, 1, 1);
      });
    }
    make('ed-erase', (g) => {
      g.fillStyle(COLORS.ink).fillRoundedRect(1, 1, 14, 14, 3);
      g.fillStyle(COLORS.red).fillRoundedRect(2, 2, 12, 12, 2);
      g.fillStyle(0xf4f4f4);
      for (let k = 0; k < 6; k++) g.fillRect(4 + k, 4 + k, 2, 2).fillRect(10 - k, 4 + k, 2, 2);
    });
  }

  // -------------------------------------------------------------------------
  // Construção do mapa
  // -------------------------------------------------------------------------

  private addToMap<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.mapLayer?.add(obj);
    this.uiCam.ignore(obj);
    return obj;
  }

  /** Coloca na camada da interface e esconde da câmera do mapa (também os filhos de contêineres). */
  private addToUi<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.uiLayer.add(obj);
    this.hideFromMap(obj);
    return obj;
  }

  private hideFromMap(obj: Phaser.GameObjects.GameObject): void {
    this.cameras.main.ignore(obj);
    if (obj instanceof Phaser.GameObjects.Container) obj.list.forEach((c) => this.hideFromMap(c));
  }

  private rebuildMap(): void {
    this.mapLayer?.destroy();
    this.tilemap?.destroy();
    this.entities.clear();
    this.waterCells.clear();
    this.mapLayer = this.add.layer();
    this.uiCam.ignore(this.mapLayer);
    const width = levelWidth(this.level);
    const worldW = width * TILE_SIZE;
    const worldH = EDITOR_HEIGHT * TILE_SIZE;
    const theme = themeByKey(this.level.theme);

    // Céu em faixas (degradê do tema) e um chão escuro fora da fase.
    const sky = this.addToMap(this.add.graphics());
    const bands = 12;
    const a = Phaser.Display.Color.IntegerToColor(theme.skyTop);
    const b = Phaser.Display.Color.IntegerToColor(theme.skyBottom);
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, bands - 1, i);
      sky.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(0, Math.floor((worldH * i) / bands), worldW, Math.ceil(worldH / bands) + 1);
    }
    const grid = this.addToMap(this.add.graphics());
    for (let x = 0; x <= width; x++) {
      grid.fillStyle(0xffffff, x % 10 === 0 ? 0.28 : x % 5 === 0 ? 0.16 : 0.07).fillRect(x * TILE_SIZE, 0, 1, worldH);
    }
    for (let y = 0; y <= EDITOR_HEIGHT; y++) grid.fillStyle(0xffffff, 0.07).fillRect(0, y * TILE_SIZE, worldW, 1);
    // Régua: número da coluna a cada 10.
    for (let x = 10; x < width; x += 10) {
      this.addToMap(pixelText(this, x * TILE_SIZE + 3, 4, String(x), { size: 8, color: COLORS.white, strokeThickness: 2 }).setAlpha(0.55).setDepth(4));
    }

    const tilesetKey = createTileset(this, this.level.theme);
    this.tilemap = this.make.tilemap({ width, height: EDITOR_HEIGHT, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const tileset = this.tilemap.addTilesetImage(tilesetKey, tilesetKey, TILE_SIZE, TILE_SIZE, 0, 0);
    this.terrain = tileset ? this.tilemap.createBlankLayer('terrain', tileset) : null;
    if (this.terrain) this.addToMap(this.terrain);

    for (let y = 0; y < EDITOR_HEIGHT; y++) for (let x = 0; x < width; x++) this.drawCell(x, y);

    this.ghost = this.addToMap(this.add.image(0, 0, '__DEFAULT').setAlpha(0.55).setVisible(false).setDepth(5));
    this.cursorRect = this.addToMap(this.add.rectangle(0, 0, TILE_SIZE, TILE_SIZE).setOrigin(0).setStrokeStyle(1, COLORS.yellow).setVisible(false).setDepth(5));
    this.tweens.add({ targets: this.cursorRect, alpha: 0.45, duration: 450, yoyo: true, repeat: -1 });
    this.updateGhost();
    this.cameras.main.setBounds(0, 0, Math.max(worldW, GAME_WIDTH / MAP_ZOOM), worldH);
    this.miniDirty = true;
    this.refreshInfo();
  }

  /** Imagem de um caractere (ícone da ferramenta), ou null para tiles e vazio. */
  private iconImage(ch: string, x: number, y: number, fit = false): Phaser.GameObjects.Image | null {
    const spec = ICONS[ch];
    if (!spec) return null;
    const key = this.textures.exists(spec.key) ? spec.key : 'ed-erase';
    const tex = this.textures.get(key);
    const frame = spec.frame !== undefined && tex.has(String(spec.frame)) ? spec.frame : undefined;
    const img = this.add.image(x, y, key, frame);
    if (spec.crop) {
      img.setCrop(0, 0, TILE_SIZE, TILE_SIZE).setOrigin(0).setPosition(x - 8, y - 8 + (fit ? 0 : spec.dy ?? 0));
    } else {
      img.setY(y + (fit ? 0 : spec.dy ?? 0));
      const big = Math.max(img.width, img.height);
      if (big > TILE_SIZE) img.setScale(TILE_SIZE / big);
    }
    return img;
  }

  /** Redesenha uma célula (tile ou objeto). */
  private drawCell(x: number, y: number): void {
    const ch = getCell(this.level, x, y);
    const key = `${x},${y}`;
    this.entities.get(key)?.destroy();
    this.entities.delete(key);
    // Água por baixo da peça (camada separada).
    const wet = hasWater(this.level, x, y);
    const waterImg = this.waterCells.get(key);
    if (wet && !waterImg) {
      const img = this.addToMap(this.add.image(x * TILE_SIZE, y * TILE_SIZE, 'ed-water').setOrigin(0).setDepth(1));
      this.waterCells.set(key, img);
    } else if (!wet && waterImg) {
      waterImg.destroy();
      this.waterCells.delete(key);
    }
    if (this.terrain) {
      const tile = TERRAIN[ch];
      if (tile === undefined) this.terrain.removeTileAt(x, y);
      else this.terrain.putTileAt(ch === '#' && getCell(this.level, x, y - 1) === '#' ? TileIndex.Fill : tile, x, y);
    }
    if (ch === '.') return;
    let img: Phaser.GameObjects.Image | null;
    if (ch === '=') {
      img = this.add.image(x * TILE_SIZE, y * TILE_SIZE + 3, createMoverTexture(this, this.level.theme, 1)).setOrigin(0);
    } else if (ch === 'L' && getCell(this.level, x, y - 1) === 'L') {
      // Lava com lava em cima: miolo do poço, sem a borda ondulada.
      img = this.add.image(x * TILE_SIZE, y * TILE_SIZE, 'lava-deep').setOrigin(0);
    } else img = this.iconImage(ch, x * TILE_SIZE + 8, y * TILE_SIZE + 8);
    if (img) {
      this.addToMap(img.setDepth(2));
      this.entities.set(key, img);
    }
  }

  private paintAt(worldX: number, worldY: number, erase: boolean): void {
    const x = Math.floor(worldX / TILE_SIZE);
    const y = Math.floor(worldY / TILE_SIZE);
    const cellKey = `${x},${y}`;
    if (cellKey === this.lastCell) return;
    this.lastCell = cellKey;
    const ch = erase ? '.' : this.tool.char;
    const before = this.level;
    const after = setCell(before, x, y, ch);
    if (after === before) return;
    this.level = after;
    this.dirty = true;
    if (ch === 'P' || ch === 'G') {
      // Início/chegada únicos: redesenha onde estavam antes.
      before.map.forEach((row, ry) => {
        const rx = row.indexOf(ch);
        if (rx >= 0) this.drawCell(rx, ry);
      });
    }
    this.drawCell(x, y);
    this.drawCell(x, y + 1);
    if (!erase) sfx.play('select');
    this.miniDirty = true;
    this.refreshInfo();
  }

  // -------------------------------------------------------------------------
  // Interface
  // -------------------------------------------------------------------------

  private uiButton(x: number, y: number, label: string, onClick: () => void, opts: ConstructorParameters<typeof PixelButton>[5] = {}): PixelButton {
    return this.addToUi(new PixelButton(this, x, y, label, onClick, { padY: 2, ...opts }));
  }

  private buildUi(): void {
    const W = GAME_WIDTH;
    // Barra de cima: menu, nome, minimapa e testar.
    const bar = this.addToUi(this.add.graphics());
    bar.fillStyle(COLORS.ink, 0.97).fillRect(0, 0, W, TOP);
    bar.fillStyle(0x333c57).fillRect(0, TOP - 2, W, 1);
    bar.fillStyle(COLORS.yellow, 0.5).fillRect(0, TOP - 1, W, 1);
    const menuBtn = this.uiButton(4, 11, t('editor.menu'), () => this.openMenu(), { anchor: [0, 0.5], variant: 'accent' });
    const testBtn = this.uiButton(W - 4, 11, t('editor.testButton'), () => this.playTest(), { anchor: [1, 0.5], variant: 'primary' });
    const nameX = 4 + menuBtn.buttonWidth + 8;
    this.nameText = this.addToUi(pixelText(this, nameX, 11, '', { size: 8 }).setOrigin(0, 0.5));
    this.nameText.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.rename());
    this.nameText.on('pointerover', () => this.nameText.setColor(hex(COLORS.yellow)));
    this.nameText.on('pointerout', () => this.nameText.setColor(hex(COLORS.white)));
    // Minimapa da fase inteira com o retângulo do que aparece na tela (clique/arraste para ir).
    this.miniX = W - 4 - testBtn.buttonWidth - 10 - MINI_W;
    const frame = this.addToUi(this.add.graphics());
    drawPanel(frame, this.miniX - 2, 2, MINI_W + 4, 21, COLORS.ink, 1, 0x566c86, 1);
    this.mini = this.addToUi(this.add.graphics());
    this.miniView = this.addToUi(this.add.graphics());
    const hit = this.addToUi(this.add.zone(this.miniX, 3, MINI_W, 19).setOrigin(0).setInteractive({ useHandCursor: true }));
    hit.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.miniDragging = true;
      this.jumpTo(p);
    });

    // Botões de rolagem (úteis no toque)
    const mapMid = TOP + (GAME_HEIGHT - TOP - PALETTE_H) / 2;
    for (const dir of [-1, 1]) {
      const bx = dir < 0 ? 2 : W - 20;
      const g = this.addToUi(this.add.graphics());
      const draw = (hover: boolean): void => {
        g.clear();
        drawPanel(g, bx, mapMid - 20, 18, 40, hover ? 0x41496a : COLORS.ink, 0.75, hover ? COLORS.yellow : 0x94b0c2, 1, 0.8);
        g.fillStyle(hover ? COLORS.yellow : COLORS.white);
        const cx = bx + 9;
        for (let k = 0; k < 5; k++) g.fillRect(cx + (dir < 0 ? -2 + k : 2 - k), mapMid - k, 1, k * 2 + 1);
      };
      draw(false);
      const z = this.addToUi(this.add.zone(bx, mapMid - 20, 18, 40).setOrigin(0).setInteractive());
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.scrollDir = dir;
        draw(true);
      });
      const stop = (): void => {
        this.scrollDir = 0;
        draw(false);
      };
      z.on('pointerup', stop);
      z.on('pointerout', stop);
    }

    // Paleta: abas de categoria em cima e as ferramentas da aba embaixo.
    const py = GAME_HEIGHT - PALETTE_H;
    const pal = this.addToUi(this.add.graphics());
    pal.fillStyle(COLORS.ink, 0.97).fillRect(0, py, W, PALETTE_H);
    pal.fillStyle(COLORS.yellow, 0.5).fillRect(0, py, W, 1);
    pal.fillStyle(0x333c57).fillRect(0, py + 1, W, 1);
    this.tabBox = this.addToUi(this.add.container(0, 0));
    this.toolBox = this.addToUi(this.add.container(0, 0));
    this.toolPill = this.addToUi(this.add.graphics());
    this.toolText = this.addToUi(pixelText(this, W / 2, py - 8, '', { size: 8, color: COLORS.yellow }).setOrigin(0.5));

    this.toastPill = this.addToUi(this.add.graphics().setAlpha(0));
    this.toastText = this.addToUi(pixelText(this, W / 2, TOP + 8, '', { size: 8, color: COLORS.white, align: 'center', wrap: Math.min(440, W - 40) }).setOrigin(0.5, 0).setAlpha(0));
    this.buildPalette();
  }

  /** Abas e botões das ferramentas da categoria atual. */
  private buildPalette(): void {
    const W = GAME_WIDTH;
    const py = GAME_HEIGHT - PALETTE_H;
    this.tabBox.removeAll(true);
    this.toolBox.removeAll(true);
    this.toolButtons = [];
    // Abas
    const labels = TOOL_CATEGORIES.map((c) => pixelText(this, 0, py + 9, t(`editor.cat.${c}`), { size: 8, strokeThickness: 2 }).setOrigin(0.5).setScale(0.75));
    const widths = labels.map((l) => Math.ceil(l.displayWidth) + 14);
    let tx = Math.round(W / 2 - (widths.reduce((s, w) => s + w, 0) + (labels.length - 1) * 2) / 2);
    TOOL_CATEGORIES.forEach((cat, i) => {
      const on = cat === this.category;
      const g = this.add.graphics();
      const w = widths[i];
      if (on) {
        g.fillStyle(0x333c57).fillRect(tx, py + 2, w, 13);
        g.fillStyle(COLORS.yellow).fillRect(tx, py + 2, w, 1);
      }
      labels[i].setX(tx + w / 2).setColor(hex(on ? COLORS.yellow : COLORS.gray));
      const z = this.add.zone(tx, py + 2, w, 13).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.setCategory(cat);
      });
      z.on('pointerover', () => !on && labels[i].setColor(hex(COLORS.white)));
      z.on('pointerout', () => !on && labels[i].setColor(hex(COLORS.gray)));
      this.tabBox.add([g, labels[i], z]);
      tx += w + 2;
    });
    // Ferramentas
    const tools = EDITOR_TOOLS.filter((tool) => tool.category === this.category);
    const step = 30;
    const y = py + 28;
    let x = Math.round(W / 2 - ((tools.length - 1) * step) / 2);
    for (const tool of tools) {
      const g = this.add.graphics();
      const icon = this.toolIcon(tool, x, y);
      const z = this.add.zone(x - 14, y - 13, 28, 26).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.selectTool(tool);
      });
      z.on('pointerover', () => {
        this.hoverTool = tool;
        this.drawToolButtons();
      });
      z.on('pointerout', () => {
        this.hoverTool = null;
        this.drawToolButtons();
      });
      this.toolBox.add([g, icon, z]);
      this.toolButtons.push({ tool, g, x, y });
      x += step;
    }
    this.hideFromMap(this.tabBox);
    this.hideFromMap(this.toolBox);
    this.drawToolButtons();
  }

  private drawToolButtons(): void {
    for (const b of this.toolButtons) {
      const on = b.tool === this.tool;
      const hover = b.tool === this.hoverTool;
      const g = b.g.clear();
      g.fillStyle(0x000000, 0.35).fillRect(b.x - 12, b.y - 10, 26, 24);
      drawPanel(g, b.x - 13, b.y - 12, 26, 24, on ? 0x41496a : hover ? 0x333c57 : 0x262b44, 1, on ? COLORS.yellow : hover ? 0x94b0c2 : 0x566c86, on ? 2 : 1);
      if (!on) g.fillStyle(0xffffff, 0.08).fillRect(b.x - 12, b.y - 11, 24, 1);
    }
    const shown = this.hoverTool ?? this.tool;
    this.toolText.setText(toolLabel(shown.char, shown.label)).setColor(hex(this.hoverTool && this.hoverTool !== this.tool ? COLORS.white : COLORS.yellow));
    const w = Math.ceil(this.toolText.width) + 14;
    const py = GAME_HEIGHT - PALETTE_H;
    this.toolPill.clear();
    drawPanel(this.toolPill, Math.round(GAME_WIDTH / 2 - w / 2), py - 15, w, 13, COLORS.ink, 0.92, COLORS.yellow, 1, 0.6);
  }

  private toolIcon(tool: EditorTool, x: number, y: number): Phaser.GameObjects.GameObject {
    const terrain = TERRAIN[tool.char];
    if (terrain !== undefined) {
      const key = createTileset(this, this.level.theme);
      const tex = this.textures.get(key);
      const frame = `t${terrain}`;
      if (!tex.has(frame)) tex.add(frame, 0, terrain * TILE_SIZE, 0, TILE_SIZE, TILE_SIZE);
      return this.add.image(x, y, key, frame);
    }
    if (tool.char === '=') return this.add.image(x, y, createMoverTexture(this, this.level.theme, 1));
    return this.iconImage(tool.char, x, y, true) ?? this.add.image(x, y, 'ed-erase');
  }

  private setCategory(cat: ToolCategory): void {
    if (cat === this.category) return;
    this.category = cat;
    sfx.play('select');
    // Ao trocar de aba, já escolhe a primeira ferramenta dela.
    this.tool = EDITOR_TOOLS.find((tool) => tool.category === cat) ?? this.tool;
    this.hoverTool = null;
    this.buildPalette();
    this.updateGhost();
  }

  private selectTool(tool: EditorTool): void {
    this.tool = tool;
    if (tool.category !== this.category) {
      this.category = tool.category;
      this.buildPalette();
    } else this.drawToolButtons();
    this.updateGhost();
  }

  /** Prévia transparente da ferramenta embaixo do cursor. */
  private updateGhost(): void {
    if (!this.ghost) return;
    const spec = ICONS[this.tool.char];
    const terrain = TERRAIN[this.tool.char];
    let key = spec?.key;
    let frame: string | number | undefined = spec?.frame;
    if (terrain !== undefined) {
      key = createTileset(this, this.level.theme);
      frame = `t${terrain}`;
      const tex = this.textures.get(key);
      if (!tex.has(frame)) tex.add(frame, 0, terrain * TILE_SIZE, 0, TILE_SIZE, TILE_SIZE);
    } else if (this.tool.char === '=') {
      key = createMoverTexture(this, this.level.theme, 1);
      frame = undefined;
    }
    if (!key || !this.textures.exists(key)) key = 'ed-erase';
    const tex = this.textures.get(key);
    this.ghost.setTexture(key, frame !== undefined && tex.has(String(frame)) ? frame : undefined).setCrop().setScale(1).setOrigin(0.5);
    if (spec?.crop || terrain !== undefined) this.ghost.setCrop(0, 0, TILE_SIZE, TILE_SIZE).setOrigin(0.5 * (TILE_SIZE / this.ghost.width), 0.5 * (TILE_SIZE / this.ghost.height));
    else {
      const big = Math.max(this.ghost.width, this.ghost.height);
      if (big > TILE_SIZE) this.ghost.setScale(TILE_SIZE / big);
    }
    this.ghost.setTint(this.tool.char === '.' ? 0xffffff : 0xffffff);
  }

  private refreshInfo(): void {
    this.nameText.setText(`${this.level.name}${this.dirty ? '*' : ''}`);
    // O nome não invade o minimapa.
    const room = this.miniX - 8 - this.nameText.x;
    this.nameText.setScale(this.nameText.width > room ? room / this.nameText.width : 1);
  }

  private drawMini(): void {
    this.miniDirty = false;
    const g = this.mini.clear();
    drawThumb(g, this.level, this.miniX, 3, MINI_W, 19);
  }

  private drawMiniView(): void {
    const width = levelWidth(this.level);
    const cam = this.cameras.main;
    const view = cam.width / cam.zoom / TILE_SIZE;
    const x0 = this.miniX + (cam.scrollX / TILE_SIZE / width) * MINI_W;
    const w = Math.min(MINI_W, (view / width) * MINI_W);
    const g = this.miniView.clear();
    g.fillStyle(0xffffff, 0.12).fillRect(Math.round(x0), 3, Math.round(w), 19);
    drawPanel(g, Math.round(x0), 3, Math.max(3, Math.round(w)), 19, 0x000000, 0, COLORS.yellow, 1);
  }

  /** Centraliza o mapa na coluna clicada do minimapa. */
  private jumpTo(pointer: Phaser.Input.Pointer): void {
    const p = screenPoint(pointer);
    const width = levelWidth(this.level);
    const col = Phaser.Math.Clamp(((p.x - this.miniX) / MINI_W) * width, 0, width);
    const cam = this.cameras.main;
    cam.scrollX = col * TILE_SIZE - cam.width / cam.zoom / 2;
  }

  private toast(message: string, color: number = COLORS.white): void {
    this.toastText.setText(message).setColor(hex(color)).setAlpha(1);
    const w = Math.ceil(this.toastText.width) + 16;
    const h = Math.ceil(this.toastText.height) + 8;
    this.toastPill.clear();
    drawPanel(this.toastPill, Math.round(GAME_WIDTH / 2 - w / 2), TOP + 4, w, h, COLORS.ink, 0.9, color, 1, 0.8);
    this.toastPill.setAlpha(1);
    this.tweens.killTweensOf([this.toastText, this.toastPill]);
    this.tweens.add({ targets: [this.toastText, this.toastPill], alpha: 0, delay: 2600, duration: 500 });
  }

  // -------------------------------------------------------------------------
  // Entrada
  // -------------------------------------------------------------------------

  private setupInput(): void {
    const kb = this.input.keyboard;
    const K = Phaser.Input.Keyboard.KeyCodes;
    if (kb) {
      this.keys = kb.addKeys({ left: K.LEFT, right: K.RIGHT, a: K.A, d: K.D }, false) as typeof this.keys;
      kb.on('keydown-ESC', () => (this.menuPanel ? this.closeMenu() : this.openMenu()));
      kb.on('keydown-T', () => !this.menuPanel && this.playTest());
      kb.on('keydown', (e: KeyboardEvent) => {
        if (this.menuPanel) {
          this.menuKey(e);
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
          e.preventDefault();
          this.undo();
        } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
          e.preventDefault();
          this.save();
        } else if (e.code === 'Tab') {
          e.preventDefault();
          const i = TOOL_CATEGORIES.indexOf(this.category);
          this.setCategory(TOOL_CATEGORIES[(i + (e.shiftKey ? TOOL_CATEGORIES.length - 1 : 1)) % TOOL_CATEGORIES.length]);
        } else if (e.code === 'Digit0') {
          this.selectTool(EDITOR_TOOLS.find((tool) => tool.char === '.') ?? this.tool);
        } else if (/^Digit[1-9]$/.test(e.code)) {
          const tool = EDITOR_TOOLS.filter((tl) => tl.category === this.category)[Number(e.code.slice(5)) - 1];
          if (tool) this.selectTool(tool);
        }
      });
    }

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, dx: number, dy: number) => {
      if (this.menuPanel) return;
      this.cameras.main.scrollX += (Math.abs(dx) > Math.abs(dy) ? dx : dy) * 0.5;
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.menuPanel || !this.inMapArea(pointer)) return;
      this.painting = true;
      this.lastCell = '';
      this.eraseStroke = pointer.rightButtonDown();
      this.undoStack.push(this.level);
      if (this.undoStack.length > 60) this.undoStack.shift();
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.paintAt(p.x, p.y, this.eraseStroke);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.miniDragging && pointer.isDown) {
        this.jumpTo(pointer);
        return;
      }
      const inside = this.inMapArea(pointer) && !this.menuPanel;
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const cx = Math.floor(p.x / TILE_SIZE) * TILE_SIZE;
      const cy = Math.floor(p.y / TILE_SIZE) * TILE_SIZE;
      this.cursorRect.setVisible(inside).setPosition(cx, cy);
      this.ghost?.setVisible(inside && !pointer.wasTouch).setPosition(cx + 8, cy + 8);
      if (this.painting && inside && pointer.isDown) this.paintAt(p.x, p.y, this.eraseStroke);
    });
    this.input.on('pointerup', () => {
      this.painting = false;
      this.miniDragging = false;
      this.scrollDir = 0;
    });
  }

  private inMapArea(pointer: Phaser.Input.Pointer): boolean {
    const p = screenPoint(pointer);
    return p.y > TOP && p.y < GAME_HEIGHT - PALETTE_H && p.x > 22 && p.x < GAME_WIDTH - 22;
  }

  update(_t: number, delta: number): void {
    if (this.miniDirty) this.drawMini();
    this.drawMiniView();
    if (this.menuPanel) return;
    const k = this.keys;
    let dir = this.scrollDir;
    if (k?.left.isDown || k?.a.isDown) dir = -1;
    if (k?.right.isDown || k?.d.isDown) dir = 1;
    if (dir !== 0) this.cameras.main.scrollX += dir * delta * 0.5;
  }

  // -------------------------------------------------------------------------
  // Ações
  // -------------------------------------------------------------------------

  private undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) {
      this.toast(t('editor.nothingUndo'));
      return;
    }
    const resized = levelWidth(prev) !== levelWidth(this.level) || prev.theme !== this.level.theme;
    this.level = prev;
    this.dirty = true;
    if (resized) this.rebuildMap();
    else for (let y = 0; y < EDITOR_HEIGHT; y++) for (let x = 0; x < levelWidth(prev); x++) this.drawCell(x, y);
    this.refreshInfo();
  }

  private remember(): void {
    this.registry.set(REGISTRY_KEY, { level: this.level, slot: this.slot, scrollX: this.cameras.main.scrollX, category: this.category } satisfies WorkingState);
  }

  private playTest(): void {
    const result = validateCustomLevel(this.level);
    if (!result.valid) {
      sfx.play('hurt');
      this.toast(result.errors[0], COLORS.red);
      return;
    }
    sfx.play('confirm');
    this.remember();
    saveManager.stat('editorTests');
    this.scene.start('Level', { levelIndex: 0, custom: toLevelData(this.level) });
  }

  private save(): void {
    const result = validateCustomLevel(this.level);
    if (!result.valid) {
      this.toast(t('editor.notSaved', { error: result.errors[0] }), COLORS.red);
      return;
    }
    this.slots = saveEditorSlot(getStorage(), this.slots, this.slot, this.level);
    this.dirty = false;
    this.refreshInfo();
    this.remember();
    sfx.play('checkpoint');
    this.toast(t('editor.saved', { n: this.slot + 1 }), COLORS.lightGreen);
  }

  private loadSlot(slot: number): void {
    const saved = this.slots[slot];
    this.slot = slot;
    this.level = saved ?? createCustomLevel(undefined, t('editor.slotName', { n: slot + 1 }));
    this.undoStack = [];
    this.dirty = false;
    this.cameras.main.scrollX = 0;
    this.rebuildMap();
    this.remember();
    this.toast(saved ? t('editor.loaded', { n: slot + 1 }) : t('editor.emptySlot', { n: slot + 1 }));
  }

  private newLevel(): void {
    this.undoStack.push(this.level);
    this.level = createCustomLevel(undefined, this.level.name, this.level.theme);
    this.dirty = true;
    this.rebuildMap();
    this.toast(t('editor.newLevel'));
  }

  /** Abre a próxima fase de exemplo no lugar da atual (dá para desfazer). */
  private loadSample(): void {
    const sample = SAMPLE_LEVELS[this.sampleIndex % SAMPLE_LEVELS.length];
    this.sampleIndex++;
    this.undoStack.push(this.level);
    this.level = { name: t(`editor.sample.${sample.id}`), theme: sample.theme, map: [...sample.map] };
    this.dirty = true;
    this.cameras.main.scrollX = 0;
    this.rebuildMap();
    sfx.play('confirm');
    this.toast(t('editor.sampleLoaded', { name: this.level.name }), COLORS.lightGreen);
  }

  private rename(): void {
    const name = window.prompt(t('editor.namePrompt'), this.level.name);
    if (name === null) return;
    const trimmed = name.trim().slice(0, MAX_NAME_LENGTH);
    if (!trimmed) return;
    this.level = { ...this.level, name: trimmed };
    this.dirty = true;
    this.refreshInfo();
  }

  private cycleTheme(step = 1): void {
    const i = THEME_KEYS.indexOf(this.level.theme);
    this.undoStack.push(this.level);
    this.level = { ...this.level, theme: THEME_KEYS[(i + step + THEME_KEYS.length) % THEME_KEYS.length] };
    this.dirty = true;
    this.rebuildMap();
    // Os ícones de terreno da paleta usam o tileset do tema.
    this.buildPalette();
    this.toast(t('editor.theme', { name: themeName(this.level.theme, THEME_NAMES[this.level.theme]) }));
  }

  private resize(delta: number): void {
    this.undoStack.push(this.level);
    this.level = resizeLevel(this.level, levelWidth(this.level) + delta);
    this.dirty = true;
    this.rebuildMap();
    this.toast(t('editor.width', { n: levelWidth(this.level) }));
  }

  private exportJson(): void {
    const json = serializeCustomLevel(this.level);
    const fileName = `${this.level.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'fase'}.json`;
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Sem download disponível: a área de transferência abaixo ainda ajuda.
    }
    navigator.clipboard?.writeText(json).catch(() => undefined);
    this.toast(t('editor.exported', { file: fileName }), COLORS.lightGreen);
  }

  private importJson(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      file
        .text()
        .then((text) => {
          const result = deserializeCustomLevel(text);
          if (!result.ok) {
            sfx.play('hurt');
            this.toast(t('editor.importError', { error: result.error }), COLORS.red);
            return;
          }
          this.undoStack.push(this.level);
          this.level = result.level;
          this.dirty = true;
          this.cameras.main.scrollX = 0;
          this.rebuildMap();
          sfx.play('confirm');
          this.toast(t('editor.imported', { name: result.level.name }), COLORS.lightGreen);
        })
        .catch(() => this.toast(t('editor.readError'), COLORS.red));
    };
    input.click();
  }

  /** Copia o código da fase (para mandar por mensagem); sem área de transferência, mostra para copiar. */
  private copyCode(): void {
    const code = encodeShareCode(this.level);
    const fallback = (): void => {
      window.prompt(t('editor.shareManual'), code);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(code)
        .then(() => {
          sfx.play('confirm');
          this.toast(t('editor.shareCopied', { n: code.length }), COLORS.lightGreen);
        })
        .catch(fallback);
    } else fallback();
  }

  /** Cola um código de fase recebido de outra pessoa. */
  private pasteCode(): void {
    const text = window.prompt(t('editor.sharePrompt'), '');
    if (!text) return;
    const result = decodeShareCode(text);
    if (!result.ok) {
      sfx.play('hurt');
      this.toast(t('editor.importError', { error: result.error }), COLORS.red);
      return;
    }
    this.undoStack.push(this.level);
    this.level = result.level;
    this.dirty = true;
    this.cameras.main.scrollX = 0;
    this.rebuildMap();
    sfx.play('confirm');
    this.toast(t('editor.imported', { name: result.level.name }), COLORS.lightGreen);
  }

  // -------------------------------------------------------------------------
  // Menu do editor
  // -------------------------------------------------------------------------

  /** Painel com título de seção (mesmo estilo das outras telas). */
  private section(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, title: string): void {
    g.fillStyle(0x000000, 0.35).fillRect(x + 2, y + 2, w, h);
    drawPanel(g, x, y, w, h, COLORS.ink, 0.96, COLORS.yellow, 1);
    g.fillStyle(0x333c57).fillRect(x + 1, y + 1, w - 2, 11);
    this.menuPanel?.add(pixelText(this, x + w / 2, y + 7, title, { size: 8, color: COLORS.gray, strokeThickness: 2 }).setOrigin(0.5).setScale(0.75));
  }

  private menuButton(x: number, y: number, label: string, action: () => void, opts: ConstructorParameters<typeof PixelButton>[5] = {}): PixelButton {
    const btn = new PixelButton(this, x, y, label, action, { padY: 3, ...opts });
    this.menuPanel?.add(btn);
    this.menuEntries.push({ obj: btn, w: btn.buttonWidth, h: 15, action });
    return btn;
  }

  private openMenu(focus = 0): void {
    if (this.menuPanel) return;
    this.painting = false;
    this.cursorRect.setVisible(false);
    this.ghost?.setVisible(false);
    // O aviso do topo não aparece por cima do menu.
    this.tweens.killTweensOf([this.toastText, this.toastPill]);
    this.toastText.setAlpha(0);
    this.toastPill.setAlpha(0);
    this.menuEntries = [];
    const W = GAME_WIDTH;
    const cx = W / 2;
    const panel = this.add.container(0, 0);
    this.menuPanel = panel;
    panel.add(this.add.rectangle(0, 0, W, GAME_HEIGHT, COLORS.ink, 0.88).setOrigin(0).setInteractive());
    panel.add(pixelText(this, cx, 14, t('editor.menuTitle'), { size: 12, color: COLORS.yellow }).setOrigin(0.5));
    const g = this.add.graphics();
    panel.add(g);

    const L = Math.round(cx - 222);
    const colW = 218;
    const R = L + colW + 8;
    // --- Fase: miniatura, nome, números e ações principais ---
    this.section(g, L, 28, colW, 174, t('editor.sec.level'));
    drawPanel(g, L + 7, 43, colW - 14, 23, COLORS.ink, 1, 0x566c86, 1);
    drawThumb(g, this.level, L + 8, 44, colW - 16, 21);
    panel.add(pixelText(this, L + 8, 72, `${this.level.name}${this.dirty ? '*' : ''}`, { size: 8, color: COLORS.white }).setOrigin(0, 0.5));
    const coins = countChar(this.level, 'o');
    const enemies = [...ENEMY_CHARS].reduce((n, c) => n + countChar(this.level, c), 0);
    panel.add(
      pixelText(this, L + 8, 84, `${t('editor.cols', { n: levelWidth(this.level) })}  ${t('editor.stats', { coins, enemies })}`, { size: 8, color: COLORS.gray, strokeThickness: 2 })
        .setOrigin(0, 0.5)
        .setScale(0.75),
    );
    const bw = 64;
    const col = (i: number): number => L + 8 + bw / 2 + (i % 3) * (bw + 5);
    const row = (i: number): number => 104 + Math.floor(i / 3) * 20;
    const main: [string, () => void, ConstructorParameters<typeof PixelButton>[5]][] = [
      [t('editor.btn.test'), () => this.closeMenu(() => this.playTest()), { variant: 'primary' }],
      [t('editor.btn.save'), () => this.closeMenu(() => this.save()), { variant: 'accent' }],
      [t('editor.btn.undo'), () => this.closeMenu(() => this.undo()), {}],
      [t('editor.btn.new'), () => this.closeMenu(() => this.newLevel()), {}],
      [t('editor.btn.sample'), () => this.closeMenu(() => this.loadSample()), {}],
      [t('editor.btn.rename'), () => this.closeMenu(() => this.rename()), {}],
    ];
    main.forEach(([label, action, opts], i) => this.menuButton(col(i), row(i), label, action, { minWidth: bw, padX: 4, ...opts }).setScale(this.fitScale(label, bw)));
    // Ajustes: tema e largura, sem fechar o menu.
    const sy = 151;
    const arrows = (y: number, label: string, value: string, swatch: number | null, dec: () => void, inc: () => void): void => {
      panel.add(pixelText(this, L + 8, y, label, { size: 8, color: COLORS.yellow, strokeThickness: 2 }).setOrigin(0, 0.5).setScale(0.75));
      this.menuButton(L + 66, y, '<', dec, { minWidth: 16, padX: 4 });
      this.menuButton(L + colW - 14, y, '>', inc, { minWidth: 16, padX: 4 });
      let tx = L + 76;
      if (swatch !== null) {
        drawPanel(g, tx, y - 4, 9, 9, swatch, 1, COLORS.white, 1);
        tx += 12;
      }
      const txt = pixelText(this, tx, y, value, { size: 8, strokeThickness: 2 }).setOrigin(0, 0.5);
      const room = L + colW - 26 - tx;
      if (txt.width > room) txt.setScale(room / txt.width);
      panel.add(txt);
    };
    arrows(sy + 1, t('editor.label.theme'), themeName(this.level.theme, THEME_NAMES[this.level.theme]), themeByKey(this.level.theme).skyTop, () => this.menuAdjust(() => this.cycleTheme(-1)), () => this.menuAdjust(() => this.cycleTheme(1)));
    arrows(sy + 20, t('editor.label.width'), t('editor.cols', { n: levelWidth(this.level) }), null, () => this.menuAdjust(() => this.resize(-10)), () => this.menuAdjust(() => this.resize(10)));
    g.fillStyle(0x333c57).fillRect(L + 6, 138, colW - 12, 1);

    // --- Slots salvos ---
    this.section(g, R, 28, colW, 112, t('editor.sec.slots'));
    for (let i = 0; i < EDITOR_SLOTS; i++) {
      const y = 44 + i * 31;
      const saved = this.slots[i];
      const current = i === this.slot;
      const card = this.add.container(R + colW / 2, y + 13);
      const cg = this.add.graphics();
      const draw = (hover: boolean): void => {
        cg.clear();
        drawPanel(cg, -colW / 2 + 7, -13, colW - 14, 27, hover ? 0x333c57 : 0x262b44, 1, current ? COLORS.yellow : hover ? 0x94b0c2 : 0x566c86, 1);
        if (saved) drawThumb(cg, saved, -colW / 2 + 10, -10, 72, 21);
        else {
          cg.fillStyle(0x1a1c2c).fillRect(-colW / 2 + 10, -10, 72, 21);
          cg.fillStyle(0x566c86);
          for (let k = 0; k < 72; k += 4) cg.fillRect(-colW / 2 + 10 + k, -10, 2, 1).fillRect(-colW / 2 + 10 + k, 10, 2, 1);
        }
      };
      draw(false);
      card.add(cg);
      const tx = -colW / 2 + 88;
      card.add(pixelText(this, tx, -6, t('editor.slot', { n: i + 1 }) + (current ? `  ${t('editor.slotEditing')}` : ''), { size: 8, color: current ? COLORS.yellow : COLORS.gray, strokeThickness: 2 }).setOrigin(0, 0.5).setScale(0.75));
      const name = pixelText(this, tx, 5, saved?.name ?? t('editor.empty'), { size: 8, color: saved ? COLORS.white : 0x566c86, strokeThickness: 2 }).setOrigin(0, 0.5);
      if (name.width > colW - 100) name.setScale((colW - 100) / name.width);
      card.add(name);
      card.setSize(colW - 14, 27).setInteractive({ useHandCursor: true });
      card.on('pointerover', () => draw(true));
      card.on('pointerout', () => draw(false));
      const open = (): void => this.closeMenu(() => this.loadSlot(i));
      card.on('pointerup', open);
      panel.add(card);
      this.menuEntries.push({ obj: card, w: colW - 14, h: 27, action: open });
    }

    // --- Compartilhar ---
    this.section(g, R, 146, colW, 56, t('editor.sec.share'));
    const sw = 102;
    const share: [string, () => void][] = [
      [t('editor.btn.copyCode'), () => this.closeMenu(() => this.copyCode())],
      [t('editor.btn.pasteCode'), () => this.closeMenu(() => this.pasteCode())],
      [t('editor.btn.export'), () => this.closeMenu(() => this.exportJson())],
      [t('editor.btn.import'), () => this.closeMenu(() => this.importJson())],
    ];
    share.forEach(([label, action], i) => this.menuButton(R + 7 + sw / 2 + (i % 2) * (sw + 2), 168 + Math.floor(i / 2) * 20, label, action, { minWidth: sw - 2, padX: 4 }).setScale(this.fitScale(label, sw - 2)));

    // --- Rodapé ---
    this.menuButton(cx - 5, 222, t('editor.btn.resume'), () => this.closeMenu(), { variant: 'accent', minWidth: 120, anchor: [1, 0.5] });
    this.menuButton(cx + 5, 222, t('editor.btn.exit'), () => this.exit(), { variant: 'danger', minWidth: 120, anchor: [0, 0.5] });
    panel.add(pixelText(this, cx, 244, t('editor.menuHint'), { size: 8, color: COLORS.gray, strokeThickness: 2, align: 'center' }).setOrigin(0.5).setScale(0.75));

    this.menuFocusGfx = this.add.graphics();
    panel.add(this.menuFocusGfx);
    this.addToUi(panel);
    this.menuFocus = Phaser.Math.Clamp(focus, 0, this.menuEntries.length - 1);
    this.drawMenuFocus();
    panel.setAlpha(0);
    this.tweens.add({ targets: panel, alpha: 1, duration: 120 });
  }

  /** Escala para o rótulo caber no botão (idiomas com palavras compridas). */
  private fitScale(label: string, width: number): number {
    const probe = pixelText(this, 0, 0, label, { size: 8 });
    const w = probe.width + 8;
    probe.destroy();
    return w > width ? Math.max(0.8, width / w) : 1;
  }

  /** Ajuste que muda a fase mas mantém o menu aberto (refeito com o valor novo). */
  private menuAdjust(change: () => void): void {
    const focus = this.menuFocus;
    change();
    this.menuPanel?.destroy();
    this.menuPanel = null;
    this.openMenu(focus);
    (this.menuPanel as Phaser.GameObjects.Container | null)?.setAlpha(1);
  }

  private drawMenuFocus(): void {
    const g = this.menuFocusGfx?.clear();
    const e = this.menuEntries[this.menuFocus];
    if (!g || !e) return;
    const x = Math.round(e.obj.x - e.w / 2 - 3);
    const y = Math.round(e.obj.y - e.h / 2 - 3);
    drawPanel(g, x, y, e.w + 6, e.h + 6, 0x000000, 0, COLORS.white, 1, 0.9);
  }

  /** Setas escolhem o botão mais próximo naquela direção; Enter/Espaço confirmam. */
  private menuKey(e: KeyboardEvent): void {
    const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      sfx.play('confirm');
      this.menuEntries[this.menuFocus]?.action();
      return;
    }
    const d = dirs[e.code];
    if (!d) return;
    e.preventDefault();
    const cur = this.menuEntries[this.menuFocus];
    let best = -1;
    let bestScore = Infinity;
    this.menuEntries.forEach((m, i) => {
      if (i === this.menuFocus) return;
      const dx = m.obj.x - cur.obj.x;
      const dy = m.obj.y - cur.obj.y;
      const along = dx * d[0] + dy * d[1];
      if (along <= 2) return;
      const across = Math.abs(dx * d[1]) + Math.abs(dy * d[0]);
      const score = along + across * 2.5;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0) {
      this.menuFocus = best;
      sfx.play('select');
      this.drawMenuFocus();
    }
  }

  private closeMenu(then?: () => void): void {
    // Espera um instante para o mesmo clique/tecla não desenhar no mapa.
    this.time.delayedCall(60, () => {
      this.menuPanel?.destroy();
      this.menuPanel = null;
      this.menuEntries = [];
      this.menuFocusGfx = null;
      then?.();
    });
  }

  private exit(): void {
    this.remember();
    this.scene.start('Modes');
  }
}

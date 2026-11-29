import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { ensurePixSkin } from '../gfx/skins';
import { createBackgroundTextures, createTileset, GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { InputHub } from '../input/controls';
import { GamepadSource, gamepads } from '../input/gamepad';
import { isTouchDevice, usingTouch } from '../input/touchState';
import { LEVELS, WORLDS } from '../levels';
import { SOLID_TILES, TILE_SIZE, parseLevel } from '../logic/levelParser';
import { findSkin } from '../logic/shop';
import { Player } from '../objects/Player';
import { type DialogueLine, type NpcId, NPCS, hubChatter } from '../story/story';
import { MISSIONS, availableFor, doneFor, objectiveTarget } from '../logic/missions';
import { findSkin as skinById } from '../logic/shop';
import { saveManager } from '../systems/saveManager';
import { DialogueBox } from '../ui/DialogueBox';
import { pixelText } from '../ui/text';
import { TouchControls } from '../ui/TouchControls';

/** Largura da vila em tiles (cresceu para caber o portal do Mundo 4). */
const W = 100;

/** Mapa da vila: chão com uma colina e algumas plataformas. */
function villageMap(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 17; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      let ch = '.';
      if (y >= 15) ch = '#';
      if (y === 14 && x >= 33 && x <= 39) ch = '#';
      if (y === 10 && x >= 34 && x <= 38) ch = '-';
      if ((x === 0 || x === W - 1) && y < 15) ch = 'X';
      row += ch;
    }
    rows.push(row);
  }
  return rows;
}

type InteractKind = 'npc' | 'portal' | 'shop' | 'board' | 'home';

interface Interactable {
  kind: InteractKind;
  x: number;
  y: number;
  npc?: NpcId;
  world?: number;
  label: Phaser.GameObjects.Text;
  /** Altura do aviso "Falar/Entrar" (acima do "!" dos NPCs e do telhado da loja). */
  promptY?: number;
}

/** Vila central: NPCs para conversar, a loja e os portais dos 3 mundos. */
export class HubScene extends Phaser.Scene {
  private player!: Player;
  private inputs!: InputHub;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private items: Interactable[] = [];
  private prompt!: Phaser.GameObjects.Text;
  private nearby: Interactable | null = null;
  private dialogue!: DialogueBox;
  private touch: TouchControls | null = null;
  private far!: Phaser.GameObjects.TileSprite;
  private near!: Phaser.GameObjects.TileSprite;
  private leaving = false;
  private markers = new Map<NpcId, Phaser.GameObjects.Text>();

  constructor() {
    super('Hub');
  }

  create(): void {
    // Depois do final da história, o vulcão acorda: cena de abertura do Mundo 4 (uma vez).
    const progress = saveManager.get();
    if (progress.unlockedLevels > WORLDS[3].firstLevel && !progress.storySeen.includes('world3')) {
      this.scene.start('Cutscene', { id: 'world3', next: { scene: 'Hub' } });
      return;
    }
    // Depois do vulcão, o chão se abre: cena de abertura do Mundo 5 (uma vez).
    if (progress.unlockedLevels > WORLDS[4].firstLevel && !progress.storySeen.includes('abyss')) {
      this.scene.start('Cutscene', { id: 'abyss', next: { scene: 'Hub' } });
      return;
    }
    this.items = [];
    this.markers = new Map();
    this.nearby = null;
    this.leaving = false;
    sfx.playMusic('menu');
    const theme = LEVELS[0].theme;
    const keys = createBackgroundTextures(this, theme);
    this.add.image(0, 0, keys.sky).setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setScrollFactor(0).setDepth(-30);
    this.far = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.far).setOrigin(0).setScrollFactor(0).setDepth(-20);
    this.near = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.near).setOrigin(0).setScrollFactor(0).setDepth(-10);

    const parsed = parseLevel(villageMap());
    const tilesetKey = createTileset(this, 'grass');
    const map = this.make.tilemap({ data: parsed.tiles, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const tileset = map.addTilesetImage(tilesetKey, tilesetKey, TILE_SIZE, TILE_SIZE, 0, 0);
    this.layer = map.createLayer(0, tileset!, 0, 0)!;
    this.layer.setCollision([...SOLID_TILES]);
    this.layer.forEachTile((tile) => {
      if (tile.index === 3) tile.setCollision(false, false, true, false);
    });

    this.drawVillage();
    const save = saveManager.get();

    // Portais dos mundos
    const portalX = [6, 48, 66, 80, 94];
    WORLDS.forEach((world, i) => {
      const x = portalX[i] * TILE_SIZE + 8;
      const open = save.unlockedLevels > world.firstLevel;
      const sprite = this.add.sprite(x, 14 * TILE_SIZE, 'warp').setDepth(2).play('warp-spin');
      if (!open) sprite.setTint(0x333c57).anims.pause();
      this.addItem('portal', x, 14 * TILE_SIZE, t('hub.portal', { n: world.id }), { world: i });
    });

    // NPCs
    const npcX: Record<NpcId, number> = { elder: 14, lumi: 24, captain: 42, astro: 57 };
    for (const id of Object.keys(npcX) as NpcId[]) {
      const x = npcX[id] * TILE_SIZE + 8;
      const visible = id === 'elder' || id === 'lumi' || (id === 'captain' && save.unlockedLevels > 5) || (id === 'astro' && save.unlockedLevels > 10);
      if (!visible) continue;
      // Ancorado pelos pés no chão da vila (topo da linha 15); com o centro na linha 14 eles flutuavam.
      this.add.sprite(x, 15 * TILE_SIZE, NPCS[id].texture, 0).setOrigin(0.5, 1).setDepth(3).play(`npc-${id}-idle`);
      // O aviso "Falar" fica acima do marcador "!"/"?" para não sobrepor.
      this.addItem('npc', x, 14 * TILE_SIZE, t(NPCS[id].nameKey), { npc: id, promptY: 14 * TILE_SIZE - 56 });
      // Marcador: "!" = missão nova, "?" = missão concluída para entregar.
      const mark = pixelText(this, x, 14 * TILE_SIZE - 38, '', { size: 10, color: COLORS.yellow }).setOrigin(0.5).setDepth(5);
      this.tweens.add({ targets: mark, y: mark.y - 3, duration: 400, yoyo: true, repeat: -1 });
      this.markers.set(id, mark);
    }
    this.refreshMarkers();

    // Quadro de missões
    const bx = 36 * TILE_SIZE + 8;
    const board = this.add.graphics().setDepth(1);
    board.fillStyle(0x5e3a28).fillRect(bx - 2, 12 * TILE_SIZE + 16, 4, 16).fillRect(bx - 14, 12 * TILE_SIZE, 28, 18);
    board.fillStyle(0xffcd75).fillRect(bx - 12, 12 * TILE_SIZE + 2, 24, 14);
    board.fillStyle(0x1a1c2c).fillRect(bx - 9, 12 * TILE_SIZE + 5, 18, 1).fillRect(bx - 9, 12 * TILE_SIZE + 9, 14, 1).fillRect(bx - 9, 12 * TILE_SIZE + 13, 16, 1);
    this.addItem('board', bx, 13 * TILE_SIZE, t('mission.board'));

    // Casa do Pix (quarto com a prateleira de troféus)
    this.addItem('home', 18 * TILE_SIZE + 8, 14 * TILE_SIZE, t('hub.home'), { promptY: 15 * TILE_SIZE - 56 - 24 - 8 });
    this.items[this.items.length - 1].label.setVisible(false);

    // Loja
    // A casa já tem a placa "LOJA": sem nome flutuante, e o aviso fica acima do telhado.
    this.addItem('shop', 30 * TILE_SIZE + 8, 14 * TILE_SIZE, t('hub.shop'), { promptY: 15 * TILE_SIZE - 54 - 24 - 8 });
    this.items[this.items.length - 1].label.setVisible(false);

    // Jogador
    const skin = findSkin(save.equippedSkin);
    const startX = (this.registry.get('hub-x') as number | undefined) ?? 10 * TILE_SIZE;
    this.player = new Player(this, startX, 13 * TILE_SIZE, ensurePixSkin(this, skin.id, skin.colors));
    this.physics.add.collider(this.player, this.layer);
    this.physics.world.gravity.y = 950;
    this.physics.world.setBounds(0, 0, W * TILE_SIZE, 17 * TILE_SIZE);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, W * TILE_SIZE, 17 * TILE_SIZE);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.fadeIn(400, 26, 28, 44);

    this.inputs = new InputHub(this, 'single', { ...saveManager.get().access.keys });
    this.inputs.extraSources.push(new GamepadSource('single'));
    this.inputs.reset();

    // Interface
    this.add.rectangle(0, 0, GAME_WIDTH, 20, COLORS.ink, 0.7).setOrigin(0).setScrollFactor(0).setDepth(100);
    pixelText(this, 8, 6, t('hub.title'), { size: 8, color: COLORS.yellow }).setScrollFactor(0).setDepth(101);
    this.add.image(GAME_WIDTH - 130, 10, 'coin', 0).setScrollFactor(0).setDepth(101);
    pixelText(this, GAME_WIDTH - 122, 6, String(save.wallet), { size: 8, color: COLORS.yellow }).setScrollFactor(0).setDepth(101);
    // No celular não há Esc: o rótulo vira um botão de toque para voltar ao menu.
    const touch = usingTouch();
    const menuLabel = pixelText(this, GAME_WIDTH - 8, touch ? 3 : 6, t(touch ? 'hub.menuTouch' : 'hub.menu'), { size: 8, color: touch ? COLORS.white : COLORS.gray })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(101);
    if (touch) menuLabel.setPadding(4, 3, 4, 3).setBackgroundColor('#333c57');
    menuLabel.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (!this.dialogue.busy) this.leave('Menu');
    });
    this.prompt = pixelText(this, 0, 0, '', { size: 8, color: COLORS.yellow }).setOrigin(0.5).setDepth(50).setVisible(false);
    this.prompt.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.interact());

    this.dialogue = new DialogueBox(this);
    if (isTouchDevice() || usingTouch()) this.touch = new TouchControls(this, { dash: '!' });

    const kb = this.input.keyboard;
    for (const key of ['keydown-DOWN', 'keydown-S', 'keydown-E', 'keydown-ENTER']) kb?.on(key, () => this.interact());
    kb?.on('keydown-ESC', () => this.leave('Menu'));
  }

  private addItem(kind: InteractKind, x: number, y: number, name: string, extra: Partial<Interactable> = {}): void {
    const label = pixelText(this, x, y - 26, name, { size: 8, color: kind === 'portal' ? COLORS.cyan : COLORS.white }).setOrigin(0.5).setDepth(4);
    this.items.push({ kind, x, y, label, ...extra });
  }

  /** Casas, árvores e postes desenhados com formas simples. */
  private drawVillage(): void {
    const g = this.add.graphics().setDepth(-5);
    const ground = 15 * TILE_SIZE;
    const house = (x: number, w: number, h: number, wall: number, roof: number) => {
      g.fillStyle(wall).fillRect(x, ground - h, w, h);
      g.fillStyle(0x1a1c2c).fillRect(x, ground - h, w, 2);
      g.fillStyle(roof).fillTriangle(x - 6, ground - h, x + w / 2, ground - h - 24, x + w + 6, ground - h);
      g.fillStyle(0x5e3a28).fillRect(x + w / 2 - 6, ground - 20, 12, 20);
      g.fillStyle(0xffcd75).fillRect(x + 6, ground - h + 10, 10, 8).fillRect(x + w - 16, ground - h + 10, 10, 8);
    };
    house(11 * TILE_SIZE, 64, 48, 0xc4cfdb, 0xb13e53);
    // Casa do Pix: verde como o capacete dele, telhado laranja como o cachecol.
    house(16 * TILE_SIZE, 80, 56, 0xa7f070, 0xef7d57);
    g.fillStyle(0x5e3a28).fillRect(16 * TILE_SIZE + 26, ground - 72, 28, 12);
    pixelText(this, 16 * TILE_SIZE + 40, ground - 66, 'PIX', { size: 8, color: COLORS.yellow, strokeThickness: 0 }).setOrigin(0.5).setDepth(-4);
    // Caixa de correio
    g.fillStyle(0x566c86).fillRect(21 * TILE_SIZE + 6, ground - 16, 2, 16);
    g.fillStyle(0x3b5dc9).fillRect(21 * TILE_SIZE + 2, ground - 22, 10, 7);
    g.fillStyle(0xb13e53).fillRect(21 * TILE_SIZE + 11, ground - 24, 2, 5);
    house(27 * TILE_SIZE, 80, 54, 0xffcd75, 0x3b5dc9);
    house(53 * TILE_SIZE, 64, 50, 0x94b0c2, 0x5d275d);
    pixelText(this, 27 * TILE_SIZE + 40, ground - 40, t('shop.title'), { size: 8, color: COLORS.ink, strokeThickness: 0 }).setOrigin(0.5).setDepth(-4);
    for (const tx of [3, 44, 61, 69, 77, 89, 97]) {
      const x = tx * TILE_SIZE;
      g.fillStyle(0x5e3a28).fillRect(x - 3, ground - 26, 6, 26);
      g.fillStyle(0x257179).fillCircle(x + 2, ground - 32, 14);
      g.fillStyle(0x38b764).fillCircle(x, ground - 34, 14);
      g.fillStyle(0xa7f070).fillCircle(x - 4, ground - 38, 6);
    }
    this.drawVillageDetails(g, ground);
    // Telescópio da Dra. Órbita
    g.fillStyle(0x566c86).fillRect(60 * TILE_SIZE, ground - 30, 4, 30);
    g.fillStyle(0x94b0c2).fillRect(60 * TILE_SIZE - 10, ground - 38, 24, 8);
  }

  /** Postes, cercas, flores, moinho, feira e enfeites temáticos perto de cada portal. */
  private drawVillageDetails(g: Phaser.GameObjects.Graphics, ground: number): void {
    const T = TILE_SIZE;
    // Postes com luz que pisca devagar
    for (const tx of [9, 26, 46, 63, 79, 92]) {
      const x = tx * T;
      g.fillStyle(0x333c57).fillRect(x - 1, ground - 34, 3, 34).fillRect(x - 4, ground - 36, 9, 3);
      const light = this.add.circle(x + 0.5, ground - 39, 3, 0xffcd75).setDepth(-4);
      const halo = this.add.circle(x + 0.5, ground - 39, 9, 0xffcd75, 0.18).setDepth(-5);
      this.tweens.add({ targets: [light, halo], alpha: 0.5, duration: 1400 + tx * 10, yoyo: true, repeat: -1 });
    }
    // Cercas de madeira
    const fence = (tx0: number, tx1: number): void => {
      for (let x = tx0 * T; x <= tx1 * T; x += 8) g.fillStyle(0xa8714a).fillRect(x, ground - 12, 3, 12);
      g.fillStyle(0x8b5a3c).fillRect(tx0 * T, ground - 9, (tx1 - tx0) * T + 3, 2).fillRect(tx0 * T, ground - 4, (tx1 - tx0) * T + 3, 2);
    };
    fence(1, 4);
    fence(58, 60);
    // Canteiros de flores
    const flowers = (tx: number, n: number): void => {
      for (let i = 0; i < n; i++) {
        const x = tx * T + i * 5;
        g.fillStyle(0x38b764).fillRect(x + 1, ground - 5, 1, 5);
        g.fillStyle([0xb13e53, 0xffcd75, 0xf4f4f4, 0x41a6f6][i % 4]).fillRect(x, ground - 7, 3, 3);
      }
    };
    flowers(22, 6);
    flowers(42, 4);
    flowers(50, 7);
    // Banco
    g.fillStyle(0x8b5a3c).fillRect(52 * T - 30, ground - 9, 24, 3).fillRect(52 * T - 30, ground - 15, 24, 2);
    g.fillStyle(0x5e3a28).fillRect(52 * T - 28, ground - 6, 2, 6).fillRect(52 * T - 10, ground - 6, 2, 6);
    // Moinho entre os portais 3 e 4
    const mx = 72 * T + 8;
    g.fillStyle(0xc4cfdb).fillTriangle(mx - 14, ground, mx + 14, ground, mx, ground - 56);
    g.fillStyle(0x94b0c2).fillRect(mx - 4, ground - 14, 8, 14);
    g.fillStyle(0xb13e53).fillTriangle(mx - 8, ground - 52, mx + 8, ground - 52, mx, ground - 64);
    const blades = this.add.container(mx, ground - 50).setDepth(-4);
    for (let i = 0; i < 4; i++) blades.add(this.add.rectangle(0, 0, 4, 30, 0xf4f4f4).setOrigin(0.5, 1).setAngle(i * 90));
    blades.add(this.add.circle(0, 0, 3, 0x5e3a28));
    this.tweens.add({ targets: blades, angle: 360, duration: 6000, repeat: -1 });
    // Horta
    for (let i = 0; i < 6; i++) {
      g.fillStyle(0x5e3a28).fillRect(74 * T + i * 9, ground - 3, 7, 3);
      g.fillStyle(0x38b764).fillRect(74 * T + i * 9 + 2, ground - 8, 3, 5);
      g.fillStyle(0xef7d57).fillRect(74 * T + i * 9 + 2, ground - 9, 3, 2);
    }
    // Barraca de feira entre os portais 4 e 5
    const sx = 84 * T;
    g.fillStyle(0x8b5a3c).fillRect(sx, ground - 30, 3, 30).fillRect(sx + 45, ground - 30, 3, 30).fillRect(sx, ground - 14, 48, 14);
    for (let i = 0; i < 6; i++) g.fillStyle(i % 2 ? 0xf4f4f4 : 0xb13e53).fillRect(sx - 3 + i * 9, ground - 38, 9, 9);
    for (const [dx, c] of [[8, 0xef7d57], [18, 0xffcd75], [28, 0xa7f070], [38, 0xb13e53]] as const) g.fillStyle(c).fillCircle(sx + dx, ground - 17, 3);
    // Enfeites temáticos perto dos portais
    const P = (tx: number) => tx * T + 8;
    // Mundo 2: montinho de neve e boneco de neve
    g.fillStyle(0xf4f4f4).fillEllipse(P(48) + 22, ground - 2, 20, 6).fillCircle(P(48) - 22, ground - 6, 6).fillCircle(P(48) - 22, ground - 15, 4);
    g.fillStyle(0xef7d57).fillRect(P(48) - 20, ground - 15, 3, 1);
    // Mundo 3: antena de rádio apontada para o céu
    g.fillStyle(0x566c86).fillRect(P(66) + 22, ground - 26, 2, 26);
    g.fillStyle(0x94b0c2).fillEllipse(P(66) + 23, ground - 28, 14, 6);
    const blink = this.add.circle(P(66) + 23, ground - 33, 2, 0xb13e53).setDepth(-4);
    this.tweens.add({ targets: blink, alpha: 0.1, duration: 500, yoyo: true, repeat: -1 });
    // Mundo 4: rochas com brasas
    g.fillStyle(0x333c57).fillEllipse(P(80) - 22, ground - 4, 16, 9).fillEllipse(P(80) + 24, ground - 3, 12, 7);
    const ember = this.add.ellipse(P(80) - 22, ground - 6, 8, 3, 0xef7d57, 0.7).setDepth(-4);
    this.tweens.add({ targets: ember, alpha: 0.2, duration: 700, yoyo: true, repeat: -1 });
    // Mundo 5: rachadura brilhante no chão e cristais nascendo
    g.fillStyle(0x1a1c2c).fillRect(P(94) - 30, ground - 1, 60, 2);
    const crack = this.add.rectangle(P(94), ground, 56, 1, 0x73eff7).setDepth(-4);
    this.tweens.add({ targets: crack, alpha: 0.3, duration: 800, yoyo: true, repeat: -1 });
    const crystal = (x: number, h: number, c: number): void => {
      g.fillStyle(0x1a1c2c).fillTriangle(x - 5, ground, x, ground - h - 2, x + 5, ground);
      g.fillStyle(c).fillTriangle(x - 3, ground, x, ground - h, x + 3, ground);
    };
    crystal(P(94) - 24, 14, 0x73eff7);
    crystal(P(94) - 18, 9, 0xd9a0ff);
    crystal(P(94) + 20, 16, 0xd9a0ff);
    crystal(P(94) + 27, 10, 0x73eff7);
  }

  private interact(): void {
    if (this.dialogue.busy || this.leaving) return;
    const item = this.nearby;
    if (!item) return;
    sfx.play('select');
    const save = saveManager.get();
    switch (item.kind) {
      case 'npc':
        this.dialogue.play(this.npcLines(item.npc!), () => this.refreshMarkers());
        break;
      case 'portal': {
        const world = WORLDS[item.world!];
        if (save.unlockedLevels > world.firstLevel) {
          sfx.play('confirm');
          this.leave('WorldMap', { world: item.world, from: 'Hub' });
        } else {
          this.dialogue.play([{ speaker: 'elder', key: 'hub.locked' }]);
        }
        break;
      }
      case 'shop':
        this.leave('Shop', { from: 'Hub' });
        break;
      case 'board':
        this.leave('MissionLog', { from: 'Hub' });
        break;
      case 'home':
        this.leave('PixRoom');
        break;
    }
  }

  /** O que o NPC diz: entrega missões concluídas, oferece novas, lembra as ativas ou conversa. */
  private npcLines(npc: NpcId): DialogueLine[] {
    const save = saveManager.get();
    const done = doneFor(save.missions, npc)[0];
    if (done) {
      const reward = saveManager.claimMission(done.id);
      const title = t(`mission.${done.id}.title`);
      const lines: DialogueLine[] = [{ speaker: npc, key: 'mission.thanks', params: { title } }];
      if (reward) {
        sfx.play('extraLife');
        lines.push({ speaker: npc, key: 'mission.reward', params: { coins: reward.coins } });
        if (reward.skin) lines.push({ speaker: npc, key: 'mission.rewardSkin', params: { skin: skinById(reward.skin).name } });
      }
      return lines;
    }
    const offer = availableFor(save.missions, npc, save.unlockedLevels)[0];
    if (offer) {
      saveManager.acceptMission(offer.id);
      return [
        { speaker: npc, key: `mission.${offer.id}.offer` },
        { speaker: npc, key: 'mission.accepted', params: { title: t(`mission.${offer.id}.title`) } },
      ];
    }
    const active = MISSIONS.find((m) => m.giver === npc && save.missions.missions[m.id]?.status === 'active');
    if (active && Math.random() < 0.5) {
      const prog = save.missions.missions[active.id];
      return [{ speaker: npc, key: 'mission.reminder', params: { title: t(`mission.${active.id}.title`), progress: `${prog.progress}/${objectiveTarget(active.objective)}` } }];
    }
    return hubChatter(npc, save.unlockedLevels, save.stats.bossEclipse > 0, save.storySeen.includes('world4'), save.storySeen.includes('world5'));
  }

  private refreshMarkers(): void {
    const save = saveManager.get();
    for (const [npc, mark] of this.markers) {
      const text = doneFor(save.missions, npc).length > 0 ? '?' : availableFor(save.missions, npc, save.unlockedLevels).length > 0 ? '!' : '';
      mark.setText(text);
    }
  }

  private leave(scene: string, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.registry.set('hub-x', this.player.x);
    this.cameras.main.fadeOut(300, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(scene, data));
  }

  update(_t: number, delta: number): void {
    const dt = Math.min(delta, 50);
    this.touch?.update();
    const cam = this.cameras.main;
    this.far.tilePositionX = cam.scrollX * 0.15;
    this.near.tilePositionX = cam.scrollX * 0.35;

    const input = this.inputs.read(0);
    // Na vila, o dash (e o botão "!") serve para interagir.
    if (input.dashPressed) this.interact();
    if (this.inputs.consumePause() && !this.dialogue.open) this.leave('Menu');
    const frozen = this.dialogue.open || this.leaving;
    this.player.frozen = frozen;
    this.player.update({ ...input, dashPressed: false, chargeHeld: false, jumpPressed: frozen ? false : input.jumpPressed }, dt);

    // Interação mais próxima
    const p = this.player;
    this.nearby = this.items.find((i) => Math.abs(i.x - p.x) < 20 && Math.abs(i.y - p.y) < 24) ?? null;
    for (const i of this.items) i.label.setAlpha(i === this.nearby ? 1 : 0.6);
    if (this.nearby && !frozen) {
      const verb = this.nearby.kind === 'npc' ? t('hub.talk') : t('hub.enter');
      const key = usingTouch() || gamepads.connectedCount > 0 ? '!' : '↓';
      this.prompt.setText(`${key} ${verb}`).setPosition(this.nearby.x, this.nearby.promptY ?? this.nearby.y - 40).setVisible(true);
    } else {
      this.prompt.setVisible(false);
    }
  }
}

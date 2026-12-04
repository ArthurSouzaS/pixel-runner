import Phaser from 'phaser';
import { t, tOr } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH, createBackgroundTextures } from '../gfx/textures';
import { LEVELS, WORLDS } from '../levels';
import { ensurePixSkin } from '../gfx/skins';
import { findSkin } from '../logic/shop';
import { saveManager } from '../systems/saveManager';
import { STAT_LABELS, type StatKey, formatStat } from '../logic/stats';
import { statLabel } from '../i18n/data';
import { totalStars } from '../logic/stars';
import { ACHIEVEMENTS } from '../logic/achievements';
import { isTouchDevice } from '../input/touchState';
import { onTap } from '../ui/tap';
import { pixelText } from '../ui/text';

/** Uma linha dos créditos. */
type Line =
  | { kind: 'title' }
  | { kind: 'header'; key: string }
  | { kind: 'text'; text: string; color?: number }
  | { kind: 'icons'; textures: string[] }
  | { kind: 'gap'; h: number }
  | { kind: 'name'; text: string }
  | { kind: 'stat'; label: string; value: string };

const header = (key: string): Line => ({ kind: 'header', key });
const text = (s: string, color?: number): Line => ({ kind: 'text', text: s, color });
const gap = (h = 18): Line => ({ kind: 'gap', h });

const BOSSES: [string, string][] = [
  ['core', 'NÚCLEO ANCESTRAL'],
  ['storm', 'TEMPESTADE RUBRA'],
  ['eclipse', 'O ECLIPSE'],
  ['colossus', 'COLOSSO DE CRISTAL'],
  ['tree', 'ÁRVORE ANCIÃ'],
  ['titan', 'TITÃ DE AÇO'],
  ['scarab', 'ESCARAVELHO DOURADO'],
  ['baron', 'BARÃO ESPECTRAL'],
  ['pudding', 'REI PUDIM'],
  ['sentinel', 'SENTINELA DA NÉVOA'],
];

function creditLines(): Line[] {
  const worlds = WORLDS.length;
  return [
    { kind: 'title' },
    text(t('credits.subtitle'), COLORS.gray),
    gap(40),
    header('credits.creation'),
    text('Arthur Souza Soares'),
    gap(),
    header('credits.cast'),
    text(`Pix · ${t('npc.elder')} · ${t('npc.lumi')}`),
    text(`${t('npc.captain')} · ${t('npc.astro')}`),
    text(t('npc.vulto'), COLORS.red),
    gap(),
    header('credits.bosses'),
    { kind: 'icons', textures: BOSSES.map(([id]) => `boss-icon-${id}`) },
    ...BOSSES.map(([id, name]) => text(id === 'eclipse' ? t('boss.eclipse') : tOr(`boss.${id}`, name), COLORS.white)),
    text(`${tOr('boss.orelha', 'ORELHA, O GUARDIÃO')} · ${tOr('boss.vulto', 'CAPITÃO VULTO')}`, COLORS.yellow),
    text(tOr('boss.reflexo', 'REFLEXO'), COLORS.yellow),
    gap(),
    header('credits.worlds'),
    ...WORLDS.map((w, i) => text(`${i + 1}. ${tOr(`world.${w.id}`, w.name)}`, i % 2 ? COLORS.white : COLORS.lightGreen)),
    gap(),
    header('credits.levels'),
    text(t('credits.levelsText', { levels: LEVELS.length, worlds })),
    text(t('credits.modesText')),
    gap(),
    header('credits.art'),
    text(t('credits.artText')),
    gap(),
    header('credits.music'),
    text(t('credits.musicText')),
    gap(),
    header('credits.tech'),
    text('Phaser 3 · TypeScript · Vite · Vitest'),
    gap(),
    header('credits.font'),
    text('Press Start 2P (SIL Open Font License)'),
    text('Fusion Pixel Font (SIL Open Font License)'),
    gap(40),
    ...journeyLines(),
    gap(50),
    text(t('credits.thanks'), COLORS.yellow),
    gap(30),
  ];
}

/** Estatísticas mostradas em "Sua jornada" (na ordem). */
const JOURNEY_STATS: StatKey[] = ['playSeconds', 'levelsCleared', 'coins', 'enemies', 'jumps', 'maxCombo', 'deaths'];

/** "Sua jornada": o nome do jogador como estrela do filme e os números da aventura dele. */
function journeyLines(): Line[] {
  const save = saveManager.get();
  const label = (k: StatKey) => statLabel(k, STAT_LABELS.find(([key]) => key === k)?.[1] ?? k);
  return [
    header('credits.journey'),
    text(t('credits.starring'), COLORS.gray),
    { kind: 'name', text: save.playerName || 'PIX' },
    gap(8),
    ...JOURNEY_STATS.map((k) => ({ kind: 'stat', label: label(k), value: formatStat(k, save.stats[k] ?? 0) }) as Line),
    { kind: 'stat', label: t('credits.stars'), value: `${totalStars(save.stars)}/${LEVELS.length * 3}` },
    { kind: 'stat', label: t('credits.achievements'), value: `${save.achievements.length}/${ACHIEVEMENTS.length}` },
  ];
}

/** Altura (px) que cada tipo de linha ocupa. */
function lineHeight(l: Line): number {
  switch (l.kind) {
    case 'title':
      return 40;
    case 'header':
      return 16;
    case 'text':
      return 13;
    case 'icons':
      return 30;
    case 'gap':
      return l.h;
    case 'name':
      return 22;
    case 'stat':
      return 12;
  }
}

/** Faixas de cinema (em cima e embaixo). */
const BAR = 24;
/** Velocidade da rolagem (px por segundo). */
const SPEED = 22;
/** Tempo de cada cenário de fundo antes do próximo (ms). */
const BACKDROP_MS = 5200;
/** Física do Pix que corre embaixo dos créditos. */
const GRAVITY = 1100;
const JUMP_V = -360;
const DOUBLE_V = -320;
/** Velocidade das moedas e dos amiguinhos passando (px/s). */
const COIN_SPEED = 80;
const WALKER_SPEED = 105;
/** Altura da faixa de chão em que o Pix corre (acima da faixa preta de baixo). */
const GROUND_H = 12;
/** Moedas: sempre fileiras de 4, no mesmo ritmo, alternando no chão e na altura de um pulo. */
const COIN_ROW = 4;
const COIN_GAP = 18;
const COIN_EVERY = 2400;
const COIN_HEIGHTS = [10, 50];
/** Tempo do final (Pix e amigos + fogos) antes da cena depois dos créditos (ms). */
const FINALE_MS = 8000;
const FIREWORK_COLORS = [COLORS.yellow, COLORS.red, COLORS.cyan, COLORS.lightGreen, COLORS.orange, COLORS.white];

type Phase = 'roll' | 'finale' | 'teaser' | 'done';

/**
 * Créditos como fim de filme: faixas pretas de cinema, o fundo passando pelos cenários dos
 * mundos e os textos surgindo e sumindo perto das faixas. Embaixo, o Pix corre e o jogador
 * pode fazê-lo pular (toque, Espaço, ↑) para pegar moedas e quicar nos amiguinhos que passam
 * — sem perigo nenhum; as moedas vão para a carteira. No rolo entra "Sua jornada", com o nome
 * e os números do jogador. No fim, o Pix encontra os amigos sob fogos de artifício e, depois,
 * uma cena curta no escuro provoca o que vem por aí. Esc/Enter ou "Sair" voltam ao menu.
 */
export class CreditsScene extends Phaser.Scene {
  private roll!: Phaser.GameObjects.Container;
  private rollHeight = 0;
  private layers: { far: Phaser.GameObjects.TileSprite; near: Phaser.GameObjects.TileSprite; sky: Phaser.GameObjects.Image }[] = [];
  private backdropIndex = 0;
  private backdropTimer = 0;
  private scroll = 0;
  private phase: Phase = 'roll';
  private leaving = false;

  private pix!: Phaser.GameObjects.Sprite;
  private pixKey = 'pix';
  private pixY = 0;
  private vy = 0;
  private airJumps = 1;
  private groundY = 0;
  private coins: Phaser.GameObjects.Sprite[] = [];
  private walkers: Phaser.GameObjects.Sprite[] = [];
  private coinTimer = 0;
  private coinRow = 0;
  private ground!: Phaser.GameObjects.TileSprite;
  private walkerTimer = 0;
  private coinsGot = 0;
  private friendsGot = 0;
  private deposited = false;
  private coinText!: Phaser.GameObjects.Text;
  private friendText!: Phaser.GameObjects.Text;

  constructor() {
    super('Credits');
  }

  create(): void {
    this.layers = [];
    this.backdropIndex = 0;
    this.backdropTimer = 0;
    // O título já começa entrando (não espera a tela vazia rolar).
    this.scroll = 70;
    this.phase = 'roll';
    this.leaving = false;
    this.coins = [];
    this.walkers = [];
    this.coinTimer = 1800;
    this.coinRow = 0;
    this.walkerTimer = 6000;
    this.coinsGot = 0;
    this.friendsGot = 0;
    this.deposited = false;
    sfx.playMusic('credits');
    this.cameras.main.setBackgroundColor(0x1a1c2c);
    this.showBackdrop(0, true);
    // Vinheta escura nas bordas para o texto se destacar.
    const shade = this.add.graphics().setDepth(5);
    shade.fillStyle(0x1a1c2c, 0.4).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    // Faixa central mais escura em degradê (sem bordas duras).
    for (let i = 0; i < 8; i++) {
      const w = 320 - i * 28;
      shade.fillStyle(0x1a1c2c, 0.06).fillRect(GAME_WIDTH / 2 - w / 2, 0, w, GAME_HEIGHT);
    }

    this.buildRoll();

    // Pix correndo embaixo (o jogador controla os pulos).
    const skin = findSkin(saveManager.get().equippedSkin);
    this.pixKey = ensurePixSkin(this, skin.id, skin.colors);
    this.groundY = GAME_HEIGHT - BAR - GROUND_H;
    this.ground = this.add.tileSprite(0, this.groundY, GAME_WIDTH, GROUND_H, this.groundTexture()).setOrigin(0).setDepth(13);
    this.pixY = this.groundY;
    this.vy = 0;
    this.pix = this.add.sprite(-20, this.groundY, this.pixKey, 0).setOrigin(0.5, 1).setScale(2).setDepth(15);
    this.pix.play(`${this.pixKey}-run`);
    this.tweens.add({ targets: this.pix, x: 64, duration: 1400, delay: 600, ease: 'Sine.easeOut' });

    // Faixas de cinema entrando
    const top = this.add.rectangle(0, 0, GAME_WIDTH, BAR, 0x000000).setOrigin(0).setDepth(20).setScale(1, 0);
    const bottom = this.add.rectangle(0, GAME_HEIGHT, GAME_WIDTH, BAR, 0x000000).setOrigin(0, 1).setDepth(20).setScale(1, 0);
    this.tweens.add({ targets: [top, bottom], scaleY: 1, duration: 900, ease: 'Quad.easeOut' });
    this.buildBarHud();
    this.cameras.main.fadeIn(800, 0, 0, 0);

    this.time.delayedCall(500, () => {
      this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
      this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (this.phase === 'done') this.back();
        // A faixa de baixo tem o botão "Sair": tocar nela não pula.
        else if (p.worldY < GAME_HEIGHT - BAR) this.jump();
      });
    });
  }

  /** Monta o rolo de textos que sobe pela tela. */
  private buildRoll(): void {
    this.roll = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT).setDepth(10);
    let y = 0;
    for (const line of creditLines()) {
      if (line.kind === 'title') {
        const title = pixelText(this, 0, y, 'PIXEL RUNNER', { size: 24, color: COLORS.yellow, strokeThickness: 5 }).setOrigin(0.5, 0);
        title.setShadow(2, 2, '#5d275d', 0, true, true);
        this.roll.add(title);
      } else if (line.kind === 'header') {
        this.roll.add(pixelText(this, 0, y, t(line.key), { size: 8, color: COLORS.cyan }).setOrigin(0.5, 0));
        // Fio decorativo abaixo do título da seção.
        this.roll.add(this.add.rectangle(0, y + 12, 60, 1, COLORS.cyan, 0.5));
      } else if (line.kind === 'text') {
        this.roll.add(pixelText(this, 0, y, line.text, { size: 8, color: line.color ?? COLORS.white, align: 'center' }).setOrigin(0.5, 0));
      } else if (line.kind === 'icons') {
        const n = line.textures.length;
        line.textures.forEach((tex, i) => this.roll.add(this.add.image((i - (n - 1) / 2) * 26, y + 12, tex).setScale(1.5)));
      } else if (line.kind === 'name') {
        // O nome do jogador, grande, como a estrela do filme.
        const name = pixelText(this, 0, y, line.text, { size: 16, color: COLORS.yellow, strokeThickness: 4 }).setOrigin(0.5, 0);
        name.setShadow(2, 2, '#5d275d', 0, true, true);
        this.roll.add(name);
        const w = name.width / 2 + 14;
        this.roll.add(this.add.image(-w, y + 8, 'star-big', 0));
        this.roll.add(this.add.image(w, y + 8, 'star-big', 0));
      } else if (line.kind === 'stat') {
        // Nome à esquerda, valor à direita e uma linha pontilhada entre eles.
        const label = pixelText(this, -110, y, line.label, { size: 8, color: COLORS.gray }).setOrigin(0, 0);
        const value = pixelText(this, 110, y, line.value, { size: 8, color: COLORS.white }).setOrigin(1, 0);
        const from = -110 + label.width + 4;
        const to = 110 - value.width - 4;
        for (let x = from; x < to; x += 4) this.roll.add(this.add.rectangle(x, y + 6, 1, 1, COLORS.gray, 0.6));
        this.roll.add([label, value]);
      }
      y += lineHeight(line);
    }
    this.rollHeight = y;
  }

  /** Contadores na faixa de cima e dicas/botão de sair na de baixo. */
  private buildBarHud(): void {
    const touch = isTouchDevice();
    const show = (o: Phaser.GameObjects.Components.Alpha) => this.tweens.add({ targets: o, alpha: 1, delay: 1500, duration: 600 });
    const cy = BAR / 2;
    const coin = this.add.sprite(14, cy, 'coin', 0).setDepth(21).setAlpha(0);
    coin.play('coin-spin');
    this.coinText = pixelText(this, 24, cy, '0', { size: 8, color: COLORS.yellow }).setOrigin(0, 0.5).setDepth(21).setAlpha(0);
    const heart = this.add.image(62, cy, 'heart').setDepth(21).setAlpha(0);
    this.friendText = pixelText(this, 72, cy, '0', { size: 8, color: COLORS.red }).setOrigin(0, 0.5).setDepth(21).setAlpha(0);
    [coin, this.coinText, heart, this.friendText].forEach(show);

    const by = GAME_HEIGHT - BAR / 2;
    const hint = pixelText(this, 8, by, t(touch ? 'credits.jumpHintTouch' : 'credits.jumpHint'), { size: 8, color: COLORS.gray }).setOrigin(0, 0.5).setDepth(21).setAlpha(0);
    show(hint);
    // A dica some depois de um tempo (ou no primeiro pulo).
    this.time.delayedCall(14000, () => this.tweens.add({ targets: hint, alpha: 0, duration: 800 }));
    hint.setData('hint', true);
    this.data.set('hint', hint);

    const skip = pixelText(this, GAME_WIDTH - 8, by, t(touch ? 'credits.skipTouch' : 'credits.skipKey'), { size: 8, color: COLORS.white }).setOrigin(1, 0.5).setDepth(21).setAlpha(0);
    show(skip);
    const zone = this.add.rectangle(GAME_WIDTH - 4 - skip.width / 2 - 4, by, skip.width + 16, BAR, 0xffffff, 0).setDepth(22).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => skip.setColor('#ffcd75'));
    zone.on('pointerout', () => skip.setColor('#f4f4f4'));
    onTap(zone, () => this.back());
  }

  private onKey(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (this.phase === 'done' || e.code === 'Escape' || e.code === 'Enter' || e.code === 'Backspace') {
      this.back();
      return;
    }
    if (['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyX', 'KeyK'].includes(e.code)) this.jump();
  }

  /** Pulo do Pix (com um pulo duplo no ar). */
  private jump(): void {
    if (this.phase === 'teaser' || this.phase === 'done') return;
    const onGround = this.pixY >= this.groundY && this.vy >= 0;
    if (onGround) {
      this.vy = JUMP_V;
      this.airJumps = 1;
      sfx.play('jump');
    } else if (this.airJumps > 0) {
      this.airJumps--;
      this.vy = DOUBLE_V;
      sfx.play('doubleJump');
    } else return;
    const hint = this.data.get('hint') as Phaser.GameObjects.Text | undefined;
    if (hint && hint.alpha > 0.5) this.time.delayedCall(2500, () => this.tweens.add({ targets: hint, alpha: 0, duration: 600 }));
  }

  /** Uma fileira de moedas entrando pela direita (alterna entre o chão e a altura de um pulo). */
  private spawnCoins(): void {
    const h = COIN_HEIGHTS[this.coinRow++ % COIN_HEIGHTS.length];
    for (let i = 0; i < COIN_ROW; i++) {
      const c = this.add.sprite(GAME_WIDTH + 12 + i * COIN_GAP, this.groundY - 8 - h, 'coin', 0).setDepth(8);
      c.play('coin-spin');
      this.coins.push(c);
    }
  }

  /** Faixa de chão (grama em cima, terra embaixo) que passa sob o Pix. */
  private groundTexture(): string {
    const key = 'credits-ground';
    if (this.textures.exists(key)) return key;
    const g = this.make.graphics({}, false);
    g.fillStyle(COLORS.darkGray).fillRect(0, 0, 16, GROUND_H);
    g.fillStyle(COLORS.ink).fillRect(3, 7, 2, 1).fillRect(10, 9, 3, 1).fillRect(7, 5, 1, 1);
    g.fillStyle(COLORS.green).fillRect(0, 0, 16, 3);
    g.fillStyle(COLORS.lightGreen).fillRect(0, 0, 16, 1).fillRect(5, 3, 1, 1).fillRect(12, 3, 1, 1);
    g.generateTexture(key, 16, GROUND_H);
    g.destroy();
    return key;
  }

  private spawnWalker(): void {
    const w = this.add.sprite(GAME_WIDTH + 16, this.groundY, 'walker', 0).setOrigin(0.5, 1).setScale(2).setDepth(9);
    if (this.anims.exists('walker-move')) w.play('walker-move');
    this.walkers.push(w);
  }

  /** Pegou uma moeda: brilho e contador. */
  private grabCoin(c: Phaser.GameObjects.Sprite): void {
    this.coinsGot++;
    this.coinText.setText(String(this.coinsGot));
    this.tweens.add({ targets: this.coinText, scale: 1.4, duration: 80, yoyo: true });
    sfx.play('coin');
    const spark = this.add.star(c.x, c.y, 4, 1, 4, COLORS.yellow).setDepth(16);
    this.tweens.add({ targets: spark, scale: 2, alpha: 0, angle: 90, duration: 300, onComplete: () => spark.destroy() });
    c.destroy();
  }

  /** Quicou num amiguinho: ele vira um coraçãozinho (ninguém se machuca nos créditos). */
  private bounceOn(w: Phaser.GameObjects.Sprite): void {
    this.vy = -300;
    this.airJumps = 1;
    this.friendsGot++;
    this.friendText.setText(String(this.friendsGot));
    this.tweens.add({ targets: this.friendText, scale: 1.4, duration: 80, yoyo: true });
    sfx.play('stomp');
    w.setData('done', true);
    this.tweens.add({ targets: w, scaleY: 0.8, scaleX: 2.6, duration: 90, yoyo: true, onComplete: () => this.tweens.add({ targets: w, alpha: 0, duration: 250, onComplete: () => w.destroy() }) });
    const heart = this.add.image(w.x, w.y - 30, 'heart').setDepth(16).setScale(1.5);
    this.tweens.add({ targets: heart, y: heart.y - 26, alpha: 0, duration: 900, ease: 'Sine.easeOut', onComplete: () => heart.destroy() });
  }

  /** Move o Pix (gravidade), as moedas e os amiguinhos e confere quem encostou em quem. */
  private updatePlay(delta: number): void {
    const dt = delta / 1000;
    const prevY = this.pixY;
    this.vy += GRAVITY * dt;
    this.pixY += this.vy * dt;
    if (this.pixY >= this.groundY) {
      this.pixY = this.groundY;
      this.vy = 0;
    }
    this.pix.y = this.pixY;
    const airborne = this.pixY < this.groundY;
    if (airborne) {
      this.pix.anims.stop();
      this.pix.setFrame(this.vy < 0 ? 6 : 7);
    } else if (!this.pix.anims.isPlaying) this.pix.play(`${this.pixKey}-run`);

    if (this.phase !== 'teaser') this.ground.tilePositionX += COIN_SPEED * dt;
    // Segundos de rolagem que faltam até o final: nada novo entra perto dele (para não
    // atrapalhar a cena dos amigos).
    const left = (GAME_HEIGHT - this.scroll - (GAME_HEIGHT / 2 - this.rollHeight + 30)) / SPEED;
    if (this.phase === 'roll' && left > 3) {
      this.coinTimer -= delta;
      this.walkerTimer -= delta;
      if (this.coinTimer <= 0) {
        this.spawnCoins();
        this.coinTimer = COIN_EVERY;
      }
      if (this.walkerTimer <= 0 && left > 10) {
        this.spawnWalker();
        this.walkerTimer = Phaser.Math.Between(5500, 9000);
      }
    }

    const top = this.pixY - 30;
    for (const c of this.coins.slice()) {
      if (!c.active) {
        this.coins.splice(this.coins.indexOf(c), 1);
        continue;
      }
      c.x -= COIN_SPEED * dt;
      if (Math.abs(c.x - this.pix.x) < 12 && c.y > top - 4 && c.y < this.pixY + 4) {
        this.coins.splice(this.coins.indexOf(c), 1);
        this.grabCoin(c);
      } else if (c.x < -12) {
        this.coins.splice(this.coins.indexOf(c), 1);
        c.destroy();
      }
    }
    for (const w of this.walkers.slice()) {
      if (!w.active) {
        this.walkers.splice(this.walkers.indexOf(w), 1);
        continue;
      }
      if (w.getData('done')) continue;
      w.x -= WALKER_SPEED * dt;
      const wTop = this.groundY - w.displayHeight;
      // Pisão: caindo e passando pelo topo dele neste quadro.
      if (this.vy > 0 && Math.abs(w.x - this.pix.x) < 18 && prevY <= wTop + 6 && this.pixY >= wTop - 2) this.bounceOn(w);
      else if (w.x < -20) {
        this.walkers.splice(this.walkers.indexOf(w), 1);
        w.destroy();
      }
    }
  }

  /** Guarda as moedas pegas nos créditos na carteira (uma vez). */
  private depositCoins(): void {
    if (this.deposited) return;
    this.deposited = true;
    if (this.coinsGot > 0) saveManager.depositCoins(this.coinsGot);
  }

  private back(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.depositCoins();
    sfx.stopMusic();
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Menu'));
  }

  /** Cenário de um mundo (céu + duas camadas de morros) entrando por cima do anterior. */
  private showBackdrop(index: number, instant = false): void {
    const world = WORLDS[index % WORLDS.length];
    const theme = LEVELS[world.firstLevel].theme;
    const keys = createBackgroundTextures(this, theme);
    const sky = this.add.image(0, 0, keys.sky).setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(-3);
    const far = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.far).setOrigin(0).setDepth(-2);
    const near = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, keys.near).setOrigin(0).setDepth(-1);
    const set = { sky, far, near };
    const old = this.layers.slice();
    this.layers.push(set);
    if (instant) return;
    for (const o of [sky, far, near]) o.setAlpha(0);
    this.tweens.add({ targets: [sky, far, near], alpha: 1, duration: 1400, ease: 'Sine.easeInOut' });
    // As camadas novas ficam por cima: o cenário antigo some depois do cruzamento.
    for (const o of [sky, far, near]) o.setDepth(o.depth + 0.5);
    this.time.delayedCall(1500, () => {
      for (const s of old) {
        s.sky.destroy();
        s.far.destroy();
        s.near.destroy();
        this.layers.splice(this.layers.indexOf(s), 1);
      }
      for (const o of [sky, far, near]) o.setDepth(o.depth - 0.5);
    });
  }

  /** Final: os amigos chegam até o Pix, fogos no céu e as moedas vão para a carteira. */
  private startFinale(): void {
    this.phase = 'finale';
    // Moedas que ainda estiverem passando somem (a cena final fica limpa).
    for (const c of this.coins) this.tweens.add({ targets: c, alpha: 0, duration: 400, onComplete: () => c.destroy() });
    this.coins = [];
    for (const w of this.walkers) if (!w.getData('done')) {
      w.setData('done', true);
      this.tweens.add({ targets: w, alpha: 0, duration: 400, onComplete: () => w.destroy() });
    }
    const leadX = GAME_WIDTH / 2 + 70;
    this.tweens.add({ targets: this.pix, x: leadX, duration: 3200, ease: 'Sine.easeInOut' });
    const cast = ['lumi', 'captain', 'astro', 'elder'];
    cast.forEach((npc, k) => {
      const i = k + 1;
      const s = this.add.sprite(-30 - i * 34, this.groundY, `npc-${npc}`, 0).setOrigin(0.5, 1).setScale(2).setDepth(14);
      if (this.anims.exists(`npc-${npc}-idle`)) s.play(`npc-${npc}-idle`);
      s.setFlipX(true);
      this.tweens.add({ targets: s, x: leadX - i * 34, duration: 3200, ease: 'Sine.easeOut' });
      // Pulinhos de comemoração depois de chegar.
      this.tweens.add({ targets: s, y: this.groundY - 8, duration: 220, yoyo: true, repeat: -1, repeatDelay: 600 + i * 90, delay: 3300 + i * 120, ease: 'Quad.easeOut' });
    });
    // Fogos de artifício
    this.time.addEvent({ delay: 650, repeat: Math.floor(FINALE_MS / 650) - 2, startAt: 300, callback: () => this.firework() });
    // Moedas dos créditos para a carteira
    this.depositCoins();
    if (this.coinsGot > 0) {
      const msg = pixelText(this, 24, BAR + 10, t('credits.coinsSaved', { n: this.coinsGot }), { size: 8, color: COLORS.yellow }).setOrigin(0, 0.5).setDepth(21).setAlpha(0);
      this.tweens.add({ targets: msg, alpha: 1, y: msg.y - 2, duration: 400, hold: 2600, yoyo: true });
    }
    this.time.delayedCall(FINALE_MS, () => this.startTeaser());
  }

  /** Um foguete sobe e estoura em faíscas coloridas. */
  private firework(): void {
    if (this.phase !== 'finale') return;
    const x = Phaser.Math.Between(40, GAME_WIDTH - 40);
    const y = Phaser.Math.Between(BAR + 24, Math.round(GAME_HEIGHT * 0.42));
    const color = Phaser.Utils.Array.GetRandom(FIREWORK_COLORS);
    const rocket = this.add.rectangle(x, GAME_HEIGHT - BAR, 2, 4, COLORS.white).setDepth(7);
    this.tweens.add({
      targets: rocket,
      y,
      duration: 520,
      ease: 'Quad.easeOut',
      onComplete: () => {
        rocket.destroy();
        const flash = this.add.circle(x, y, 10, color, 0.35).setDepth(7);
        this.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 320, onComplete: () => flash.destroy() });
        const n = 16;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const r = Phaser.Math.Between(26, 40);
          const p = this.add.rectangle(x, y, 2, 2, i % 3 === 0 ? COLORS.white : color).setDepth(7);
          this.tweens.add({ targets: p, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r + 12, alpha: 0, duration: 1000, ease: 'Quad.easeOut', onComplete: () => p.destroy() });
        }
      },
    });
  }

  /** Depois dos créditos: escuro, uma ilha na névoa e dois olhos que se abrem. */
  private startTeaser(): void {
    if (this.leaving) return;
    this.phase = 'teaser';
    const black = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000).setOrigin(0).setDepth(40).setAlpha(0);
    this.tweens.add({ targets: black, alpha: 1, duration: 1600 });
    this.time.delayedCall(1200, () => sfx.stopMusic());
    const cx = GAME_WIDTH / 2;
    const horizon = Math.round(GAME_HEIGHT * 0.58);
    const layer = this.add.container(0, 0).setDepth(41).setAlpha(0);
    const g = this.add.graphics();
    // Mar escuro com reflexos e a ilha recortada no horizonte
    g.fillStyle(0x0b0c16).fillRect(0, horizon, GAME_WIDTH, GAME_HEIGHT - horizon);
    g.fillStyle(0x29366f, 0.7).fillRect(0, horizon, GAME_WIDTH, 1);
    for (let i = 0; i < 14; i++) g.fillStyle(0x29366f, 0.35).fillRect(cx - 160 + ((i * 53) % 320), horizon + 8 + ((i * 17) % 50), 6 + (i % 3) * 4, 1);
    g.fillStyle(0x111322);
    g.fillPoints(
      [
        { x: cx - 90, y: horizon },
        { x: cx - 60, y: horizon - 14 },
        { x: cx - 34, y: horizon - 20 },
        { x: cx - 18, y: horizon - 44 },
        { x: cx, y: horizon - 52 },
        { x: cx + 20, y: horizon - 40 },
        { x: cx + 40, y: horizon - 22 },
        { x: cx + 70, y: horizon - 12 },
        { x: cx + 96, y: horizon },
      ],
      true,
    );
    layer.add(g);
    // Névoa passando
    for (let i = 0; i < 5; i++) {
      const fog = this.add.ellipse(cx - 140 + i * 70, horizon - 10 + (i % 2) * 8, 110, 18, 0x94b0c2, 0.05);
      layer.add(fog);
      this.tweens.add({ targets: fog, x: fog.x + 20, duration: 3000 + i * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // Olhos (fechados no começo)
    const eyes = this.add.container(cx, horizon - 30);
    // Brilho fraco em volta de cada olho (não um borrão só)
    const glow = this.add.container(0, 0).setAlpha(0);
    for (const side of [-1, 1]) glow.add([this.add.ellipse(side * 12, 0, 22, 10, 0xb13e53, 0.25), this.add.ellipse(side * 12, 0, 14, 6, 0xef7d57, 0.25)]);
    eyes.add(glow);
    for (const side of [-1, 1]) {
      eyes.add(this.add.rectangle(side * 12, 0, 10, 4, 0xef7d57));
      eyes.add(this.add.rectangle(side * 12 + side * -2, 0, 2, 4, 0xffcd75));
    }
    eyes.setScale(1, 0);
    layer.add(eyes);
    this.tweens.add({ targets: layer, alpha: 1, delay: 1700, duration: 900 });
    this.time.delayedCall(3300, () => {
      if (this.leaving) return;
      sfx.play('thunder');
      const flash = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xffffff, 0.35).setOrigin(0).setDepth(42);
      this.tweens.add({ targets: flash, alpha: 0, duration: 500, onComplete: () => flash.destroy() });
      this.tweens.add({ targets: eyes, scaleY: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: glow, alpha: 1, duration: 900 });
      this.tweens.add({ targets: glow, scaleX: 1.15, duration: 1100, yoyo: true, repeat: -1, delay: 900, ease: 'Sine.easeInOut' });
      // Piscadas de vez em quando
      this.time.addEvent({ delay: 2600, loop: true, callback: () => this.tweens.add({ targets: eyes, scaleY: 0.1, duration: 80, yoyo: true, repeat: 1, repeatDelay: 90 }) });
    });
    // Texto aparecendo letra por letra
    const msg = t('credits.teaser');
    const line = pixelText(this, cx, horizon + 30, '', { size: 8, color: COLORS.white }).setOrigin(0.5, 0).setDepth(43);
    this.time.delayedCall(4300, () => {
      let i = 0;
      this.time.addEvent({
        delay: 55,
        repeat: msg.length - 1,
        callback: () => {
          i++;
          line.setText(msg.slice(0, i));
          if (i === msg.length) this.time.delayedCall(1200, () => this.endTeaser(horizon));
        },
      });
    });
  }

  private endTeaser(horizon: number): void {
    if (this.leaving) return;
    const cont = pixelText(this, GAME_WIDTH / 2, horizon + 52, t('credits.toBeContinued'), { size: 8, color: COLORS.yellow }).setOrigin(0.5, 0).setDepth(43).setAlpha(0);
    this.tweens.add({ targets: cont, alpha: 1, duration: 700 });
    const hint = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 14, t('credits.backHint'), { size: 8, color: COLORS.gray }).setOrigin(0.5).setDepth(43).setAlpha(0);
    this.tweens.add({ targets: hint, alpha: 0.85, delay: 900, duration: 600, onComplete: () => this.tweens.add({ targets: hint, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 }) });
    this.time.delayedCall(600, () => (this.phase = 'done'));
  }

  update(_time: number, delta: number): void {
    if (this.phase === 'teaser' || this.phase === 'done') return;
    // Morros andando devagar, como numa câmera passando.
    for (const l of this.layers) {
      l.far.tilePositionX += delta * 0.006;
      l.near.tilePositionX += delta * 0.016;
    }
    this.backdropTimer += delta;
    if (this.backdropTimer >= BACKDROP_MS) {
      this.backdropTimer = 0;
      this.backdropIndex++;
      this.showBackdrop(this.backdropIndex);
    }
    this.updatePlay(Math.min(delta, 50));

    // Rolagem até o "obrigado" chegar ao centro da tela.
    const stop = GAME_HEIGHT / 2 - this.rollHeight + 30;
    const target = GAME_HEIGHT - this.scroll;
    if (target > stop) this.scroll += (delta / 1000) * SPEED;
    else if (this.phase === 'roll') this.startFinale();
    this.roll.y = Math.max(stop, GAME_HEIGHT - this.scroll);

    // Cada linha surge ao sair da faixa de baixo e some ao chegar na de cima.
    for (const obj of this.roll.list as unknown as (Phaser.GameObjects.Components.Alpha & Phaser.GameObjects.Components.Transform)[]) {
      const sy = this.roll.y + obj.y;
      const fadeIn = Phaser.Math.Clamp((GAME_HEIGHT - BAR - sy) / 24, 0, 1);
      const fadeOut = Phaser.Math.Clamp((sy - BAR) / 24, 0, 1);
      obj.setAlpha(Math.min(fadeIn, fadeOut));
    }
  }
}

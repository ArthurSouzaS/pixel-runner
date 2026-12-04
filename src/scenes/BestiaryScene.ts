import Phaser from 'phaser';
import { t } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH, CENTER_X } from '../gfx/textures';
import { LEVELS, worldOfLevel } from '../levels';
import { parseLevel } from '../logic/levelParser';
import { BESTIARY, type BestiaryEntry, firstAppearances, isDiscovered } from '../logic/bestiary';
import { saveManager } from '../systems/saveManager';
import { pixelText } from '../ui/text';
import { addBackButton, drawPanel } from '../ui/Button';
import { onTap } from '../ui/tap';
import { createMenuBackdrop } from './menuBackdrop';
import { isTouchDevice } from '../input/touchState';

const COLS = 6;
const CELL_W = 37;
const CELL_H = 34;
/** Animações de cada inimigo (os outros ficam no primeiro quadro). */
const ANIMS: Record<string, string> = { walker: 'walker-move', bat: 'bat-fly', ember: 'ember-burn', fish: 'fish-swim', armored: 'armored-move', drone: 'drone-fly', wisp: 'wisp-float' };

let firstCache: Record<string, number> | null = null;
function appearances(): Record<string, number> {
  firstCache ??= firstAppearances(LEVELS.map((l) => ({ enemies: parseLevel(l.map).enemies.map((e) => e.kind), boss: l.boss })));
  return firstCache;
}

/** Bestiário: inimigos e chefes já encontrados, com desenho, onde aparecem e uma dica. */
export class BestiaryScene extends Phaser.Scene {
  private tick: () => void = () => undefined;
  private index = 0;
  private found: boolean[] = [];
  private cells: { x: number; y: number }[] = [];
  private cursor!: Phaser.GameObjects.Rectangle;
  private portrait!: Phaser.GameObjects.Sprite;
  private portraitQ!: Phaser.GameObjects.Text;
  private nameText!: Phaser.GameObjects.Text;
  private placeText!: Phaser.GameObjects.Text;
  private stage!: Phaser.GameObjects.Graphics;
  private panelBox = { x: 0, w: 0, bottom: 0 };
  private descText!: Phaser.GameObjects.Text;
  private tipText!: Phaser.GameObjects.Text;
  private stageY = 0;

  constructor() {
    super('Bestiary');
  }

  create(): void {
    this.tick = createMenuBackdrop(this, 6);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.72).setOrigin(0);
    const save = saveManager.get();
    const first = appearances();
    this.found = BESTIARY.map((e) => isDiscovered(e, first, save));
    this.index = 0;
    this.cells = [];

    pixelText(this, GAME_WIDTH / 2, 16, t('bestiary.title'), { size: 14, color: COLORS.yellow, strokeThickness: 4 }).setOrigin(0.5);
    pixelText(this, CENTER_X + 12, 12, t('bestiary.count', { n: this.found.filter(Boolean).length, total: BESTIARY.length }), { size: 8, color: COLORS.cyan });
    addBackButton(this, () => this.leave());

    // Grade (esquerda): inimigos e chefes, cada grupo com a própria faixa.
    const left = CENTER_X + 12;
    const gridW = COLS * CELL_W + 8;
    const g = this.add.graphics();
    const groups: { label: string; color: number; items: number[] }[] = [
      { label: t('bestiary.enemies'), color: COLORS.lightGreen, items: BESTIARY.map((e, i) => (e.type === 'enemy' ? i : -1)).filter((i) => i >= 0) },
      { label: t('bestiary.bosses'), color: COLORS.orange, items: BESTIARY.map((e, i) => (e.type === 'boss' ? i : -1)).filter((i) => i >= 0) },
    ];
    let y = 32;
    for (const grp of groups) {
      const rows = Math.ceil(grp.items.length / COLS);
      const h = 16 + rows * CELL_H + 6;
      drawPanel(g, left, y, gridW, h, COLORS.ink, 0.85, grp.color);
      g.fillStyle(grp.color, 0.25).fillRect(left + 1, y + 1, gridW - 2, 12);
      pixelText(this, left + 6, y + 3, grp.label, { size: 8, color: grp.color });
      grp.items.forEach((idx, k) => {
        const cx = left + 4 + (k % COLS) * CELL_W + CELL_W / 2;
        const cy = y + 16 + Math.floor(k / COLS) * CELL_H + CELL_H / 2;
        this.cells[idx] = { x: cx, y: cy };
        this.drawCell(BESTIARY[idx], idx, cx, cy);
      });
      y += h + 6;
    }
    this.cursor = this.add.rectangle(0, 0, CELL_W - 3, CELL_H - 3).setStrokeStyle(2, COLORS.yellow).setDepth(5);
    this.tweens.add({ targets: this.cursor, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });

    // Ficha (direita): palco com o desenho, nome, onde aparece, descrição e dica.
    const px = left + gridW + 8;
    const pw = Math.min(CENTER_X + 468, GAME_WIDTH - 12) - px;
    const ph = y - 6 - 32;
    drawPanel(g, px, 32, pw, ph, COLORS.ink, 0.85, 0x566c86);
    this.stage = this.add.graphics();
    this.panelBox = { x: px, w: pw, bottom: 32 + ph - 5 };
    this.stageY = 66;
    this.portrait = this.add.sprite(px + pw / 2, this.stageY, 'walker', 0);
    this.tweens.add({ targets: this.portrait, y: this.stageY - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.portraitQ = pixelText(this, px + pw / 2, this.stageY, '?', { size: 24, color: COLORS.darkGray }).setOrigin(0.5);
    this.nameText = pixelText(this, px + pw / 2, 101, '', { size: 10, color: COLORS.yellow, align: 'center', wrap: pw - 12 }).setOrigin(0.5, 0);
    this.placeText = pixelText(this, px + 8, 0, '', { size: 8, color: COLORS.cyan, wrap: pw - 16 });
    this.descText = pixelText(this, px + 8, 0, '', { size: 8, color: COLORS.white, wrap: pw - 16 }).setLineSpacing(3);
    this.tipText = pixelText(this, px + 8, 0, '', { size: 8, color: COLORS.lightGreen, wrap: pw - 16 }).setLineSpacing(3);

    if (!isTouchDevice()) pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 14, t('bestiary.hint'), { size: 8, color: COLORS.gray }).setOrigin(0.5);
    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => this.move(-1, 0));
    kb?.on('keydown-A', () => this.move(-1, 0));
    kb?.on('keydown-RIGHT', () => this.move(1, 0));
    kb?.on('keydown-D', () => this.move(1, 0));
    kb?.on('keydown-UP', () => this.move(0, -1));
    kb?.on('keydown-W', () => this.move(0, -1));
    kb?.on('keydown-DOWN', () => this.move(0, 1));
    kb?.on('keydown-S', () => this.move(0, 1));
    kb?.on('keydown-ESC', () => this.leave());
    this.refresh();
  }

  update(): void {
    this.tick();
  }

  private drawCell(e: BestiaryEntry, idx: number, x: number, y: number): void {
    const bg = this.add.rectangle(x, y, CELL_W - 5, CELL_H - 5, 0x333c57, 0.9).setInteractive({ useHandCursor: true });
    onTap(bg, () => {
      if (this.index !== idx) {
        this.index = idx;
        sfx.play('select');
        this.refresh();
      }
    });
    if (e.secret && !this.found[idx]) {
      pixelText(this, x, y, '?', { size: 12, color: COLORS.darkGray }).setOrigin(0.5);
      return;
    }
    const img = this.add.image(x, y, e.texture, e.frame ?? 0);
    const scale = Math.min(1, (CELL_W - 10) / img.width, (CELL_H - 8) / img.height);
    img.setScale(scale);
    if (!this.found[idx]) img.setTintFill(0x1a1c2c).setAlpha(0.9);
  }

  /** Vai para a célula mais próxima na direção (atravessa de inimigos para chefes). */
  private move(dx: number, dy: number): void {
    const here = this.cells[this.index];
    let best = -1;
    let bestScore = Infinity;
    this.cells.forEach((c, i) => {
      if (i === this.index) return;
      const ddx = c.x - here.x;
      const ddy = c.y - here.y;
      if (dx !== 0 && (Math.sign(ddx) !== dx || Math.abs(ddy) > 2)) return;
      if (dy !== 0 && Math.sign(ddy) !== dy) return;
      const score = dx !== 0 ? Math.abs(ddx) : Math.abs(ddy) * 10 + Math.abs(ddx);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) return;
    this.index = best;
    sfx.play('select');
    this.refresh();
  }

  private refresh(): void {
    const e = BESTIARY[this.index];
    const found = this.found[this.index];
    const c = this.cells[this.index];
    this.cursor.setPosition(c.x, c.y);
    const first = appearances()[e.id];
    const hideArt = !!e.secret && !found;
    this.portraitQ.setVisible(hideArt);
    this.portrait.setVisible(!hideArt);
    if (!hideArt) {
      this.portrait.stop();
      this.portrait.setTexture(e.texture, e.frame ?? 0);
      const anim = ANIMS[e.texture];
      if (found && anim && this.anims.exists(anim)) this.portrait.play(anim);
      const s = Math.min(3, 50 / this.portrait.width, 50 / this.portrait.height);
      this.portrait.setScale(s >= 1 ? Math.floor(s) : s);
      if (found) this.portrait.clearTint().setAlpha(1);
      else this.portrait.setTintFill(0x1a1c2c).setAlpha(0.9);
    }
    this.nameText.setText(found ? t(`bestiary.${e.id}.name`) : t('bestiary.locked'));
    if (e.secret) this.placeText.setText(found ? t(e.placeKey ?? 'bestiary.secretPlace') : '');
    else this.placeText.setText(t('bestiary.first', { w: worldOfLevel(first).id, n: LEVELS[first].id }));
    if (found) {
      this.descText.setText(t(`bestiary.${e.id}.desc`));
      this.tipText.setText(t('bestiary.tip', { tip: t(`bestiary.${e.id}.tip`) }));
    } else {
      this.descText.setText(t(e.secret ? 'bestiary.lockedSecret' : e.type === 'boss' ? 'bestiary.lockedBoss' : 'bestiary.lockedEnemy'));
      this.tipText.setText('');
    }
    this.layoutCard();
  }

  /**
   * Cada bloco logo abaixo do anterior (o nome ou o lugar podem ocupar 2 linhas). Se a ficha
   * não couber no painel, aperta o espaço entre linhas e, se ainda faltar, encolhe o palco
   * do desenho (descrições e dicas longas saíam para fora da caixa).
   */
  private layoutCard(): void {
    const { x, w, bottom } = this.panelBox;
    const tries = [
      { stage: 58, ls: 3, gap: 5 },
      { stage: 58, ls: 1, gap: 4 },
      { stage: 46, ls: 1, gap: 3 },
      { stage: 36, ls: 0, gap: 3 },
      { stage: 28, ls: 0, gap: 2 },
    ];
    for (const opt of tries) {
      this.descText.setLineSpacing(opt.ls);
      this.tipText.setLineSpacing(opt.ls);
      this.nameText.setY(38 + opt.stage + 5);
      this.placeText.setY(this.nameText.y + this.nameText.height + opt.gap);
      this.descText.setY(this.placeText.text ? this.placeText.y + this.placeText.height + opt.gap : this.placeText.y);
      this.tipText.setY(this.descText.y + this.descText.height + opt.gap + 1);
      const end = this.tipText.text ? this.tipText.y + this.tipText.height : this.descText.y + this.descText.height;
      this.drawStage(x, w, opt.stage);
      if (end <= bottom) break;
    }
  }

  /** Palco do desenho (céu em degradê e chão verde), com a altura dada. */
  private drawStage(x: number, w: number, h: number): void {
    this.stage.clear();
    this.stage.fillGradientStyle(0x29366f, 0x29366f, 0x1a1c2c, 0x1a1c2c, 1).fillRect(x + 6, 38, w - 12, h);
    this.stage.fillStyle(0x38b764).fillRect(x + 6, 38 + h - 4, w - 12, 4);
    this.stageY = 38 + (h - 4) / 2;
    const maxH = h - 8;
    if (this.portrait.visible) {
      const s = Math.min(3, 50 / this.portrait.width, maxH / this.portrait.height);
      this.portrait.setScale(s >= 1 ? Math.floor(s) : s);
    }
    this.tweens.killTweensOf(this.portrait);
    this.portrait.setY(this.stageY);
    this.tweens.add({ targets: this.portrait, y: this.stageY - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.portraitQ.setY(this.stageY).setScale(h < 46 ? 0.75 : 1);
  }

  private leave(): void {
    sfx.play('select');
    this.scene.start('PixRoom');
  }
}

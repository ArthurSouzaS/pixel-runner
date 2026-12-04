import Phaser from 'phaser';
import { t } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH, CENTER_X } from '../gfx/textures';
import { WORLDS } from '../levels';
import { TRACKS, type Track } from '../logic/jukebox';
import { saveManager } from '../systems/saveManager';
import { worldName } from '../i18n/data';
import { pixelText } from '../ui/text';
import { PixelButton, addBackButton, drawPanel } from '../ui/Button';
import { onTap } from '../ui/tap';
import { isTouchDevice } from '../input/touchState';

const ROW_H = 16;
const LIGHTS = [COLORS.red, COLORS.orange, COLORS.yellow, COLORS.lightGreen, COLORS.cyan, 0xd9a0ff];

/** Nome da música na lista. */
function trackName(tr: Track): string {
  const l = tr.label;
  if (l.kind === 'key') return t(l.key);
  if (l.kind === 'world') return t('jukebox.world', { n: l.world, name: worldName(l.world, WORLDS[l.world - 1]?.name ?? '') });
  return t('jukebox.boss', { name: t(`bestiary.${l.boss}.name`) });
}

/**
 * Jukebox do quarto: escolhe qualquer música já ouvida no jogo e ela continua tocando no
 * quarto (até voltar para a vila). Aparelho desenhado com luzes e notas quando está tocando.
 */
export class JukeboxScene extends Phaser.Scene {
  private index = 0;
  private open: boolean[] = [];
  private rows: { bg: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.Text; mark: Phaser.GameObjects.Text }[] = [];
  private first = 0;
  private visible = 0;
  private nowText!: Phaser.GameObjects.Text;
  private countText!: Phaser.GameObjects.Text;
  private bulbs: Phaser.GameObjects.Rectangle[] = [];
  private noteTimer = 0;
  private noteX = 0;
  private noteY = 0;
  private playBtn!: PixelButton;

  constructor() {
    super('Jukebox');
  }

  create(): void {
    const save = saveManager.get();
    this.open = TRACKS.map((tr) => tr.open(save));
    const playing = TRACKS.findIndex((tr) => tr.song === sfx.currentSong);
    this.index = playing >= 0 ? playing : 0;
    this.rows = [];
    this.bulbs = [];

    // Fundo: parede do quarto, com a luz da jukebox.
    const g = this.add.graphics();
    g.fillStyle(0x5d275d).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    g.fillStyle(0x4a1f4a);
    for (let x = 0; x < GAME_WIDTH; x += 16) g.fillRect(x, 0, 6, GAME_HEIGHT - 44);
    g.fillStyle(0x5e3a28).fillRect(0, GAME_HEIGHT - 44, GAME_WIDTH, 44);
    g.fillStyle(0x3d2519);
    for (let y = GAME_HEIGHT - 38; y < GAME_HEIGHT; y += 8) g.fillRect(0, y, GAME_WIDTH, 1);

    pixelText(this, GAME_WIDTH / 2, 16, t('jukebox.title'), { size: 14, color: COLORS.yellow, strokeThickness: 4 }).setOrigin(0.5);
    addBackButton(this, () => this.leave());

    this.drawJukebox(CENTER_X + 90, GAME_HEIGHT - 44);

    // Lista de músicas (direita).
    const lx = CENTER_X + 186;
    const lw = Math.min(CENTER_X + 470, GAME_WIDTH - 10) - lx;
    const ly = 34;
    const lh = GAME_HEIGHT - 44 - 8 - ly;
    const panel = this.add.graphics();
    drawPanel(panel, lx, ly, lw, lh, COLORS.ink, 0.88, COLORS.cyan);
    panel.fillStyle(COLORS.cyan, 0.25).fillRect(lx + 1, ly + 1, lw - 2, 12);
    pixelText(this, lx + 6, ly + 3, t('jukebox.list'), { size: 8, color: COLORS.cyan });
    this.countText = pixelText(this, lx + lw - 6, ly + 3, '', { size: 8, color: COLORS.cyan }).setOrigin(1, 0);
    this.visible = Math.floor((lh - 20) / ROW_H);
    for (let i = 0; i < this.visible; i++) {
      const y = ly + 16 + i * ROW_H;
      const bg = this.add.rectangle(lx + 4, y, lw - 8, ROW_H - 2, 0x333c57, 0.9).setOrigin(0).setInteractive({ useHandCursor: true });
      const mark = pixelText(this, lx + 9, y + 3, '', { size: 8, color: COLORS.lightGreen });
      const text = pixelText(this, lx + 22, y + 3, '', { size: 8 });
      onTap(bg, () => this.tapRow(i));
      this.rows.push({ bg, text, mark });
    }
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.select(this.index + Math.sign(dy)));

    // Tocando agora (em cima da jukebox) e botão tocar/parar (no chão, embaixo dela).
    this.nowText = pixelText(this, CENTER_X + 90, 38, '', { size: 8, color: COLORS.lightGreen, align: 'center', wrap: 168 }).setOrigin(0.5, 0).setLineSpacing(3);
    this.playBtn = new PixelButton(this, CENTER_X + 90, GAME_HEIGHT - 22, t('jukebox.play'), () => this.toggle(), { variant: 'primary', padY: 3, minWidth: 80 });
    if (!isTouchDevice()) pixelText(this, lx + lw, GAME_HEIGHT - 20, t('jukebox.hint'), { size: 8, color: COLORS.gray }).setOrigin(1, 0.5);

    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.select(this.index - 1));
    kb?.on('keydown-W', () => this.select(this.index - 1));
    kb?.on('keydown-DOWN', () => this.select(this.index + 1));
    kb?.on('keydown-S', () => this.select(this.index + 1));
    kb?.on('keydown-ENTER', () => this.toggle());
    kb?.on('keydown-SPACE', () => this.toggle());
    kb?.on('keydown-ESC', () => this.leave());
    this.refresh();
  }

  update(_t: number, delta: number): void {
    // Luzes andando e notas subindo enquanto toca.
    const on = sfx.currentSong !== null && sfx.currentSong !== 'village';
    const phase = Math.floor(this.time.now / 160);
    this.bulbs.forEach((l, i) => l.setFillStyle(LIGHTS[(i + phase) % LIGHTS.length], on || i % 2 === 0 ? 1 : 0.35));
    if (!on) return;
    this.noteTimer -= delta;
    if (this.noteTimer <= 0) {
      this.noteTimer = 420;
      const n = pixelText(this, this.noteX + Phaser.Math.Between(-30, 30), this.noteY, Phaser.Math.RND.pick(['♪', '♫']), { size: 10, color: Phaser.Math.RND.pick(LIGHTS) }).setOrigin(0.5);
      this.tweens.add({ targets: n, y: n.y - 40, x: n.x + Phaser.Math.Between(-10, 10), alpha: 0, duration: 1400, onComplete: () => n.destroy() });
    }
  }

  /** Jukebox de pixel art: caixa arredondada de madeira, arco de luzes, vitrine e alto-falante. */
  private drawJukebox(cx: number, floor: number): void {
    const g = this.add.graphics();
    const w = 96;
    const h = 150;
    const top = floor - h - 6;
    g.fillStyle(0x000000, 0.25).fillEllipse(cx, floor + 2, w + 20, 10);
    g.fillStyle(COLORS.ink).fillRoundedRect(cx - w / 2 - 2, top - 2, w + 4, h + 4, { tl: 46, tr: 46, bl: 4, br: 4 });
    g.fillStyle(0x8b5a3c).fillRoundedRect(cx - w / 2, top, w, h, { tl: 44, tr: 44, bl: 3, br: 3 });
    g.fillStyle(0xa8714a).fillRoundedRect(cx - w / 2 + 6, top + 6, w - 12, h - 12, { tl: 38, tr: 38, bl: 2, br: 2 });
    // Vitrine com os discos.
    g.fillStyle(COLORS.ink).fillRoundedRect(cx - 32, top + 18, 64, 46, { tl: 28, tr: 28, bl: 2, br: 2 });
    g.fillStyle(0x29366f).fillRoundedRect(cx - 30, top + 20, 60, 42, { tl: 26, tr: 26, bl: 2, br: 2 });
    for (let i = 0; i < 5; i++) {
      g.fillStyle(COLORS.ink).fillRect(cx - 22 + i * 10, top + 34, 6, 24);
      g.fillStyle(LIGHTS[i]).fillRect(cx - 21 + i * 10, top + 35, 4, 3);
    }
    // Painel de botões.
    g.fillStyle(COLORS.ink).fillRect(cx - 34, top + 70, 68, 16);
    for (let i = 0; i < 6; i++) g.fillStyle(i % 2 ? COLORS.white : COLORS.yellow).fillRect(cx - 30 + i * 11, top + 75, 7, 6);
    // Alto-falante.
    g.fillStyle(COLORS.ink).fillRect(cx - 30, top + 92, 60, 44);
    g.fillStyle(0x5e3a28);
    for (let y = top + 96; y < top + 134; y += 5) g.fillRect(cx - 26, y, 52, 2);
    // Arco de luzes (piscam em cores quando toca).
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + (i / 13) * Math.PI;
      this.bulbs.push(this.add.rectangle(cx + Math.cos(a) * 41, top + 44 + Math.sin(a) * 38, 4, 4, LIGHTS[i % LIGHTS.length]));
    }
    this.noteX = cx;
    this.noteY = top + 8;
  }

  private tapRow(i: number): void {
    const idx = this.first + i;
    if (idx >= TRACKS.length) return;
    if (idx === this.index) this.toggle();
    else this.select(idx);
  }

  private select(i: number): void {
    const n = Phaser.Math.Clamp(i, 0, TRACKS.length - 1);
    if (n === this.index) return;
    this.index = n;
    sfx.play('select');
    this.refresh();
  }

  /** Toca a escolhida (ou para, se ela já está tocando: volta a música da vila). */
  private toggle(): void {
    if (!this.open[this.index]) {
      sfx.play('hurt');
      this.cameras.main.shake(100, 0.004);
      return;
    }
    sfx.unlock();
    const song = TRACKS[this.index].song;
    if (sfx.currentSong === song) sfx.playMusic('village');
    else sfx.playMusic(song);
    sfx.play('confirm');
    this.refresh();
  }

  private refresh(): void {
    this.first = Phaser.Math.Clamp(this.index - Math.floor(this.visible / 2), 0, Math.max(0, TRACKS.length - this.visible));
    this.rows.forEach((r, i) => {
      const idx = this.first + i;
      const tr = TRACKS[idx];
      if (!tr) {
        r.bg.setVisible(false);
        r.text.setText('');
        r.mark.setText('');
        return;
      }
      const open = this.open[idx];
      const playing = sfx.currentSong === tr.song;
      const sel = idx === this.index;
      r.bg.setVisible(true).setFillStyle(sel ? 0x3b5dc9 : playing ? 0x257179 : 0x333c57, 0.9).setStrokeStyle(sel ? 1 : 0, COLORS.yellow);
      r.text.setText(open ? trackName(tr) : t('jukebox.locked')).setColor(hex(open ? COLORS.white : COLORS.gray));
      r.mark.setText(playing ? '♪' : open ? '' : '-');
    });
    this.countText.setText(`${this.open.filter(Boolean).length}/${TRACKS.length}`);
    const cur = TRACKS.findIndex((tr) => tr.song === sfx.currentSong);
    this.nowText.setText(cur >= 0 ? t('jukebox.now', { name: trackName(TRACKS[cur]) }) : '');
    const selPlaying = sfx.currentSong === TRACKS[this.index].song;
    this.playBtn.setLabel(!this.open[this.index] ? t('map.lockedTag') : selPlaying ? t('jukebox.stop') : t('jukebox.play')).setVariant(!this.open[this.index] ? 'secondary' : selPlaying ? 'danger' : 'primary');
  }

  private leave(): void {
    sfx.play('select');
    this.scene.start('PixRoom');
  }
}

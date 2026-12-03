import Phaser from 'phaser';
import { t, tk } from '../i18n';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { ensurePixSkin, ensurePlayer2Skin } from '../gfx/skins';
import { findSkin } from '../logic/shop';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import type { GameMode } from '../input/controls';
import { LEVELS } from '../levels';
import { saveManager } from '../systems/saveManager';
import { playableCount } from '../systems/devMode';
import { pixelText } from '../ui/text';
import { PixelButton, drawPanel } from '../ui/Button';

/** Altura das linhas de modo e de fase. */
const ROW_Y = [50, 76];
import { levelName } from '../i18n/data';
import { createMenuBackdrop } from './menuBackdrop';

/** Escolha do modo para 2 jogadores (cooperativo ou corrida) e da fase. */
export class TwoPlayerScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private modeIndex = 0;
  private levelIndex = 0;
  private row = 0;
  private modeText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private descText!: Phaser.GameObjects.Text;
  private rowBg!: Phaser.GameObjects.Graphics;

  private static readonly MODES: { id: GameMode; name: string; desc: string }[] = [
    { id: 'coop', name: 'two.coop', desc: 'two.coopDesc' },
    { id: 'race', name: 'two.race', desc: 'two.raceDesc' },
  ];

  constructor() {
    super('TwoPlayer');
  }

  create(): void {
    this.tick = createMenuBackdrop(this, 0);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.55).setOrigin(0);
    const cx = GAME_WIDTH / 2;
    pixelText(this, cx, 22, t('two.title'), { size: 14, color: COLORS.yellow }).setOrigin(0.5);

    // Duas linhas de seleção (modo e fase), cada uma com setas tocáveis e um fundo na escolhida.
    this.rowBg = this.add.graphics();
    this.modeText = pixelText(this, cx, ROW_Y[0], '', { size: 10 }).setOrigin(0.5);
    this.levelText = pixelText(this, cx, ROW_Y[1], '', { size: 10 }).setOrigin(0.5);
    ROW_Y.forEach((y, row) => {
      new PixelButton(this, cx - 158, y, '<', () => this.pickRow(row, -1), { size: 10, padX: 6, padY: 2 });
      new PixelButton(this, cx + 158, y, '>', () => this.pickRow(row, 1), { size: 10, padX: 6, padY: 2 });
    });
    this.descText = pixelText(this, cx, 104, '', { size: 8, color: COLORS.cyan, align: 'center', wrap: 400 }).setOrigin(0.5).setLineSpacing(4);

    // Controles de cada jogador
    const skin = findSkin(saveManager.get().equippedSkin);
    this.add.image(cx - 110, 156, ensurePixSkin(this, skin.id, skin.colors), 0).setScale(2);
    this.add.image(cx + 110, 156, ensurePlayer2Skin(this, skin.colors), 0).setScale(2);
    pixelText(this, cx - 110, 176, tk('two.p1'), { size: 8, align: 'center', color: COLORS.lightGreen }).setOrigin(0.5, 0).setLineSpacing(2);
    pixelText(this, cx + 110, 176, tk('two.p2'), { size: 8, align: 'center', color: COLORS.cyan }).setOrigin(0.5, 0).setLineSpacing(2);
    pixelText(this, cx, GAME_HEIGHT - 10, tk('two.hint'), { size: 8, color: COLORS.gray }).setOrigin(0.5);

    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.moveRow(-1));
    kb?.on('keydown-DOWN', () => this.moveRow(1));
    kb?.on('keydown-W', () => this.moveRow(-1));
    kb?.on('keydown-S', () => this.moveRow(1));
    kb?.on('keydown-LEFT', () => this.change(-1));
    kb?.on('keydown-RIGHT', () => this.change(1));
    kb?.on('keydown-A', () => this.change(-1));
    kb?.on('keydown-D', () => this.change(1));
    kb?.on('keydown-ENTER', () => this.start());
    kb?.on('keydown-SPACE', () => this.start());
    kb?.on('keydown-ESC', () => this.scene.start('Modes'));
    // Voltar tocável (no celular não há Esc).
    new PixelButton(this, GAME_WIDTH - 10, 11, t('common.backButton'), () => this.scene.start('Modes'), { anchor: [1, 0.5], padY: 3 });

    this.modeText.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.pickRow(0, 1));
    this.levelText.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.pickRow(1, 1));
    new PixelButton(this, cx, 130, t('two.playButton'), () => this.start(), { variant: 'primary', size: 10, minWidth: 96, padY: 4 });
    this.refresh();
  }

  private pickRow(row: number, dir: number): void {
    this.row = row;
    this.change(dir);
  }

  private moveRow(dir: number): void {
    this.row = Phaser.Math.Wrap(this.row + dir, 0, 2);
    sfx.play('select');
    this.refresh();
  }

  private change(dir: number): void {
    if (this.row === 0) this.modeIndex = Phaser.Math.Wrap(this.modeIndex + dir, 0, TwoPlayerScene.MODES.length);
    else this.levelIndex = Phaser.Math.Wrap(this.levelIndex + dir, 0, playableCount());
    sfx.play('select');
    this.refresh();
  }

  private refresh(): void {
    const mode = TwoPlayerScene.MODES[this.modeIndex];
    const level = LEVELS[this.levelIndex];
    this.modeText.setText(t(mode.name));
    this.levelText.setText(t('two.level', { n: level.id, name: levelName(level) }));
    this.descText.setText(t(mode.desc));
    this.modeText.setColor(hex(this.row === 0 ? COLORS.yellow : COLORS.white));
    this.levelText.setColor(hex(this.row === 1 ? COLORS.yellow : COLORS.white));
    this.rowBg.clear();
    drawPanel(this.rowBg, Math.round(GAME_WIDTH / 2 - 140), ROW_Y[this.row] - 10, 280, 20, 0x333c57, 0.85, COLORS.yellow);
  }

  private start(): void {
    sfx.unlock();
    sfx.play('confirm');
    this.scene.start('Level', { levelIndex: this.levelIndex, mode: TwoPlayerScene.MODES[this.modeIndex].id });
  }

  update(): void {
    this.tick();
  }
}

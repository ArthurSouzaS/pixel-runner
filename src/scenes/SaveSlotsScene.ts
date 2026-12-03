import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../gfx/textures';
import { t } from '../i18n';
import { TOTAL_LEVELS } from '../levels';
import { SLOT_COUNT, type SlotSummary, decodeSaveCode, encodeSaveCode } from '../logic/saveSlots';
import { formatStat } from '../logic/stats';
import type { SaveData } from '../logic/save';
import { saveManager } from '../systems/saveManager';
import { PixelButton, addBackButton, drawPanel } from '../ui/Button';
import { pixelText } from '../ui/text';
import { createMenuBackdrop } from './menuBackdrop';

const BACK_KEY = 'pixel-runner:saves-back';

function readBack(): string | null {
  try {
    return sessionStorage.getItem(BACK_KEY);
  } catch {
    return null;
  }
}

function writeBack(scene: string): void {
  try {
    sessionStorage.setItem(BACK_KEY, scene);
  } catch {
    // ignora
  }
}

interface Action {
  label: string;
  run: () => void;
  variant?: 'primary' | 'secondary' | 'accent' | 'danger';
}

/**
 * Saves: três espaços no aparelho. Dá para trocar de save, começar um jogo novo, apagar
 * e mandar o save para outro aparelho (código de texto ou arquivo) — e receber de volta.
 */
export class SaveSlotsScene extends Phaser.Scene {
  private tick: () => void = () => {};
  private selected = 0;
  private summaries: SlotSummary[] = [];
  private cards: Phaser.GameObjects.Container[] = [];
  private actions: PixelButton[] = [];
  private message!: Phaser.GameObjects.Text;
  private busy = false;

  constructor() {
    super('SaveSlots');
  }

  create(data: { from?: string } = {}): void {
    // Volta para onde veio (Menu ou Opções), mesmo depois de recarregar ao trocar de save.
    const from = data.from ?? readBack() ?? 'Options';
    writeBack(from);
    this.tick = createMenuBackdrop(this, 3);
    this.busy = false;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.ink, 0.72).setOrigin(0);
    pixelText(this, 16, 12, t('saves.title'), { size: 14, color: COLORS.yellow });
    const back = (): void => {
      this.scene.start(from);
    };
    addBackButton(this, back);
    this.message = pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 12, '', { size: 8, color: COLORS.cyan, align: 'center', wrap: GAME_WIDTH - 24 }).setOrigin(0.5);
    this.selected = saveManager.activeSlot;
    this.cards = [];
    this.actions = [];
    this.build();
    const kb = this.input.keyboard;
    kb?.on('keydown-UP', () => this.select(this.selected - 1));
    kb?.on('keydown-W', () => this.select(this.selected - 1));
    kb?.on('keydown-DOWN', () => this.select(this.selected + 1));
    kb?.on('keydown-S', () => this.select(this.selected + 1));
    kb?.on('keydown-ENTER', () => this.actionsFor(this.selected)[0]?.run());
    kb?.on('keydown-ESC', back);
  }

  /** Larguras: cartões à esquerda e coluna de ações à direita. */
  private layout(): { cardX: number; cardW: number; actX: number; actW: number } {
    const actW = 132;
    const total = Math.min(GAME_WIDTH - 24, 480);
    const left = Math.round((GAME_WIDTH - total) / 2);
    return { cardX: left, cardW: total - actW - 10, actX: left + total - actW, actW };
  }

  private build(): void {
    this.cards.forEach((c) => c.destroy());
    this.cards = [];
    this.summaries = saveManager.slotSummaries();
    const { cardX, cardW } = this.layout();
    const top = 40;
    const cardH = Math.min(52, Math.floor((GAME_HEIGHT - top - 30) / SLOT_COUNT) - 6);
    this.summaries.forEach((s, i) => {
      const y = top + i * (cardH + 6);
      const c = this.add.container(cardX, y);
      const g = this.add.graphics();
      const active = i === saveManager.activeSlot;
      const selected = i === this.selected;
      drawPanel(g, 0, 0, cardW, cardH, active ? 0x257179 : COLORS.ink, active ? 0.75 : 0.85, selected ? COLORS.yellow : 0x566c86, selected ? 2 : 1);
      c.add(g);
      c.add(pixelText(this, 10, 8, t('saves.slot', { n: i + 1 }), { size: 10, color: selected ? COLORS.yellow : COLORS.white }));
      if (active) c.add(pixelText(this, cardW - 8, 9, t('saves.inUse'), { size: 8, color: COLORS.lightGreen }).setOrigin(1, 0));
      if (s.empty) {
        c.add(pixelText(this, 10, 26, t('saves.empty'), { size: 8, color: COLORS.gray }));
      } else {
        c.add(pixelText(this, 10, 24, t('saves.line1', { name: s.name, levels: s.levels, total: TOTAL_LEVELS, stars: s.stars }), { size: 8, color: COLORS.white }));
        c.add(pixelText(this, 10, 36, t('saves.line2', { coins: s.coins, time: formatStat('playSeconds', s.playSeconds), ach: s.achievements }), { size: 8, color: COLORS.cyan }));
      }
      const hit = this.add.zone(0, 0, cardW, cardH).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.select(i));
      c.add(hit);
      this.cards.push(c);
    });
    this.buildActions();
  }

  private actionsFor(i: number): Action[] {
    const s = this.summaries[i];
    const active = i === saveManager.activeSlot;
    const list: Action[] = [];
    if (s.empty) list.push({ label: t('saves.new'), run: () => this.newGame(i), variant: 'primary' });
    else if (!active) list.push({ label: t('saves.use'), run: () => this.use(i), variant: 'primary' });
    if (!s.empty) {
      list.push({ label: t('saves.copy'), run: () => void this.copyCode(i) });
      list.push({ label: t('saves.download'), run: () => this.download(i) });
    }
    list.push({ label: t('saves.paste'), run: () => this.pasteCode(i) });
    list.push({ label: t('saves.openFile'), run: () => this.openFile(i) });
    if (!s.empty && !active) list.push({ label: t('saves.delete'), run: () => this.remove(i), variant: 'danger' });
    if (active) list.push({ label: t('saves.restart'), run: () => this.newGame(i), variant: 'danger' });
    return list;
  }

  private buildActions(): void {
    this.actions.forEach((b) => b.destroy());
    const { actX, actW } = this.layout();
    const list = this.actionsFor(this.selected);
    const gap = Math.min(24, Math.floor((GAME_HEIGHT - 40 - 30) / list.length));
    this.actions = list.map((a, k) =>
      new PixelButton(this, actX + actW / 2, 40 + 9 + k * gap, a.label, () => !this.busy && a.run(), { size: 8, padY: 2, minWidth: actW, variant: a.variant ?? 'secondary' }),
    );
  }

  private select(i: number): void {
    const next = Phaser.Math.Wrap(i, 0, SLOT_COUNT);
    if (next === this.selected) return;
    this.selected = next;
    sfx.play('select');
    this.build();
  }

  private say(text: string, color: number = COLORS.cyan): void {
    this.message.setText(text).setColor(hex(color)).setAlpha(1);
    this.tweens.killTweensOf(this.message);
    this.tweens.add({ targets: this.message, alpha: 0, delay: 4000, duration: 500 });
  }

  private use(i: number): void {
    sfx.play('confirm');
    this.cameras.main.fadeOut(250, 26, 28, 44);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => saveManager.switchSlot(i));
  }

  private newGame(i: number): void {
    // Espaço com save: confirma antes de apagar.
    if (!this.summaries[i].empty && !window.confirm(t('saves.confirmNew', { n: i + 1 }))) return;
    sfx.play('confirm');
    saveManager.startNewGame(i);
  }

  private remove(i: number): void {
    if (!window.confirm(t('saves.confirmDelete', { n: i + 1 }))) return;
    if (saveManager.deleteSlot(i)) {
      sfx.play('hurt');
      this.say(t('saves.deleted', { n: i + 1 }), COLORS.orange);
      this.build();
    }
  }

  private async copyCode(i: number): Promise<void> {
    const data = saveManager.slotData(i);
    if (!data) return;
    this.busy = true;
    const code = await encodeSaveCode(data);
    this.busy = false;
    const manual = (): void => {
      window.prompt(t('saves.copyManual'), code);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(code)
        .then(() => {
          sfx.play('confirm');
          this.say(t('saves.copied', { n: code.length }), COLORS.lightGreen);
        })
        .catch(manual);
    } else manual();
  }

  private download(i: number): void {
    const data = saveManager.slotData(i);
    if (!data) return;
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixel-runner-save-${i + 1}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      sfx.play('confirm');
      this.say(t('saves.downloaded', { file: a.download }), COLORS.lightGreen);
    } catch {
      this.say(t('saves.error.download'), COLORS.red);
    }
  }

  private pasteCode(i: number): void {
    const text = window.prompt(t('saves.pastePrompt'), '');
    if (text) void this.receive(i, text);
  }

  private openFile(i: number): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      file
        .text()
        .then((text) => this.receive(i, text))
        .catch(() => this.say(t('saves.error.read'), COLORS.red));
    };
    input.click();
  }

  /** Save recebido (código ou arquivo): confere e grava no espaço escolhido. */
  private async receive(i: number, text: string): Promise<void> {
    this.busy = true;
    const result = await decodeSaveCode(text, TOTAL_LEVELS);
    this.busy = false;
    if (!result.ok) {
      sfx.play('hurt');
      this.say(t(`saves.error.${result.error}`), COLORS.red);
      return;
    }
    if (!this.summaries[i].empty && !window.confirm(t('saves.confirmReplace', { n: i + 1 }))) return;
    const save: SaveData = result.save;
    if (!saveManager.importToSlot(i, save)) {
      this.say(t('saves.error.write'), COLORS.red);
      return;
    }
    sfx.play('extraLife');
    this.say(t('saves.received', { n: i + 1 }), COLORS.lightGreen);
    this.build();
  }

  update(): void {
    this.tick();
  }
}

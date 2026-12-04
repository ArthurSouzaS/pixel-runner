import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { onTouchModeChange, usingTouch } from '../input/touchState';
import { pixelText } from './text';

export interface MenuItem {
  label: string | (() => string);
  action: () => void;
  enabled?: () => boolean;
  /** Cor do botão: 'primary' (verde, a ação principal) ou 'danger' (vermelho, sair/desligar). */
  variant?: 'primary' | 'danger';
}

/** Cores de cada botão: face, brilho em cima, sombra embaixo. */
const PLATES = {
  normal: { face: 0x333c57, light: 0x566c86, dark: 0x1a1c2c },
  primary: { face: 0x38b764, light: 0xa7f070, dark: 0x257179 },
  danger: { face: 0xb13e53, light: 0xef7d57, dark: 0x5d275d },
  off: { face: 0x262b3f, light: 0x333c57, dark: 0x1a1c2c },
};

/**
 * Coluna de botões navegável por teclado (setas + Enter/Espaço), controle, mouse e toque.
 * Todos os botões têm a mesma largura e cada um é desenhado como um botão de verdade
 * (contorno, face, brilho e sombra); o escolhido ganha borda dourada e a seta.
 */
export class MenuList {
  private texts: Phaser.GameObjects.Text[] = [];
  private cursor: Phaser.GameObjects.Text;
  /** Fundos dos botões (um só desenho para todos). */
  private highlight: Phaser.GameObjects.Graphics;
  /** Largura comum dos botões e altura de cada um. */
  private plateW = 0;
  private plateH = 0;
  /** Botão sendo apertado (afunda 1 px). */
  private pressed = -1;
  /** Altura de cada texto parado (o apertado desce 1 px). */
  private baseY: number[] = [];
  private index = 0;
  private active = true;
  /** Travada (ex.: durante a abertura do menu): não navega nem ativa. */
  private locked = false;
  private readonly keyHandlers: [string, () => void][];
  private readonly kb: Phaser.Input.Keyboard.KeyboardPlugin | null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private items: MenuItem[],
    spacing = 18,
    size = 10,
  ) {
    this.highlight = scene.add.graphics();
    items.forEach((item, i) => {
      const text = pixelText(scene, x, y + i * spacing, this.labelOf(item), { size }).setOrigin(0.5);
      text.setInteractive({ useHandCursor: true });
      text.on('pointerover', () => this.select(i, false));
      text.on('pointerdown', () => {
        if (!this.active || this.locked || !this.isEnabled(i)) return;
        this.select(i, false);
        this.pressed = i;
        this.refresh();
        // Mostra o botão afundando antes de trocar de tela.
        scene.time.delayedCall(70, () => {
          this.pressed = -1;
          this.activate();
        });
      });
      text.on('pointerout', () => {
        if (this.pressed === i) this.pressed = -1;
      });
      this.texts.push(text);
      this.baseY.push(text.y);
    });
    this.measure(spacing);
    this.cursor = pixelText(scene, 0, 0, '>', { size, color: COLORS.yellow }).setOrigin(0.5);
    scene.tweens.add({ targets: this.cursor, alpha: 0.3, duration: 400, yoyo: true, repeat: -1 });

    this.kb = scene.input.keyboard;
    this.keyHandlers = [
      ['keydown-UP', () => this.move(-1)],
      ['keydown-W', () => this.move(-1)],
      ['keydown-DOWN', () => this.move(1)],
      ['keydown-S', () => this.move(1)],
      ['keydown-ENTER', () => this.activate()],
      ['keydown-SPACE', () => this.activate()],
      ['keydown-Z', () => this.activate()],
    ];
    for (const [event, fn] of this.keyHandlers) this.kb?.on(event, fn);
    // No toque não há "opção escolhida" (tocar já abre a próxima tela): o destaque só aparece
    // com teclado, controle ou mouse, e volta na hora se o jogador trocar para eles.
    const off = onTouchModeChange(() => this.active && this.refresh());
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    this.refresh();
  }

  /** Mesma largura para todos (a do maior texto) e a área de toque cobrindo o botão inteiro. */
  private measure(spacing: number): void {
    const widest = Math.max(...this.texts.map((t) => t.width));
    const tall = Math.max(...this.texts.map((t) => t.height));
    this.plateW = Math.max(132, Math.ceil(widest) + 40);
    this.plateW += this.plateW % 2;
    this.plateH = Math.min(Math.ceil(tall) + 6, spacing - 3);
    for (const t of this.texts) {
      const hw = this.plateW / t.scaleX;
      const hh = this.plateH / t.scaleY;
      t.input?.hitArea.setTo((t.width / t.scaleX - hw) / 2, (t.height / t.scaleY - hh) / 2, hw, hh);
    }
  }

  private labelOf(item: MenuItem): string {
    return typeof item.label === 'function' ? item.label() : item.label;
  }

  private isEnabled(i: number): boolean {
    return this.items[i].enabled?.() ?? true;
  }

  getTexts(): Phaser.GameObjects.Text[] {
    return this.texts;
  }

  getCursor(): Phaser.GameObjects.Text {
    return this.cursor;
  }

  /** Fundo da opção escolhida (para pôr num contêiner junto com os textos). */
  getHighlight(): Phaser.GameObjects.Graphics {
    return this.highlight;
  }

  /** Remove os textos e os atalhos de teclado. */
  destroy(): void {
    for (const [event, fn] of this.keyHandlers) this.kb?.off(event, fn);
    this.texts.forEach((t) => t.destroy());
    this.cursor.destroy();
    this.highlight.destroy();
    this.active = false;
  }

  setActive(active: boolean): void {
    this.active = active;
    this.texts.forEach((t) => t.setVisible(active));
    this.cursor.setVisible(active);
    this.highlight.setVisible(active);
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
  }

  move(dir: number): void {
    if (!this.active || this.locked) return;
    let next = this.index;
    for (let n = 0; n < this.items.length; n++) {
      next = (next + dir + this.items.length) % this.items.length;
      if (this.isEnabled(next)) break;
    }
    this.select(next, true);
  }

  select(i: number, withSound: boolean): void {
    if (!this.active || this.locked || !this.isEnabled(i)) return;
    if (i !== this.index && withSound) sfx.play('select');
    this.index = i;
    this.refresh();
  }

  activate(): void {
    if (!this.active || this.locked || !this.isEnabled(this.index)) return;
    sfx.unlock();
    sfx.play('confirm');
    this.items[this.index].action();
    this.refresh();
  }

  refresh(): void {
    const touch = usingTouch();
    const showFocus = this.active && !touch && !this.locked;
    // Se um texto ficou maior que os botões (ex.: "Som: Desligado"), alarga todos.
    const widest = Math.max(...this.texts.map((t) => Math.ceil(t.width) + 40));
    if (widest > this.plateW) this.measure(this.plateH + 3);
    this.texts.forEach((t, i) => {
      t.setText(this.labelOf(this.items[i]));
      const enabled = this.isEnabled(i);
      const focus = i === this.index && (!touch || this.pressed === i);
      t.setColor(hex(!enabled ? COLORS.darkGray : focus && !this.items[i].variant ? COLORS.yellow : COLORS.white));
    });
    this.cursor.setVisible(showFocus);
    this.highlight.setVisible(this.active);
    const current = this.texts[this.index];
    this.cursor.setPosition(Math.round(current.x - this.plateW / 2 + 9), current.y);
    // Mesma camada do texto, mas criado antes dele: fica atrás do texto e na frente do fundo.
    const g = this.highlight.setDepth(current.depth);
    g.clear();
    const w = this.plateW;
    const h = this.plateH;
    this.texts.forEach((t, i) => {
      const enabled = this.isEnabled(i);
      const focus = i === this.index && (showFocus || this.pressed === i);
      const down = this.pressed === i;
      const variant = this.items[i].variant;
      const skin = !enabled ? PLATES.off : variant ? PLATES[variant] : PLATES.normal;
      const bx = Math.round(t.x - w / 2);
      const by = Math.round(this.baseY[i] - h / 2) + (down ? 1 : 0);
      t.setY(this.baseY[i] + (down ? 1 : 0));
      if (!down) g.fillStyle(0x000000, 0.35).fillRect(bx + 1, by + 2, w, h);
      // Contorno (dourado no escolhido), com os cantos cortados.
      g.fillStyle(focus ? 0xffcd75 : 0x1a1c2c, 1).fillRect(bx + 1, by, w - 2, h).fillRect(bx, by + 1, w, h - 2);
      g.fillStyle(skin.face, 1).fillRect(bx + 1, by + 1, w - 2, h - 2);
      g.fillStyle(focus ? 0xfff3c4 : skin.light, 1).fillRect(bx + 2, by + 1, w - 4, 1);
      g.fillStyle(skin.dark, 1).fillRect(bx + 2, by + h - 2, w - 4, 1);
      if (focus) {
        g.fillStyle(0xffffff, 0.08).fillRect(bx + 2, by + 2, w - 4, Math.floor(h / 2) - 1);
      }
    });
  }
}

import Phaser from 'phaser';
import { sfx } from '../audio/Sfx';
import { COLORS, hex } from '../gfx/palette';
import { onTouchModeChange, usingTouch } from '../input/touchState';
import { pixelText } from './text';

export interface MenuItem {
  label: string | (() => string);
  action: () => void;
  enabled?: () => boolean;
}

/**
 * Lista vertical de opções navegável por teclado (setas + Enter/Espaço),
 * mouse e toque.
 */
export class MenuList {
  private texts: Phaser.GameObjects.Text[] = [];
  private cursor: Phaser.GameObjects.Text;
  /** Fundo de botão atrás da opção escolhida. */
  private highlight: Phaser.GameObjects.Graphics;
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
        this.select(i, false);
        this.activate();
      });
      this.texts.push(text);
    });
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
    this.texts.forEach((t, i) => {
      t.setText(this.labelOf(this.items[i]));
      const enabled = this.isEnabled(i);
      t.setColor(hex(!enabled ? COLORS.darkGray : i === this.index && !touch ? COLORS.yellow : COLORS.white));
    });
    this.cursor.setVisible(this.active && !touch && !this.locked);
    this.highlight.setVisible(this.active && !touch);
    const current = this.texts[this.index];
    this.cursor.setPosition(current.x - current.width / 2 - 10, current.y);
    // Fundo de botão (contorno escuro, face e brilho em cima) atrás da opção escolhida.
    const w = Math.ceil(current.width) + 34;
    const h = Math.ceil(current.height) + 4;
    const bx = Math.round(current.x - w / 2);
    const by = Math.round(current.y - h / 2);
    // Mesma camada do texto, mas criado antes dele: fica atrás do texto e na frente do fundo.
    const g = this.highlight.setDepth(current.depth);
    g.clear();
    g.fillStyle(0x000000, 0.3).fillRect(bx + 1, by + 2, w, h);
    g.fillStyle(0x1a1c2c, 0.95).fillRect(bx + 1, by, w - 2, h).fillRect(bx, by + 1, w, h - 2);
    g.fillStyle(0x333c57, 0.95).fillRect(bx + 1, by + 1, w - 2, h - 2);
    g.fillStyle(0xffcd75, 0.9).fillRect(bx + 2, by + 1, w - 4, 1);
    g.fillStyle(0x1a1c2c).fillRect(bx + 2, by + h - 2, w - 4, 1);
  }
}

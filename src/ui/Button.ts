import Phaser from 'phaser';
import { t } from '../i18n';
import { GAME_WIDTH } from '../gfx/textures';
import { sfx } from '../audio/Sfx';
import { COLORS } from '../gfx/palette';
import { pixelText } from './text';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'accent';

const SKINS: Record<ButtonVariant, { face: number; light: number; dark: number; hover: number; text: number }> = {
  primary: { face: 0x38b764, light: 0xa7f070, dark: 0x257179, hover: 0x4fcf7a, text: COLORS.white },
  secondary: { face: 0x333c57, light: 0x566c86, dark: 0x1a1c2c, hover: 0x41496a, text: COLORS.white },
  danger: { face: 0xb13e53, light: 0xef7d57, dark: 0x5d275d, hover: 0xc94f66, text: COLORS.white },
  accent: { face: 0xffcd75, light: 0xfff3c4, dark: 0xef7d57, hover: 0xffdb94, text: COLORS.ink },
};

export interface ButtonOptions {
  size?: number;
  variant?: ButtonVariant;
  minWidth?: number;
  /** Ponto do botão que fica em (x, y): [0,0] canto de cima à esquerda, [1,0.5] meio da direita... */
  anchor?: [number, number];
  padX?: number;
  padY?: number;
}

/**
 * Botão em pixel art: contorno, face colorida com brilho em cima e sombra embaixo, sombra
 * projetada, cor mais clara ao passar o mouse e "afunda" ao tocar. Desenhado com retângulos
 * cheios (bordas nunca somem por causa de meio pixel). Dispara ao soltar em cima dele.
 */
export class PixelButton extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly opts: Required<ButtonOptions>;
  private pressed = false;
  private hovered = false;
  private enabled = true;
  private bw = 0;
  private baseX = 0;
  private baseY = 0;
  private bh = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, private readonly onClick: () => void, opts: ButtonOptions = {}) {
    super(scene, x, y);
    this.baseX = x;
    this.baseY = y;
    this.opts = { size: 8, variant: 'secondary', minWidth: 0, anchor: [0.5, 0.5], padX: 8, padY: 4, ...opts };
    this.bg = scene.add.graphics();
    this.label = pixelText(scene, 0, 0, text, { size: this.opts.size, color: SKINS[this.opts.variant].text, strokeThickness: this.opts.variant === 'accent' ? 0 : 3 }).setOrigin(0.5);
    this.add([this.bg, this.label]);
    scene.add.existing(this);
    this.layout();
    this.on('pointerover', () => {
      this.hovered = true;
      this.draw();
    });
    this.on('pointerout', () => {
      this.hovered = false;
      this.pressed = false;
      this.draw();
    });
    this.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      if (!this.enabled) return;
      this.pressed = true;
      this.draw();
    });
    this.on('pointerup', () => {
      if (!this.pressed || !this.enabled) return;
      this.pressed = false;
      this.draw();
      sfx.unlock();
      this.onClick();
    });
  }

  setLabel(text: string): this {
    this.label.setText(text);
    this.layout();
    return this;
  }

  setVariant(variant: ButtonVariant): this {
    this.opts.variant = variant;
    this.label.setColor(Phaser.Display.Color.IntegerToColor(SKINS[variant].text).rgba);
    this.draw();
    return this;
  }

  setEnabled(enabled: boolean): this {
    this.enabled = enabled;
    this.draw();
    return this;
  }

  /** Largura mínima: use a do rótulo mais largo quando o texto do botão troca (evita mudar de tamanho). */
  setMinWidth(width: number): this {
    this.opts.minWidth = width;
    this.layout();
    return this;
  }

  get buttonWidth(): number {
    return this.bw;
  }

  private layout(): void {
    const { padX, padY, minWidth, anchor } = this.opts;
    this.bw = Math.max(minWidth, Math.ceil(this.label.width) + padX * 2);
    this.bh = Math.ceil(this.label.height) + padY * 2;
    // O contêiner fica no centro do botão; a âncora só decide onde fica esse centro.
    this.setPosition(this.baseX + Math.round((0.5 - anchor[0]) * this.bw), this.baseY + Math.round((0.5 - anchor[1]) * this.bh));
    // Área de toque um pouco maior que o desenho (o Phaser mede a partir do canto do contêiner).
    this.setSize(this.bw + 8, this.bh + 6);
    if (this.input) this.input.hitArea.setTo(0, 0, this.bw + 8, this.bh + 6);
    else this.setInteractive({ useHandCursor: true });
    this.draw();
  }

  private draw(): void {
    const s = SKINS[this.opts.variant];
    const g = this.bg;
    const w = this.bw;
    const h = this.bh;
    const x = -Math.floor(w / 2);
    const y = -Math.floor(h / 2);
    const down = this.pressed ? 1 : 0;
    g.clear();
    // Sombra projetada (some quando o botão afunda)
    if (!down) g.fillStyle(0x000000, 0.35).fillRect(x + 1, y + 2, w, h);
    // Contorno com cantos "arredondados" (sem o pixel da quina)
    g.fillStyle(0x1a1c2c).fillRect(x + 1, y + down, w - 2, h).fillRect(x, y + 1 + down, w, h - 2);
    const face = this.enabled ? (this.hovered ? s.hover : s.face) : 0x333c57;
    g.fillStyle(face).fillRect(x + 1, y + 1 + down, w - 2, h - 2);
    // Brilho em cima e sombra embaixo
    g.fillStyle(this.enabled ? s.light : 0x566c86).fillRect(x + 2, y + 1 + down, w - 4, 1);
    g.fillStyle(this.enabled ? s.dark : 0x1a1c2c).fillRect(x + 2, y + h - 2 + down, w - 4, 1);
    this.label.setY(down);
    // Desligado: texto cinza (no botão amarelo o texto escuro sumia no fundo apagado).
    this.label.setAlpha(this.enabled ? 1 : 0.7).setColor(Phaser.Display.Color.IntegerToColor(this.enabled ? SKINS[this.opts.variant].text : 0x94b0c2).rgba);
    this.label.setStroke('#1a1c2c', this.enabled && this.opts.variant === 'accent' ? 0 : 3);
  }
}

/**
 * Desenha uma "moldura" com retângulos cheios (contorno + fundo), sem `setStrokeStyle`:
 * traços de 1 px ficam em meio pixel e, com a tela escalada, alguns lados sumiam.
 */
export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number, fillAlpha: number, border: number, borderW = 1, borderAlpha = 1): void {
  g.fillStyle(border, borderAlpha).fillRect(x, y, w, borderW).fillRect(x, y + h - borderW, w, borderW).fillRect(x, y + borderW, borderW, h - borderW * 2).fillRect(x + w - borderW, y + borderW, borderW, h - borderW * 2);
  g.fillStyle(fill, fillAlpha).fillRect(x + borderW, y + borderW, w - borderW * 2, h - borderW * 2);
}

/**
 * Botão "< Voltar" no canto superior direito (mesmo lugar em todas as telas de menu,
 * em vez de um "Voltar" no meio da lista).
 */
export function addBackButton(scene: Phaser.Scene, onBack: () => void, y = 16): PixelButton {
  return new PixelButton(scene, GAME_WIDTH - 10, y, t('common.backButton'), onBack, { anchor: [1, 0.5], padY: 3 }).setDepth(30);
}

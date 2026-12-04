import Phaser from 'phaser';
import { COLORS, hex } from '../gfx/palette';

export const FONT = '"Press Start 2P", monospace';

export interface TextOptions {
  size?: number;
  color?: number;
  stroke?: number;
  strokeThickness?: number;
  align?: 'left' | 'center' | 'right';
  wrap?: number;
  /** Segue a opção "tamanho do texto" da acessibilidade. */
  scalable?: boolean;
}

/** Multiplicador do tamanho de texto (definido pelas opções de acessibilidade). */
export const textSettings = { scale: 1 };

/** Cria um texto com a fonte pixel e contorno, padrão visual do jogo. */
export function pixelText(scene: Phaser.Scene, x: number, y: number, text: string, opts: TextOptions = {}): Phaser.GameObjects.Text {
  const size = Math.round((opts.size ?? 8) * (opts.scalable ? textSettings.scale : 1));
  const t = scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color: hex(opts.color ?? COLORS.white),
    stroke: hex(opts.stroke ?? COLORS.ink),
    strokeThickness: opts.strokeThickness ?? 3,
    align: opts.align ?? 'left',
    wordWrap: opts.wrap ? { width: opts.wrap * (opts.scalable ? Math.min(1.1, textSettings.scale) : 1) } : undefined,
    resolution: 2,
  });
  return t;
}

/** Folga (px do jogo) em volta de textos clicáveis: letras de 8 px eram alvos pequenos demais no celular. */
export const HIT_PAD_X = 8;
export const HIT_PAD_Y = 2;

/**
 * Faz todo texto clicável aceitar toques um pouco fora das letras. Troca a área de clique
 * padrão por um retângulo com folga, que acompanha o tamanho do texto quando ele muda.
 * Chamado uma vez, antes do jogo começar.
 */
export function enlargeTextHitAreas(): void {
  const proto = Phaser.GameObjects.Text.prototype as unknown as {
    setInteractive: (shape?: unknown, callback?: unknown, dropZone?: boolean) => Phaser.GameObjects.Text;
    updateText: () => Phaser.GameObjects.Text;
    __padded?: boolean;
  };
  if (proto.__padded) return;
  proto.__padded = true;
  const fit = (txt: Phaser.GameObjects.Text): void => {
    const area = txt.input?.hitArea as Phaser.Geom.Rectangle | undefined;
    if (!area || !txt.getData('hitPad')) return;
    area.setTo(-HIT_PAD_X, -HIT_PAD_Y, txt.width + HIT_PAD_X * 2, txt.height + HIT_PAD_Y * 2);
  };
  const setInteractive = proto.setInteractive;
  proto.setInteractive = function (this: Phaser.GameObjects.Text, shape?: unknown, callback?: unknown, dropZone?: boolean) {
    const isConfig = shape === undefined || (typeof shape === 'object' && shape !== null && !('contains' in (shape as object)) && !('hitArea' in (shape as object)) && !(shape instanceof Phaser.Geom.Rectangle));
    if (!isConfig) return setInteractive.call(this, shape, callback, dropZone);
    const cfg = (shape ?? {}) as Phaser.Types.Input.InputConfiguration;
    this.setData('hitPad', true);
    setInteractive.call(this, { ...cfg, hitArea: new Phaser.Geom.Rectangle(0, 0, 1, 1), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
    fit(this);
    return this;
  };
  const updateText = proto.updateText;
  proto.updateText = function (this: Phaser.GameObjects.Text) {
    const out = updateText.call(this);
    fit(this);
    return out;
  };
}

/** Caixa alta segura para a fonte do jogo, que não tem "É" nem "Í" maiúsculos (viram "E" e "I"). */
export function upperText(text: string): string {
  return text.toUpperCase().replace(/É/g, 'E').replace(/Í/g, 'I');
}

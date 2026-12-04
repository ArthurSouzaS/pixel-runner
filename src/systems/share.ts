import type Phaser from 'phaser';
import { PixelButton } from '../ui/Button';
import { t } from '../i18n';
import { findSkin, findHat } from '../logic/shop';
import { gameLink, shareMessage } from '../logic/share';
import { ensurePixSkin } from '../gfx/skins';
import { createCosmeticTextures, HAT_ART } from '../gfx/cosmetics';
import { FONT } from '../ui/text';
import { saveManager } from './saveManager';

export interface ShareCard {
  /** Título grande do feito, ex.: "NOVO RECORDE!". */
  headline: string;
  /** Linha de destaque, ex.: "Arena dos Chefes · 9 chefes". */
  detail: string;
  /** Valor grande, ex.: "4:32.10". */
  value: string;
  /** Feito em texto para a mensagem, ex.: "Venci a Arena dos Chefes em 4:32.10". */
  feat: string;
  /** Estrelas para desenhar (0 = nenhuma). */
  stars?: number;
  /** Cor de destaque. */
  color?: string;
}

const W = 600;
const H = 315;

/** Desenha um quadro de textura do jogo (pixel art) no canvas, sem suavizar. */
function drawFrame(ctx: CanvasRenderingContext2D, scene: Phaser.Scene, key: string, frame: string | number, x: number, y: number, scale: number): void {
  if (!scene.textures.exists(key)) return;
  const f = scene.textures.getFrame(key, frame);
  if (!f) return;
  const img = f.source.image as CanvasImageSource;
  ctx.drawImage(img, f.cutX, f.cutY, f.cutWidth, f.cutHeight, Math.round(x - (f.cutWidth * scale) / 2), Math.round(y - (f.cutHeight * scale) / 2), f.cutWidth * scale, f.cutHeight * scale);
}

/** Imagem do feito (600x315): fundo do jogo, o Pix com os itens equipados, título e valor. */
export function renderShareImage(scene: Phaser.Scene, card: ShareCard): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  // Céu em faixas, morros e chão (como o menu do jogo).
  const sky = ['#1a1c2c', '#29366f', '#3b5dc9', '#41a6f6'];
  sky.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, (i * H * 0.7) / sky.length, W, (H * 0.7) / sky.length + 1);
  });
  ctx.fillStyle = '#f4f4f4';
  for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 53) % 120, 2, 2);
  ctx.fillStyle = '#38b764';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.72);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * 0.72 - Math.sin(x / 70) * 14 - 10);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.fill();
  ctx.fillStyle = '#257179';
  ctx.fillRect(0, H - 46, W, 46);
  ctx.fillStyle = '#5e3a28';
  ctx.fillRect(0, H - 34, W, 34);
  // Painel do texto.
  ctx.fillStyle = 'rgba(26,28,44,0.88)';
  ctx.fillRect(196, 34, 380, 196);
  ctx.strokeStyle = card.color ?? '#ffcd75';
  ctx.lineWidth = 4;
  ctx.strokeRect(196, 34, 380, 196);

  // O Pix (skin e chapéu equipados), grande, à esquerda.
  const save = saveManager.get();
  const skin = findSkin(save.equippedSkin);
  const key = ensurePixSkin(scene, skin.id, skin.colors);
  createCosmeticTextures(scene);
  const px = 104;
  const py = H - 46 - 48;
  drawFrame(ctx, scene, key, 0, px, py, 6);
  const hat = findHat(save.equippedHat);
  const hatArt = HAT_ART[hat.id];
  if (hatArt) drawFrame(ctx, scene, `hat-${hat.id}`, 0, px, py + (-8 - hatArt.top + hatArt.art.length / 2) * 6, 6);
  if (save.equippedPet !== 'none') drawFrame(ctx, scene, `pet-${save.equippedPet}`, 0, px + 60, H - 46 - 30, 4);

  // Textos.
  const text = (s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center'): void => {
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1a1c2c';
    ctx.fillText(s, x + 3, y + 3);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  text('PIXEL RUNNER', 386, 62, 22, '#ffcd75');
  text(card.headline, 386, 104, 16, card.color ?? '#a7f070');
  text(card.detail, 386, 136, 11, '#f4f4f4');
  text(card.value, 386, 176, 26, '#73eff7');
  if (card.stars) {
    for (let i = 0; i < card.stars; i++) drawFrame(ctx, scene, 'star-big', 0, 386 + (i - (card.stars - 1) / 2) * 34, 210, 2);
  }
  text(t('share.cta'), W / 2, H - 17, 11, '#f4f4f4');
  return canvas;
}

/**
 * Compartilha o feito: imagem + mensagem curta + link do jogo. No celular abre o
 * compartilhar do sistema (WhatsApp etc.); sem isso, baixa a imagem e copia a mensagem.
 * Devolve o que aconteceu, para a tela avisar.
 */
export async function shareResult(scene: Phaser.Scene, card: ShareCard): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const link = gameLink(typeof location !== 'undefined' ? location.href : undefined);
  const message = shareMessage(card.feat, t('share.invite'), link);
  const canvas = renderShareImage(scene, card);
  const blob: Blob | null = await new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
  const file = blob ? new File([blob], 'pixel-runner.png', { type: 'image/png' }) : null;
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    if (file && nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], text: message, title: 'Pixel Runner' });
      return 'shared';
    }
    if (nav.share) {
      await nav.share({ text: message, title: 'Pixel Runner', url: link });
      return 'shared';
    }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
  }
  // Sem compartilhar do sistema: baixa a imagem e copia a mensagem.
  if (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pixel-runner.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  await navigator.clipboard?.writeText(message).catch(() => undefined);
  return 'downloaded';
}

/**
 * Botão "Compartilhar" no canto de cima à esquerda (o Voltar fica à direita), igual em todas
 * as telas de resultado. `card` é montado na hora do toque (o recorde pode ter mudado).
 */
export function addShareButton(scene: Phaser.Scene, card: () => ShareCard, x = 10, y = 16, anchor: [number, number] = [0, 0.5]): PixelButton {
  let busy = false;
  const btn = new PixelButton(scene, x, y, t('share.button'), () => {
    if (busy) return;
    busy = true;
    void shareResult(scene, card())
      .then((r) => {
        if (r === 'downloaded') {
          const toast = scene.scene.get('Toast') as { notify?: (title: string, text: string, icon?: string) => void } | null;
          toast?.notify?.(t('share.title'), t('share.saved'), 'star');
        }
      })
      .finally(() => (busy = false));
  }, { anchor, padY: 3, variant: 'accent' }).setDepth(30);
  return btn;
}

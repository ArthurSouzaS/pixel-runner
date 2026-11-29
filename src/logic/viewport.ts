/**
 * Largura do jogo conforme o formato da tela (módulo puro, coberto por testes).
 * A altura é sempre 270; no celular a largura cresce para preencher telas mais
 * compridas que 16:9 (sem faixas pretas nas laterais). No PC fica em 480.
 */
export const BASE_WIDTH = 480;
export const BASE_HEIGHT = 270;
export const MAX_WIDTH = 640;

export function gameWidthFor(screenW: number, screenH: number, touch: boolean): number {
  if (!touch || !(screenW > 0) || !(screenH > 0)) return BASE_WIDTH;
  // Tanto faz se o celular abriu em pé: o jogo é jogado deitado.
  const aspect = Math.max(screenW, screenH) / Math.min(screenW, screenH);
  const width = Math.round((BASE_HEIGHT * aspect) / 2) * 2;
  return Math.min(MAX_WIDTH, Math.max(BASE_WIDTH, width));
}

/**
 * Coordenadas dos botões de toque: guardadas numa tela de referência de 480 de largura.
 * Botões da metade esquerda ficam presos à esquerda e os da metade direita à direita,
 * então o mesmo layout serve para qualquer largura.
 */
export function anchorX(x: number, viewW: number): number {
  return x < BASE_WIDTH / 2 ? x : x + (viewW - BASE_WIDTH);
}

/** Inverso de `anchorX` (posição na tela → referência de 480). */
export function unanchorX(screenX: number, viewW: number): number {
  const extra = viewW - BASE_WIDTH;
  if (screenX < viewW / 2) return Math.min(screenX, BASE_WIDTH / 2 - 1);
  return Math.max(screenX - extra, BASE_WIDTH / 2);
}

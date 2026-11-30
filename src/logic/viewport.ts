/**
 * Largura do jogo conforme o formato da tela (módulo puro, coberto por testes).
 * A altura é sempre 270; no celular a largura cresce para preencher telas mais
 * compridas que 16:9 (sem faixas pretas nas laterais). No PC fica em 480.
 */
export const BASE_WIDTH = 480;
export const BASE_HEIGHT = 270;
export const MAX_WIDTH = 720;
/** Altura máxima (tablets 4:3); entre 16:9 e 4:3 o jogo cresce na altura em vez de ter faixas. */
export const MAX_HEIGHT = 360;

/**
 * Tamanho do jogo (em pixels lógicos) para preencher a tela do celular/tablet sem faixas:
 * telas mais compridas que 16:9 ganham largura (até 640); mais quadradas ganham altura
 * (até 360, o 4:3 dos tablets). No PC fica em 480x270.
 */
export function gameSizeFor(screenW: number, screenH: number, touch: boolean): { width: number; height: number } {
  if (!touch || !(screenW > 0) || !(screenH > 0)) return { width: BASE_WIDTH, height: BASE_HEIGHT };
  const aspect = Math.max(screenW, screenH) / Math.min(screenW, screenH);
  if (aspect >= BASE_WIDTH / BASE_HEIGHT) return { width: gameWidthFor(screenW, screenH, touch), height: BASE_HEIGHT };
  const height = Math.round(BASE_WIDTH / aspect / 2) * 2;
  return { width: BASE_WIDTH, height: Math.min(MAX_HEIGHT, Math.max(BASE_HEIGHT, height)) };
}

/** Posição Y dos botões de toque: os da metade de baixo ficam presos à borda de baixo. */
export function anchorY(y: number, viewH: number): number {
  return y < BASE_HEIGHT / 2 ? y : y + (viewH - BASE_HEIGHT);
}

export function unanchorY(screenY: number, viewH: number): number {
  const extra = viewH - BASE_HEIGHT;
  if (screenY < viewH / 2) return Math.min(screenY, BASE_HEIGHT / 2 - 1);
  return Math.max(screenY - extra, BASE_HEIGHT / 2);
}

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

/**
 * Texto do compartilhamento de um feito: mensagem curta que convida a jogar, com o link do
 * jogo. Módulo puro (a imagem e o envio ficam em `systems/share`).
 */

/** Endereço público do jogo (usado quando não dá para descobrir pelo navegador). */
export const GAME_URL = 'https://arthursouzas.github.io/pixel-runner/';

/** Link do jogo a partir do endereço atual (sem parâmetros), ou o oficial. */
export function gameLink(href?: string): string {
  if (!href) return GAME_URL;
  try {
    const u = new URL(href);
    if (u.protocol !== 'https:' && u.hostname !== 'localhost') return GAME_URL;
    const base = u.pathname.includes('/pixel-runner') ? u.pathname.slice(0, u.pathname.indexOf('/pixel-runner') + '/pixel-runner/'.length) : '/';
    return u.hostname === 'localhost' ? GAME_URL : `${u.origin}${base}`;
  } catch {
    return GAME_URL;
  }
}

/** Mensagem final: o feito, o convite e o link (cabe numa mensagem de celular). */
export function shareMessage(feat: string, invite: string, link: string): string {
  return `${feat} ${invite}\n${link}`;
}

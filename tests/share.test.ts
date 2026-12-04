import { describe, expect, it } from 'vitest';
import { GAME_URL, gameLink, shareMessage } from '../src/logic/share';

describe('compartilhar', () => {
  it('usa o endereço do site publicado, sem parâmetros', () => {
    expect(gameLink('https://arthursouzas.github.io/pixel-runner/?x=1#a')).toBe('https://arthursouzas.github.io/pixel-runner/');
    expect(gameLink('https://arthursouzas.github.io/pixel-runner/index.html')).toBe('https://arthursouzas.github.io/pixel-runner/');
  });
  it('cai no link oficial fora do site (local, arquivo, inválido)', () => {
    expect(gameLink('http://localhost:5174/pixel-runner/')).toBe(GAME_URL);
    expect(gameLink('file:///a/index.html')).toBe(GAME_URL);
    expect(gameLink('nada')).toBe(GAME_URL);
    expect(gameLink(undefined)).toBe(GAME_URL);
  });
  it('mensagem com o feito, o convite e o link', () => {
    expect(shareMessage('Fiz X!', 'Consegue me superar?', GAME_URL)).toBe(`Fiz X! Consegue me superar?\n${GAME_URL}`);
  });
});

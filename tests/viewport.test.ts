import { describe, expect, it } from 'vitest';
import { anchorX, anchorY, gameSizeFor, gameWidthFor, unanchorX, unanchorY } from '../src/logic/viewport';

describe('gameWidthFor', () => {
  it('mantém 480 no PC', () => expect(gameWidthFor(1920, 900, false)).toBe(480));
  it('preenche celulares compridos', () => {
    expect(gameWidthFor(915, 412, true)).toBe(600);
    expect(gameWidthFor(412, 915, true)).toBe(600);
  });
  it('não passa dos limites', () => {
    expect(gameWidthFor(1024, 768, true)).toBe(480);
    expect(gameWidthFor(3000, 900, true)).toBe(720);
    expect(gameWidthFor(0, 0, true)).toBe(480);
  });
});

describe('gameSizeFor', () => {
  it('PC fica em 480x270', () => expect(gameSizeFor(1920, 1080, false)).toEqual({ width: 480, height: 270 }));
  it('celular comprido ganha largura', () => expect(gameSizeFor(915, 412, true)).toEqual({ width: 600, height: 270 }));
  it('tablet ganha altura (sem faixas em cima e embaixo)', () => {
    expect(gameSizeFor(1280, 800, true)).toEqual({ width: 480, height: 300 });
    expect(gameSizeFor(1024, 768, true)).toEqual({ width: 480, height: 360 });
    expect(gameSizeFor(768, 1024, true)).toEqual({ width: 480, height: 360 });
  });
  it('não passa da altura máxima', () => expect(gameSizeFor(1000, 1000, true).height).toBe(360));
});

describe('anchorY', () => {
  it('prende a metade de baixo à borda de baixo', () => {
    expect(anchorY(40, 360)).toBe(40);
    expect(anchorY(230, 360)).toBe(320);
    expect(unanchorY(320, 360)).toBe(230);
    for (const y of [10, 134, 135, 260]) expect(unanchorY(anchorY(y, 270), 270)).toBe(y);
  });
});

describe('anchorX', () => {
  it('prende a metade direita à borda direita', () => {
    expect(anchorX(40, 600)).toBe(40);
    expect(anchorX(440, 600)).toBe(560);
    expect(unanchorX(560, 600)).toBe(440);
    expect(unanchorX(40, 600)).toBe(40);
  });
  it('não muda nada em 480', () => {
    for (const x of [10, 239, 240, 470]) expect(unanchorX(anchorX(x, 480), 480)).toBe(x);
  });
});

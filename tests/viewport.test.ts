import { describe, expect, it } from 'vitest';
import { anchorX, gameWidthFor, unanchorX } from '../src/logic/viewport';

describe('gameWidthFor', () => {
  it('mantém 480 no PC', () => expect(gameWidthFor(1920, 900, false)).toBe(480));
  it('preenche celulares compridos', () => {
    expect(gameWidthFor(915, 412, true)).toBe(600);
    expect(gameWidthFor(412, 915, true)).toBe(600);
  });
  it('não passa dos limites', () => {
    expect(gameWidthFor(1024, 768, true)).toBe(480);
    expect(gameWidthFor(3000, 900, true)).toBe(640);
    expect(gameWidthFor(0, 0, true)).toBe(480);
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

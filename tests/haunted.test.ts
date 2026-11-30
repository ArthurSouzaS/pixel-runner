import { describe, expect, it } from 'vitest';
import { WISP_PERIOD_MS, WISP_RANGE, switchSolid, switchState, wispOffset } from '../src/logic/haunted';

describe('Mundo 9: blocos que trocam e fantasminhas', () => {
  it('cada pulo inverte quais blocos estão sólidos', () => {
    expect(switchState(0)).toBe(0);
    expect(switchState(1)).toBe(1);
    expect(switchState(2)).toBe(0);
    expect(switchSolid({ phase: 0 }, switchState(0))).toBe(true);
    expect(switchSolid({ phase: 1 }, switchState(0))).toBe(false);
    expect(switchSolid({ phase: 1 }, switchState(3))).toBe(true);
  });
  it('o fantasminha vai e volta dentro do alcance', () => {
    for (let t = 0; t < WISP_PERIOD_MS * 2; t += 97) {
      const o = wispOffset(t);
      expect(Math.abs(o.dx)).toBeLessThanOrEqual(WISP_RANGE * 16 + 0.001);
      expect(Math.abs(o.dy)).toBeLessThanOrEqual(5.001);
    }
    expect(wispOffset(WISP_PERIOD_MS / 4).dx).toBeCloseTo(WISP_RANGE * 16);
    expect(wispOffset(0).facing).toBe(1);
    expect(wispOffset(WISP_PERIOD_MS / 2).facing).toBe(-1);
  });
});

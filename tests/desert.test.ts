import { describe, expect, it } from 'vitest';
import { SANDSTORM_WARN_MS, sandstormAt } from '../src/logic/desert';

describe('tempestade de areia', () => {
  const s = { period: 8000, on: 2500, strength: -90 };
  it('fica calma, avisa e depois sopra forte', () => {
    expect(sandstormAt(s, 0)).toEqual({ phase: 'calm', wind: 0 });
    const warn = sandstormAt(s, 8000 - 2500 - SANDSTORM_WARN_MS + 10);
    expect(warn.phase).toBe('warning');
    expect(Math.abs(warn.wind)).toBeLessThan(Math.abs(s.strength));
    expect(sandstormAt(s, 7000)).toEqual({ phase: 'blowing', wind: -90 });
    expect(sandstormAt(s, 8100).phase).toBe('calm');
  });
});

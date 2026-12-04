import { describe, expect, it } from 'vitest';
import { SAMPLE_LEVELS } from '../src/logic/editorSamples';
import { EDITOR_HEIGHT, EDITOR_TOOLS, validateCustomLevel } from '../src/logic/editor';

describe('fases de exemplo do editor', () => {
  it('são válidas e usam só peças da paleta', () => {
    const chars = new Set(EDITOR_TOOLS.map((t) => t.char));
    for (const s of SAMPLE_LEVELS) {
      expect(s.map.length, s.id).toBe(EDITOR_HEIGHT);
      expect(new Set(s.map.map((r) => r.length)).size, s.id).toBe(1);
      for (const row of s.map) for (const c of row) expect(chars.has(c), `${s.id}: ${c}`).toBe(true);
      expect(validateCustomLevel(s).errors, s.id).toEqual([]);
    }
  });
});

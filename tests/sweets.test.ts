import { describe, expect, it } from 'vitest';
import { COTTON_MAX_SINK, JELLY_BOUNCE, JELLY_BOUNCE_HIGH, cottonSink, jellyBounce } from '../src/logic/sweets';

describe('Mundo 10: gelatina e algodão-doce', () => {
  it('segurar o pulo quica mais alto na gelatina', () => {
    expect(jellyBounce(false)).toBe(JELLY_BOUNCE);
    expect(jellyBounce(true)).toBe(JELLY_BOUNCE_HIGH);
    expect(JELLY_BOUNCE_HIGH).toBeGreaterThan(JELLY_BOUNCE);
  });
  it('algodão-doce afunda com alguém em cima e volta quando sai', () => {
    let s = 0;
    for (let i = 0; i < 10; i++) s = cottonSink(s, true, 100);
    expect(s).toBeGreaterThan(20);
    for (let i = 0; i < 100; i++) s = cottonSink(s, true, 100);
    expect(s).toBe(COTTON_MAX_SINK);
    for (let i = 0; i < 100; i++) s = cottonSink(s, false, 100);
    expect(s).toBe(0);
  });
});

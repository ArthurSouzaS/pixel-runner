import { describe, expect, it } from 'vitest';
import { CRUSHER_HOLD_MS, CRUSHER_RISE_MS, CRUSHER_SLAM_MS, CRUSHER_WARN_MS, crusherDangerous, crusherStateAt } from '../src/logic/fortress';

describe('prensas', () => {
  const c = { x: 0, y: 1, width: 2, drop: 5, period: 3500, offset: 0 };
  const wait = c.period - (CRUSHER_WARN_MS + CRUSHER_SLAM_MS + CRUSHER_HOLD_MS + CRUSHER_RISE_MS);
  it('espera em cima, avisa, desce, fica embaixo e sobe', () => {
    expect(crusherStateAt(c, 0).phase).toBe('up');
    expect(crusherStateAt(c, wait + 10).phase).toBe('warning');
    expect(crusherStateAt(c, wait + CRUSHER_WARN_MS + CRUSHER_SLAM_MS + 10)).toEqual({ phase: 'down', drop: 1 });
    const rising = crusherStateAt(c, wait + CRUSHER_WARN_MS + CRUSHER_SLAM_MS + CRUSHER_HOLD_MS + CRUSHER_RISE_MS / 2);
    expect(rising.phase).toBe('rise');
    expect(rising.drop).toBeCloseTo(0.5, 1);
  });
  it('só machuca descendo ou embaixo', () => {
    expect(crusherDangerous({ phase: 'warning', drop: 0 })).toBe(false);
    expect(crusherDangerous({ phase: 'slam', drop: 0.5 })).toBe(true);
    expect(crusherDangerous({ phase: 'down', drop: 1 })).toBe(true);
    expect(crusherDangerous({ phase: 'rise', drop: 0.8 })).toBe(false);
  });
  it('o atraso dessincroniza prensas vizinhas', () => {
    const other = { ...c, offset: 1700 };
    expect(crusherStateAt(c, wait + 10).phase).not.toBe(crusherStateAt(other, wait + 10).phase);
  });
});

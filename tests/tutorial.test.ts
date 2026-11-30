import { describe, expect, it } from 'vitest';
import { TUTORIAL_STEPS, Tutorial } from '../src/logic/tutorial';

describe('tutorial da fase 1', () => {
  it('uma tarefa por vez, na ordem', () => {
    const tut = new Tutorial();
    expect(tut.current).toBe('move');
    expect(tut.record('move')).toBe(true);
    expect(tut.current).toBe('jump');
    expect(tut.advance()).toEqual(['move']);
  });

  it('o que foi feito antes da hora conta quando chega a vez', () => {
    const tut = new Tutorial();
    expect(tut.record('dash')).toBe(false);
    tut.record('move');
    tut.record('jump');
    tut.record('doubleJump');
    tut.record('stomp');
    expect(tut.current).toBe('checkpoint');
    tut.record('checkpoint');
    expect(tut.finished).toBe(true);
    expect(tut.index).toBe(TUTORIAL_STEPS.length);
    expect(tut.advance()).toEqual(TUTORIAL_STEPS);
  });
});

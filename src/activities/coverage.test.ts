import { describe, expect, it } from 'vitest';
import { Coverage } from './VideoActivity';

function playThrough(c: Coverage, from: number, to: number, step = 0.2) {
  for (let t = from; t <= to + 1e-9; t += step) c.sample(t);
}

describe('video watch coverage (FR-VI-4)', () => {
  it('counts continuous playback', () => {
    const c = new Coverage(0, 10);
    playThrough(c, 0, 10);
    expect(c.pct).toBe(100);
  });
  it('does not count skipping ahead', () => {
    const c = new Coverage(0, 10);
    playThrough(c, 0, 2);
    c.sample(9); // seek
    playThrough(c, 9, 10);
    expect(c.pct).toBeLessThan(50);
  });
  it('does not double-count rewatching', () => {
    const c = new Coverage(0, 10);
    playThrough(c, 0, 5);
    c.reset();
    playThrough(c, 0, 5);
    expect(c.pct).toBeLessThanOrEqual(60);
  });
  it('handles a start offset (embedded videos)', () => {
    const c = new Coverage(30, 10);
    playThrough(c, 30, 40);
    expect(c.pct).toBe(100);
  });
});

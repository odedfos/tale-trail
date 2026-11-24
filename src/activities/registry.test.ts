import { describe, expect, it, vi } from 'vitest';
import { KNOWN_ACTIVITY_TYPES } from '../content/validate';
import type { Chapter } from '../content/types';
import './index';
import { getActivityType, playableActivities } from './registry';

describe('activity registry (FR-CM-5)', () => {
  it('registers every type the validator knows', () => {
    for (const t of Object.keys(KNOWN_ACTIVITY_TYPES)) expect(getActivityType(t), t).toBeDefined();
  });
  it('skips unknown types with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const ch = {
      id: 'x', title: 'x', video: { src: 'v.mp4', durationSec: 10 }, words: [], sentences: [],
      activities: [{ id: 'a', type: 'video' }, { id: 'b', type: 'hologram' }],
    } as Chapter;
    expect(playableActivities(ch).map((a) => a.id)).toEqual(['a']);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});

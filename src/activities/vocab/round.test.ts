import { describe, expect, it } from 'vitest';
import type { Word } from '../../content/types';
import { distractorsFor, optionsFor } from './round';

const words: Word[] = ['coffee', 'menu', 'cake', 'juice', 'water'].map((t) => ({ id: t, text: t }));

describe('distractors (FR-VO-3)', () => {
  it('comes from the chapter word list and never includes the answer', () => {
    for (let i = 0; i < 20; i++) {
      const d = distractorsFor(words[0], words, 3);
      expect(d).toHaveLength(3);
      expect(d.map((w) => w.id)).not.toContain('coffee');
      expect(new Set(d.map((w) => w.id)).size).toBe(3);
    }
  });
  it('uses listed distractors when the content gives them', () => {
    const w: Word = { id: 'tea', text: 'tea', distractors: ['juice', 'milk'] };
    const d = distractorsFor(w, words, 3).map((x) => x.text).sort();
    expect(d).toEqual(['juice', 'milk']);
  });
  it('builds options that include the answer once', () => {
    const o = optionsFor(words[1], words, 4);
    expect(o).toHaveLength(4);
    expect(o.filter((w) => w.id === 'menu')).toHaveLength(1);
  });
});

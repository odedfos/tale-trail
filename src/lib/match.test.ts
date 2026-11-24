import { describe, expect, it } from 'vitest';
import { bestSpeechMatch, compareSpeech, matchOrder, normalise, sentenceTiles } from './match';

describe('normalise', () => {
  it('ignores case and punctuation', () => {
    expect(normalise('Can I have a COFFEE, please?')).toEqual(['can', 'i', 'have', 'a', 'coffee', 'please']);
  });
  it('expands common contractions (FR-PR-8)', () => {
    expect(normalise("I'm here")).toEqual(['i', 'am', 'here']);
    expect(normalise("It’s cold, isn't it?")).toEqual(['it', 'is', 'cold', 'is', 'not', 'it']);
    expect(normalise("We can't, we won't")).toEqual(['we', 'can', 'not', 'we', 'will', 'not']);
    expect(normalise("I'd like")).toEqual(['i', 'would', 'like']);
  });
  it('keeps possessives', () => {
    expect(normalise("Tom's cake")).toEqual(["tom's", 'cake']);
  });
  it('spells out small numbers', () => {
    expect(normalise('I have 2 cats')).toEqual(['i', 'have', 'two', 'cats']);
  });
});

describe('sentence tiles and order', () => {
  it('strips punctuation and lowercases the first word', () => {
    expect(sentenceTiles('Can I have a coffee, please?')).toEqual(['can', 'I', 'have', 'a', 'coffee', 'please']);
    expect(sentenceTiles("I'm hungry.")).toEqual(["I'm", 'hungry']);
  });
  it('accepts the sentence regardless of case and punctuation (FR-SB-6)', () => {
    const tiles = sentenceTiles('Can I have a coffee, please?');
    expect(matchOrder(tiles, 'Can I have a coffee, please?')).toBe('Can I have a coffee, please?');
  });
  it('accepts listed alternative orders (FR-SB-3)', () => {
    const ans = ['please', 'can', 'I', 'have', 'a', 'coffee'];
    expect(matchOrder(ans, 'Can I have a coffee, please?')).toBeNull();
    expect(matchOrder(ans, 'Can I have a coffee, please?', ['Please, can I have a coffee?'])).toBe('Please, can I have a coffee?');
  });
  it('rejects wrong orders', () => {
    expect(matchOrder(['I', 'can', 'have', 'a', 'coffee', 'please'], 'Can I have a coffee, please?')).toBeNull();
  });
});

describe('compareSpeech', () => {
  it('scores a perfect match', () => {
    const r = compareSpeech('Can I have a coffee, please?', 'can i have a coffee please');
    expect(r.score).toBe(100);
    expect(r.words.every((w) => w.ok)).toBe(true);
  });
  it('marks missed words red (FR-PR-4)', () => {
    const r = compareSpeech('Can I have a coffee, please?', 'can I have coffee');
    expect(r.words.map((w) => w.ok)).toEqual([true, true, true, false, true, false]);
    expect(r.score).toBe(67);
  });
  it('treats contractions as equal both ways', () => {
    expect(compareSpeech("I'm hungry.", 'I am hungry').score).toBe(100);
    expect(compareSpeech('I am hungry.', "I'm hungry").score).toBe(100);
  });
  it('ignores extra spoken words', () => {
    expect(compareSpeech('Thank you.', 'um thank you very much').score).toBe(100);
  });
  it('handles empty input', () => {
    expect(compareSpeech('Hello there.', '').score).toBe(0);
  });
  it('picks the best alternative', () => {
    const r = bestSpeechMatch('Here is the menu.', ['hear is the men', 'here is the menu']);
    expect(r.score).toBe(100);
    expect(r.heard).toBe('here is the menu');
  });
});

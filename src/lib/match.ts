// Answer matching for sentence building (FR-SB-3, FR-SB-6) and pronunciation
// (FR-PR-3, FR-PR-4, FR-PR-8). Case and punctuation never matter.

const PRONOUN_IS = new Set([
  'he', 'she', 'it', 'that', 'what', 'there', 'where', 'who', 'how', 'here', 'this', 'when', 'why',
]);

const SPECIAL: Record<string, string[]> = {
  "can't": ['can', 'not'],
  cannot: ['can', 'not'],
  "won't": ['will', 'not'],
  "shan't": ['shall', 'not'],
  "let's": ['let', 'us'],
  "ain't": ['is', 'not'],
};

const NUMBERS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
];

/** Splits text into display words, keeping punctuation attached (used for showing feedback). */
export function displayWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

/** Lowercases and strips punctuation from one word; keeps inner apostrophes. */
export function bareWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')
    .replace(/^'+|'+$/g, '')
    .replace(/[^\p{L}\p{N}'-]/gu, '');
}

/** Expands one bare word into comparable tokens: contractions split, numbers spelled out. */
export function expandWord(bare: string): string[] {
  if (!bare) return [];
  if (SPECIAL[bare]) return SPECIAL[bare];
  if (/^\d+$/.test(bare)) {
    const n = Number(bare);
    return n <= 20 ? [NUMBERS[n]] : [bare];
  }
  const m = bare.match(/^(.+?)(n't|'re|'ve|'ll|'d|'m|'s)$/);
  if (m) {
    const [, stem, suf] = m;
    switch (suf) {
      case "n't":
        return [stem, 'not'];
      case "'re":
        return [stem, 'are'];
      case "'ve":
        return [stem, 'have'];
      case "'ll":
        return [stem, 'will'];
      case "'d":
        return [stem, 'would'];
      case "'m":
        return [stem, 'am'];
      case "'s":
        // Only pronoun + is; "Tom's cake" stays a possessive.
        return PRONOUN_IS.has(stem) ? [stem, 'is'] : [bare];
    }
  }
  return bare.split('-').filter(Boolean);
}

export function normalise(text: string): string[] {
  return displayWords(text).flatMap((w) => expandWord(bareWord(w)));
}

// ---------- Sentence building ----------

/**
 * Tiles for a sentence: its words without punctuation. The first word is
 * lowercased (unless it is "I" or an "I" contraction) so capitalisation does
 * not give the answer away (FR-SB-6).
 */
export function sentenceTiles(text: string): string[] {
  const words = displayWords(text)
    .map((w) => w.replace(/[‘’]/g, "'").replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, ''))
    .filter(Boolean);
  if (words.length > 0 && !/^I('|$)/.test(words[0])) words[0] = words[0].toLowerCase();
  return words;
}

function key(words: string[]): string {
  return words.map(bareWord).filter(Boolean).join(' ');
}

/**
 * Checks a tile order against the sentence and its accepted alternatives.
 * Returns the correctly formatted sentence that matched, or null.
 */
export function matchOrder(answer: string[], text: string, acceptedOrders: string[] = []): string | null {
  const k = key(answer);
  for (const candidate of [text, ...acceptedOrders]) {
    if (key(displayWords(candidate)) === k) return candidate;
  }
  return null;
}

// ---------- Pronunciation ----------

export interface WordResult {
  word: string;
  ok: boolean;
}

export interface SpeechMatch {
  words: WordResult[];
  /** Share of target words recognised, 0–100 (FR-PR-4). */
  score: number;
}

/** Longest-common-subsequence alignment: which target tokens appear, in order, in the spoken tokens. */
function lcsMatched(target: string[], spoken: string[]): boolean[] {
  const n = target.length;
  const m = spoken.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = target[i] === spoken[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Array<boolean>(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (target[i] === spoken[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return ok;
}

/** Compares what was heard with the target sentence, word by word. */
export function compareSpeech(target: string, spoken: string): SpeechMatch {
  const display = displayWords(target);
  const groups = display.map((w) => expandWord(bareWord(w)));
  const flat = groups.flat();
  const matched = lcsMatched(flat, normalise(spoken));
  let pos = 0;
  const words: WordResult[] = display.map((word, i) => {
    const g = groups[i];
    const ok = g.length === 0 || g.every((_, k) => matched[pos + k]);
    pos += g.length;
    return { word, ok };
  });
  const counted = words.filter((_, i) => groups[i].length > 0);
  const score = counted.length === 0 ? 100 : Math.round((counted.filter((w) => w.ok).length / counted.length) * 100);
  return { words, score };
}

/** Picks the best of several recognition alternatives. */
export function bestSpeechMatch(target: string, alternatives: string[]): SpeechMatch & { heard: string } {
  let best: (SpeechMatch & { heard: string }) | null = null;
  for (const alt of alternatives) {
    const r = compareSpeech(target, alt);
    if (!best || r.score > best.score) best = { ...r, heard: alt };
  }
  return best ?? { ...compareSpeech(target, ''), heard: '' };
}

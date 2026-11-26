import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityBase, Word } from '../../content/types';
import { playItem, sfx } from '../../lib/audio';
import { pickDistinct, shuffled } from '../../lib/random';
import { WordImage } from '../../ui/common';
import type { ActivityProps } from '../types';
import { activityWords } from './round';
import { Icon } from '../../ui/icons';

interface Card {
  key: string;
  word: Word;
  face: 'word' | 'picture';
}

/**
 * Memory score: every pair costs one turn at best. A learner gets 100% for
 * finishing within 1.5 turns per pair; after that the score drops in
 * proportion to the extra turns.
 */
export function memoryScore(pairs: number, turns: number): number {
  if (pairs === 0) return 100;
  return Math.round(Math.min(1, (1.5 * pairs) / Math.max(turns, pairs)) * 100);
}

/** Flip cards to match word and picture pairs. */
export function MemoryPairs(props: ActivityProps<ActivityBase & { maxPairs?: number }>) {
  const { chapter, activity, setProgress, finish } = props;
  const words = useMemo(() => {
    const all = activityWords(chapter, activity);
    const n = Math.min(activity.maxPairs ?? 6, all.length);
    return activity.shuffle === false ? all.slice(0, n) : pickDistinct(all, n);
  }, [chapter, activity]);
  const cards = useMemo<Card[]>(
    () => shuffled(words.flatMap((w) => [{ key: `${w.id}-w`, word: w, face: 'word' as const }, { key: `${w.id}-p`, word: w, face: 'picture' as const }])),
    [words],
  );
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [turns, setTurns] = useState(0);
  const timer = useRef(0);

  useEffect(() => {
    setProgress(matched.size, words.length);
  }, [matched, words.length, setProgress]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const flip = (c: Card) => {
    if (open.length === 2 || open.includes(c.key) || matched.has(c.word.id)) return;
    sfx.tap();
    if (c.face === 'picture' && !c.word.image) void playItem(chapter, c.word);
    const next = [...open, c.key];
    setOpen(next);
    if (next.length < 2) return;
    setTurns((t) => t + 1);
    const [a, b] = next.map((k) => cards.find((x) => x.key === k)!);
    if (a.word.id === b.word.id) {
      sfx.correct();
      const m = new Set(matched).add(a.word.id);
      setMatched(m);
      setOpen([]);
      void playItem(chapter, a.word);
      if (m.size === words.length) timer.current = window.setTimeout(() => finish(memoryScore(words.length, turns + 1)), 900);
    } else {
      sfx.wrong();
      timer.current = window.setTimeout(() => setOpen([]), 1000);
    }
  };

  return (
    <div className="game">
      <div className={`memory-grid n${cards.length}`}>
        {cards.map((c) => {
          const shown = open.includes(c.key) || matched.has(c.word.id);
          return (
            <button
              key={c.key}
              type="button"
              className={`memory-card ${shown ? 'shown' : ''} ${matched.has(c.word.id) ? 'matched' : ''}`}
              onClick={() => flip(c)}
              aria-label={shown ? (c.face === 'word' ? `Word: ${c.word.text}` : `Picture: ${c.word.text}`) : 'Hidden card'}
              aria-pressed={shown}
            >
              {shown ? (
                c.face === 'word' ? (
                  <span className="memory-word">{c.word.text}</span>
                ) : c.word.image ? (
                  <WordImage chapter={chapter} word={c.word} />
                ) : (
                  <span className="memory-word"><Icon name="speaker" size={30} /></span>
                )
              ) : (
                <span className="memory-back" aria-hidden="true">?</span>
              )}
              {matched.has(c.word.id) && <span className="mark"><Icon name="check" size={16} /></span>}
            </button>
          );
        })}
      </div>
      <p className="muted center" aria-live="polite">
        Turns: {turns}
      </p>
    </div>
  );
}

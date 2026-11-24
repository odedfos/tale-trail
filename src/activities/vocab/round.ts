import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityBase, Chapter, Selection, Word } from '../../content/types';
import { selectIds } from '../../content/validate';
import { sfx } from '../../lib/audio';
import { pickDistinct, shuffled } from '../../lib/random';
import { scoreFromItems } from '../../state/progress';
import type { ActivityProps } from '../types';
import type { FeedbackState } from '../../ui/common';

/** The words an activity uses, in content order. */
export function activityWords(chapter: Chapter, activity: ActivityBase): Word[] {
  const ids = selectIds(activity.words as Selection | undefined, chapter.words.map((w) => w.id));
  return ids.map((id) => chapter.words.find((w) => w.id === id)!).filter(Boolean);
}

/**
 * Wrong answers for a word (FR-VO-3): its own listed distractors if any,
 * otherwise other words from the same chapter.
 */
export function distractorsFor(word: Word, chapterWords: Word[], n: number, rnd = Math.random): Word[] {
  if (word.distractors && word.distractors.length > 0) {
    const asWords = word.distractors.map(
      (t) => chapterWords.find((w) => w.text.toLowerCase() === t.toLowerCase()) ?? { id: `distractor-${t}`, text: t },
    );
    return pickDistinct(asWords, n, rnd);
  }
  const pool = chapterWords.filter((w) => w.id !== word.id && w.text.toLowerCase() !== word.text.toLowerCase());
  return pickDistinct(pool, n, rnd);
}

export function optionsFor(word: Word, chapterWords: Word[], count: number, rnd = Math.random): Word[] {
  return shuffled([word, ...distractorsFor(word, chapterWords, count - 1, rnd)], rnd);
}

export type Phase = 'question' | 'correct' | 'wrong';

/**
 * Runs a round of word items. Score counts first tries only (FR-SC-1); words
 * answered wrong come back at the end until answered right once (FR-VO-5).
 */
export function useWordRound(words: Word[], activity: ActivityBase, props: Pick<ActivityProps, 'setProgress' | 'finish'>) {
  const { setProgress, finish } = props;
  const initial = useMemo(() => (activity.shuffle === false ? words.slice() : shuffled(words)), [words, activity.shuffle]);
  const [queue, setQueue] = useState<Word[]>(initial);
  const [phase, setPhase] = useState<Phase>('question');
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const credits = useRef(new Map<string, number>());
  const [done, setDone] = useState(0);
  const [turn, setTurn] = useState(0);
  const timer = useRef(0);

  useEffect(() => {
    setProgress(done, words.length);
  }, [done, words.length, setProgress]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const current = queue[0];

  const next = useCallback(() => {
    clearTimeout(timer.current);
    setFeedback(null);
    setPhase('question');
    setTurn((t) => t + 1);
    const rest = queue.slice(1);
    setQueue(rest);
    if (rest.length === 0) finish(scoreFromItems(words.map((w) => credits.current.get(w.id) ?? 0)));
  }, [queue, words, finish]);

  /** Records an answer. `credit` (0–1) lets games give partial credit. */
  const answer = useCallback(
    (correct: boolean, answerText: React.ReactNode, credit = 1) => {
      if (!current || phase !== 'question') return;
      if (!credits.current.has(current.id)) credits.current.set(current.id, correct ? credit : 0);
      if (correct) {
        sfx.correct();
        setPhase('correct');
        setFeedback({ kind: 'correct' });
        setDone((d) => d + 1);
        timer.current = window.setTimeout(next, 1100);
      } else {
        sfx.wrong();
        setPhase('wrong');
        setFeedback({ kind: 'wrong', answer: answerText });
        setQueue((q) => [...q, q[0]]);
      }
    },
    [current, phase, next],
  );

  return { current, phase, feedback, answer, next, turn };
}

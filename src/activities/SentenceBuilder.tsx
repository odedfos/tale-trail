import { useEffect, useMemo, useState } from 'react';
import type { ActivityBase, LoadedChapter, Selection, Sentence } from '../content/types';
import { selectIds } from '../content/validate';
import { sfx } from '../lib/audio';
import { bareWord, matchOrder, sentenceTiles } from '../lib/match';
import { pickDistinct, scrambled, shuffled } from '../lib/random';
import { scoreFromItems } from '../state/progress';
import { ActionBar, AudioButton, Feedback, SeeInVideo, Stamp, type FeedbackState } from '../ui/common';
import type { ActivityProps } from './types';
import { Icon } from '../ui/icons';

type Config = ActivityBase & {
  sentences?: Selection;
  /** Extra tiles that do not belong (FR-SB-5). */
  distractors?: number;
  /** Credit lost per "show next word" hint (FR-SB-4). Default 0.25. */
  hintCost?: number;
};

interface Tile {
  id: number;
  text: string;
}

/** Extra words for distractor tiles: other sentences' and the word list's words not in this sentence. */
export function distractorWords(chapter: LoadedChapter, sentence: Sentence, n: number): string[] {
  if (n <= 0) return [];
  const own = new Set(sentenceTiles(sentence.text).map(bareWord));
  const pool = new Set<string>();
  for (const s of chapter.sentences) for (const t of sentenceTiles(s.text)) if (!own.has(bareWord(t))) pool.add(t.toLowerCase() === 'i' ? 'I' : t.toLowerCase());
  for (const w of chapter.words) if (!own.has(bareWord(w.text))) pool.add(w.text);
  return pickDistinct([...pool], n);
}

function makeTiles(chapter: LoadedChapter, s: Sentence, distractors: number): Tile[] {
  const words = [...sentenceTiles(s.text), ...distractorWords(chapter, s, distractors)];
  const tiles = words.map((text, id) => ({ id, text }));
  return scrambled(tiles, (a, b) => a.map((t) => t.text).join(' ') === b.map((t) => t.text).join(' '));
}

/** Put the words of a sentence from the video in order. */
export function SentenceBuilder({ chapter, activity, setProgress, finish }: ActivityProps<Config>) {
  const sentences = useMemo(() => {
    const ids = selectIds(activity.sentences, chapter.sentences.map((s) => s.id));
    const list = ids.map((id) => chapter.sentences.find((s) => s.id === id)!);
    return activity.shuffle === false ? list : shuffled(list);
  }, [chapter, activity]);
  const hintCost = activity.hintCost ?? 0.25;
  const [index, setIndex] = useState(0);
  const [credits, setCredits] = useState<number[]>([]);
  const s = sentences[index];
  const tiles = useMemo(() => (s ? makeTiles(chapter, s, activity.distractors ?? 0) : []), [chapter, s, activity.distractors]);
  const [answer, setAnswer] = useState<Tile[]>([]);
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<{ ok: boolean; formatted: string } | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    setProgress(index, sentences.length);
  }, [index, sentences.length, setProgress]);

  if (!s) return null;
  const target = sentenceTiles(s.text);
  const used = new Set(answer.map((t) => t.id));
  const done = result !== null;

  const add = (t: Tile) => {
    if (done) return;
    sfx.tap();
    setAnswer([...answer, t]);
  };
  const remove = (i: number) => {
    if (done) return;
    setAnswer(answer.filter((_, k) => k !== i));
  };

  /** Reveal the next correct word: keep the correct prefix, then add the next word (FR-SB-4). */
  const hint = () => {
    if (done) return;
    let prefix = 0;
    while (prefix < answer.length && prefix < target.length && bareWord(answer[prefix].text) === bareWord(target[prefix])) prefix++;
    if (prefix >= target.length) return;
    const kept = answer.slice(0, prefix);
    const keptIds = new Set(kept.map((t) => t.id));
    const nextTile = tiles.find((t) => !keptIds.has(t.id) && bareWord(t.text) === bareWord(target[prefix]));
    if (!nextTile) return;
    setHints(hints + 1);
    setAnswer([...kept, nextTile]);
  };

  const check = () => {
    const formatted = matchOrder(
      answer.map((t) => t.text),
      s.text,
      s.acceptedOrders,
    );
    const ok = formatted !== null;
    const credit = ok ? Math.max(0, 1 - hints * hintCost) : 0;
    setCredits([...credits, credit]);
    setResult({ ok, formatted: formatted ?? s.text });
    if (ok) {
      sfx.correct();
      setFeedback({ kind: 'correct', text: hints > 0 ? 'Correct!' : undefined });
    } else {
      sfx.wrong();
      setFeedback({ kind: 'wrong', answer: <strong>{s.text}</strong> });
    }
  };

  const next = () => {
    if (index + 1 >= sentences.length) {
      finish(scoreFromItems(credits));
      return;
    }
    setIndex(index + 1);
    setAnswer([]);
    setHints(0);
    setResult(null);
    setFeedback(null);
  };

  return (
    <div className="game">
      <div className="prompt-audio">
        <AudioButton key={s.id} chapter={chapter} item={s} big autoPlay label="Listen again" />
      </div>
      <div className={`answer-line ${result ? (result.ok ? 'correct' : 'wrong') : ''}`} aria-label="Your sentence" role="group">
        {done ? (
          <>
            <p className="answer-final">{result.ok ? result.formatted : answer.map((t) => t.text).join(' ')}</p>
            {result.ok && <Stamp text={hints === 0 ? 'Great!' : 'Yes!'} className="stamp-corner" />}
          </>
        ) : answer.length === 0 ? (
          <span className="answer-placeholder">Tap the words in order</span>
        ) : (
          answer.map((t, i) => (
            <button key={t.id} type="button" className="tile in-answer" onClick={() => remove(i)} aria-label={`${t.text}, tap to remove`}>
              {t.text}
            </button>
          ))
        )}
      </div>
      <div className="tile-pool" role="group" aria-label="Words">
        {tiles.map((t) => (
          <button key={t.id} type="button" className="tile" disabled={used.has(t.id) || done} onClick={() => add(t)} aria-label={t.text}>
            {used.has(t.id) ? ' ' : t.text}
          </button>
        ))}
      </div>
      <Feedback state={feedback} />
      {done && <SeeInVideo chapter={chapter} clip={s.clip} />}
      <ActionBar>
        {done ? (
          <button type="button" className="btn btn-primary btn-block" onClick={next}>
            Next
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={hint} aria-label="Hint: show the next word">
              <Icon name="bulb" size={20} /> Hint
            </button>
            <button type="button" className="btn btn-primary btn-grow" disabled={answer.length === 0} onClick={check}>
              Check
            </button>
          </>
        )}
      </ActionBar>
    </div>
  );
}

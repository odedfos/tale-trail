import { useMemo, useState } from 'react';
import type { ActivityBase, Word } from '../../content/types';
import { findGapSentence } from '../../content/validate';
import { ActionBar, AudioButton, Feedback, SeeInVideo, Stamp } from '../../ui/common';
import type { ActivityProps } from '../types';
import { Options } from './Options';
import { activityWords, optionsFor, useWordRound } from './round';

interface GapItem {
  sentence: string;
  before: string;
  after: string;
  clip?: [number, number];
}

function gapFor(word: Word, sentences: { text: string; clip?: [number, number] }[]): GapItem | null {
  const text = findGapSentence(word.text, word.example, sentences.map((s) => s.text));
  if (!text) return null;
  const re = new RegExp(`\\b${word.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  const m = re.exec(text)!;
  const fromVideo = sentences.find((s) => s.text === text);
  return { sentence: text, before: text.slice(0, m.index), after: text.slice(m.index + m[0].length), clip: fromVideo?.clip ?? word.clip };
}

/** A sentence from the video with one word missing; pick the word. */
export function FillGap(props: ActivityProps<ActivityBase & { options?: number }>) {
  const { chapter, activity } = props;
  const gaps = useMemo(() => {
    const map = new Map<string, GapItem>();
    for (const w of activityWords(chapter, activity)) {
      const g = gapFor(w, chapter.sentences);
      if (g) map.set(w.id, g);
    }
    return map;
  }, [chapter, activity]);
  const words = useMemo(() => activityWords(chapter, activity).filter((w) => gaps.has(w.id)), [chapter, activity, gaps]);
  const round = useWordRound(words, activity, props);
  const [picked, setPicked] = useState<string | null>(null);
  const w = round.current;
  const options = useMemo(
    () => (w ? optionsFor(w, chapter.words, Math.min(activity.options ?? 3, chapter.words.length)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w, round.turn],
  );
  if (!w) return null;
  const g = gaps.get(w.id)!;
  const filled = round.phase !== 'question';
  return (
    <div className="game">
      <p className="gap-sentence torn-paper">
        {g.before}
        <span className={`gap-blank ${filled ? 'filled' : ''}`}>{filled ? w.text : ' '.repeat(Math.max(4, w.text.length))}</span>
        {g.after}
        {round.phase === 'correct' && <Stamp text="Yes!" className="stamp-corner" />}
      </p>
      {round.phase === 'wrong' && (
        <div className="row-center">
          <AudioButton chapter={chapter} item={{ text: g.sentence, clip: g.clip }} label="Listen to the sentence" />
        </div>
      )}
      <Options
        chapter={chapter}
        options={options}
        answerId={w.id}
        picked={picked}
        phase={round.phase}
        onPick={(o) => {
          setPicked(o.id);
          round.answer(o.id === w.id, <strong>{w.text}</strong>);
        }}
      />
      <Feedback state={round.feedback} />
      {round.phase === 'wrong' && <SeeInVideo chapter={chapter} clip={g.clip} />}
      <ActionBar>
        {round.phase === 'wrong' && (
          <button type="button" className="btn btn-primary btn-block" onClick={() => { setPicked(null); round.next(); }}>
            Next
          </button>
        )}
      </ActionBar>
    </div>
  );
}

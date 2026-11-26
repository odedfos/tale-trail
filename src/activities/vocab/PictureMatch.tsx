import { useMemo, useState } from 'react';
import type { ActivityBase } from '../../content/types';
import { ActionBar, Feedback, Photo, SeeInVideo, Stamp, Tape, WordImage } from '../../ui/common';
import type { ActivityProps } from '../types';
import { Options } from './Options';
import { activityWords, optionsFor, useWordRound } from './round';

/** See a picture, pick the matching word from 3–4 options. */
export function PictureMatch(props: ActivityProps<ActivityBase & { options?: number }>) {
  const { chapter, activity } = props;
  const words = useMemo(() => activityWords(chapter, activity).filter((w) => w.image), [chapter, activity]);
  const round = useWordRound(words, activity, props);
  const [picked, setPicked] = useState<string | null>(null);
  const w = round.current;
  const options = useMemo(
    () => (w ? optionsFor(w, chapter.words, Math.min(activity.options ?? 4, chapter.words.length)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w, round.turn],
  );
  if (!w) return null;
  return (
    <div className="game">
      <Photo className="prompt-photo" tilt={2}>
        <Tape color="sun" className="tape-corner" />
        <WordImage chapter={chapter} word={w} className="prompt-image" />
        {round.phase === 'correct' && <Stamp text="Great!" className="stamp-photo" />}
      </Photo>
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
      {round.phase === 'wrong' && <SeeInVideo chapter={chapter} clip={w.clip} />}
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

import { useMemo, useState } from 'react';
import type { ActivityBase } from '../../content/types';
import { ActionBar, AudioButton, Feedback, SeeInVideo } from '../../ui/common';
import type { ActivityProps } from '../types';
import { Options } from './Options';
import { activityWords, optionsFor, useWordRound } from './round';

/** Hear a word, pick the matching picture (or word when pictures are missing). */
export function ListenPick(props: ActivityProps<ActivityBase & { options?: number; show?: 'pictures' | 'words' }>) {
  const { chapter, activity } = props;
  const words = useMemo(() => activityWords(chapter, activity), [chapter, activity]);
  const round = useWordRound(words, activity, props);
  const [picked, setPicked] = useState<string | null>(null);
  const w = round.current;
  const options = useMemo(
    () => (w ? optionsFor(w, chapter.words, Math.min(activity.options ?? 4, chapter.words.length)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w, round.turn],
  );
  if (!w) return null;
  const pictures = activity.show !== 'words' && options.every((o) => o.image);
  return (
    <div className="game">
      <div className="prompt-audio">
        <AudioButton key={round.turn} chapter={chapter} item={w} big autoPlay label="Listen again" />
      </div>
      <Options
        chapter={chapter}
        options={options}
        answerId={w.id}
        picked={picked}
        phase={round.phase}
        pictures={pictures}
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

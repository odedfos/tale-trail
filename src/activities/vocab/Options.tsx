import type { LoadedChapter, Word } from '../../content/types';
import { WordImage } from '../../ui/common';
import type { Phase } from './round';
import { CrossOut, Highlight, Stamp } from '../../ui/common';

/** A grid of answer choices showing words or pictures, with correct/wrong marks. */
export function Options({
  chapter,
  options,
  answerId,
  picked,
  phase,
  pictures,
  onPick,
}: {
  chapter: LoadedChapter;
  options: Word[];
  answerId: string;
  picked: string | null;
  phase: Phase;
  pictures?: boolean;
  onPick: (w: Word) => void;
}) {
  return (
    <div className={`options ${pictures ? 'options-pictures' : ''}`} role="group" aria-label="Choices">
      {options.map((o) => {
        const isAnswer = o.id === answerId;
        const state = phase === 'question' ? '' : isAnswer ? 'is-correct' : picked === o.id ? 'is-wrong' : 'is-dim';
        return (
          <button
            key={o.id}
            type="button"
            className={`option ${state}`}
            disabled={phase !== 'question'}
            onClick={() => onPick(o)}
            aria-label={pictures ? `Picture: ${o.text}` : o.text}
          >
            {pictures ? <WordImage chapter={chapter} word={o} /> : <span className="option-text">{o.text}</span>}
            {state === 'is-correct' && !pictures && <Highlight />}
            {state === 'is-correct' && pictures && <Stamp text="Yes!" className="stamp-option" />}
            {state === 'is-wrong' && <CrossOut />}
          </button>
        );
      })}
    </div>
  );
}

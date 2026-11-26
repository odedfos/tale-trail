import { useMemo, useState } from 'react';
import type { ActivityBase, Word } from '../../content/types';
import { scrambled } from '../../lib/random';
import { sfx } from '../../lib/audio';
import { ActionBar, AudioButton, Feedback, Photo, SeeInVideo, Stamp, WordImage } from '../../ui/common';
import type { ActivityProps } from '../types';
import { activityWords, useWordRound } from './round';

interface Tile {
  id: number;
  ch: string;
}

function setup(word: Word) {
  const chars = [...word.text.toLowerCase()];
  const isLetter = (c: string) => /\p{L}/u.test(c);
  const tiles: Tile[] = chars.map((ch, id) => ({ id, ch })).filter((t) => isLetter(t.ch));
  return {
    chars,
    slots: chars.map((c, i) => (isLetter(c) ? i : -1)).filter((i) => i >= 0),
    tiles: scrambled(tiles, (a, b) => a.map((t) => t.ch).join('') === b.map((t) => t.ch).join('')),
  };
}

/** Arrange letter tiles to spell the word you hear. */
export function SpellIt(props: ActivityProps<ActivityBase & { showPicture?: boolean }>) {
  const { chapter, activity } = props;
  const words = useMemo(() => activityWords(chapter, activity), [chapter, activity]);
  const round = useWordRound(words, activity, props);
  const w = round.current;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const layout = useMemo(() => (w ? setup(w) : null), [w, round.turn]);
  const [filled, setFilled] = useState<(Tile | null)[]>([]);
  const [layoutFor, setLayoutFor] = useState<typeof layout>(null);
  if (layout !== layoutFor) {
    setLayoutFor(layout);
    setFilled(layout ? layout.slots.map(() => null) : []);
  }
  if (!w || !layout) return null;

  const used = new Set(filled.filter(Boolean).map((t) => t!.id));
  const full = filled.length > 0 && filled.every(Boolean);
  const locked = round.phase !== 'question';

  const place = (t: Tile) => {
    const i = filled.findIndex((f) => f === null);
    if (i < 0 || locked) return;
    sfx.tap();
    setFilled(filled.map((f, k) => (k === i ? t : f)));
  };
  const remove = (i: number) => {
    if (locked) return;
    setFilled(filled.map((f, k) => (k === i ? null : f)));
  };
  const check = () => {
    const attempt = layout.chars.slice();
    layout.slots.forEach((pos, k) => (attempt[pos] = filled[k]!.ch));
    round.answer(attempt.join('') === layout.chars.join(''), <strong>{w.text}</strong>);
  };

  let slotIdx = 0;
  return (
    <div className="game">
      <div className="prompt-row">
        {activity.showPicture !== false && w.image && (
          <Photo className="prompt-photo small" tilt={-3}>
            <WordImage chapter={chapter} word={w} className="prompt-image" />
            {round.phase === 'correct' && <Stamp text="Yes!" className="stamp-photo" />}
          </Photo>
        )}
        <AudioButton key={round.turn} chapter={chapter} item={w} big autoPlay label="Listen again" />
      </div>
      <div className={`spell-slots ${round.phase}`} aria-label="Your spelling">
        {layout.chars.map((c, pos) => {
          if (!layout.slots.includes(pos))
            return (
              <span key={pos} className="spell-fixed">
                {c === ' ' ? ' ' : c}
              </span>
            );
          const k = slotIdx++;
          const t = filled[k];
          return (
            <button
              key={pos}
              type="button"
              className={`spell-slot ${t ? 'has' : ''}`}
              onClick={() => remove(k)}
              disabled={!t || locked}
              aria-label={t ? `Letter ${t.ch}, tap to remove` : 'Empty'}
            >
              {round.phase === 'wrong' ? layout.chars[pos] : (t?.ch ?? '')}
            </button>
          );
        })}
      </div>
      <div className="tile-pool" role="group" aria-label="Letters">
        {layout.tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            className="tile"
            disabled={used.has(t.id) || locked}
            onClick={() => place(t)}
            aria-label={`Letter ${t.ch}`}
          >
            {used.has(t.id) ? '' : t.ch}
          </button>
        ))}
      </div>
      <Feedback state={round.feedback} />
      {round.phase === 'wrong' && <SeeInVideo chapter={chapter} clip={w.clip} />}
      <ActionBar>
        {round.phase === 'wrong' ? (
          <button type="button" className="btn btn-primary btn-block" onClick={round.next}>
            Next
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" disabled={!full || locked} onClick={check}>
            Check
          </button>
        )}
      </ActionBar>
    </div>
  );
}

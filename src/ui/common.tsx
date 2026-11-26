import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { mediaUrl } from '../content/loader';
import type { Clip, LoadedChapter, Word } from '../content/types';
import { playItem, stopAudio, type Playable } from '../lib/audio';
import { Icon } from './icons';

export function Stars({ count, max = 3, size = 'md' }: { count: number; max?: number; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`stars stars-${size}`} role="img" aria-label={`${count} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < count ? 'star on' : 'star'} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

const BOX_TILT = [-4, 3, -2, 4, -3, 2, -1, 3, -4, 2];

/**
 * Progress as a strip of pen-drawn boxes that get a stamped star (FR-AC-3).
 * Long rounds fall back to a filled paper bar.
 */
export function ProgressBar({ done, total }: { done: number; total: number }) {
  const label = `${done} of ${total} done`;
  if (total <= 10)
    return (
      <div className="progress paper-strip" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < done ? 'progress-box on' : 'progress-box'} style={{ transform: `rotate(${BOX_TILT[i % BOX_TILT.length]}deg)` }} aria-hidden="true">
            {i < done ? '★' : ''}
          </span>
        ))}
      </div>
    );
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="progress paper-strip" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={label}>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="progress-label">
        {done}/{total}
      </span>
    </div>
  );
}

/** A rubber-stamp mark that thumps down (the scrapbook's "right answer" moment). */
export function Stamp({ text = 'Great!', stars, className = '' }: { text?: string; stars?: number; className?: string }) {
  return (
    <span className={`stamp ${className}`} aria-hidden="true">
      <span className="stamp-ink" />
      <span className="stamp-face">
        <span className="stamp-text">{text}</span>
        {stars !== undefined && <span className="stamp-stars">{'★'.repeat(stars) || '·'}</span>}
      </span>
    </span>
  );
}

/** A strip of washi tape. */
export function Tape({ color = 'sun', className = '' }: { color?: 'sun' | 'teal' | 'tomato' | 'sky'; className?: string }) {
  return <span className={`tape tape-${color} ${className}`} aria-hidden="true" />;
}

/** A polaroid-style photo frame with optional tape and stamp. */
export function Photo({ children, caption, tilt = 0, className = '' }: { children: ReactNode; caption?: ReactNode; tilt?: number; className?: string }) {
  return (
    <div className={`photo ${className}`} style={{ '--tilt': `${tilt}deg` } as CSSProperties}>
      {children}
      {caption && <div className="photo-caption">{caption}</div>}
    </div>
  );
}

/** A speaker button that plays a word or sentence (FR-AC-7). */
export function AudioButton({
  chapter,
  item,
  label,
  big,
  autoPlay,
  className = '',
}: {
  chapter: LoadedChapter;
  item: Playable;
  label?: string;
  big?: boolean;
  autoPlay?: boolean;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  const play = () => {
    setPlaying(true);
    void playItem(chapter, item).finally(() => alive.current && setPlaying(false));
  };
  useEffect(() => {
    alive.current = true;
    if (autoPlay) {
      const t = setTimeout(play, 250);
      return () => {
        clearTimeout(t);
        alive.current = false;
      };
    }
    return () => {
      alive.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.text, autoPlay]);
  useEffect(() => () => stopAudio(), []);
  return (
    <button
      type="button"
      className={`btn-audio ${big ? 'big' : ''} ${playing ? 'playing' : ''} ${className}`}
      onClick={play}
      aria-label={label ?? `Listen: ${item.text}`}
    >
      <Icon name="speaker" size={big ? 30 : 20} />
      {label && big ? <span className="btn-audio-label">{label}</span> : null}
    </button>
  );
}

export function WordImage({ chapter, word, className = '' }: { chapter: LoadedChapter; word: Word; className?: string }) {
  if (!word.image) return <div className={`word-image placeholder ${className}`}>{word.text}</div>;
  return <img className={`word-image ${className}`} src={mediaUrl(chapter, word.image)} alt={word.text} draggable={false} />;
}

export type FeedbackState = { kind: 'correct'; text?: string } | { kind: 'wrong'; answer: ReactNode } | null;

const PRAISE = ['Great!', 'Well done!', 'Super!', 'Yes!', 'Nice!'];

/** Instant feedback line (FR-AC-2). Uses an icon as well as colour (A11Y-1). */
export function Feedback({ state }: { state: FeedbackState }) {
  if (!state) return <div className="feedback" aria-live="polite" />;
  if (state.kind === 'correct')
    return (
      <div className="feedback correct" aria-live="polite">
        <Icon name="check" size={20} /> {state.text ?? PRAISE[Math.floor(Math.random() * PRAISE.length)]}
      </div>
    );
  return (
    <div className="feedback wrong" aria-live="polite">
      <Icon name="cross" size={20} /> <span>Not quite. The answer is: {state.answer}</span>
    </div>
  );
}

/** Bottom action area within thumb reach (UX-2). */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="action-bar">{children}</div>;
}

/** "See it in the video" (FR-VO-4): plays the clip where a word or sentence appears. */
export function SeeInVideo({ chapter, clip }: { chapter: LoadedChapter; clip?: Clip }) {
  const [open, setOpen] = useState(false);
  if (!clip) return null;
  return (
    <>
      <button type="button" className="btn-link" onClick={() => setOpen(true)}>
        <Icon name="film" size={20} /> See it in the video
      </button>
      {open && <ClipModal chapter={chapter} clip={clip} onClose={() => setOpen(false)} />}
    </>
  );
}

function ClipModal({ chapter, clip, onClose }: { chapter: LoadedChapter; clip: Clip; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Pad a little so the word is not cut off.
  const start = Math.max(0, clip[0] - 0.4);
  const end = clip[1] + 0.4;
  useEffect(() => {
    stopAudio();
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const onTime = () => {
      if (v.currentTime >= end) v.pause();
    };
    const begin = () => {
      v.currentTime = start;
      void v.play().catch(() => undefined);
    };
    v.addEventListener('timeupdate', onTime);
    if (v.readyState >= 1) begin();
    else v.addEventListener('loadedmetadata', begin, { once: true });
    return () => v.removeEventListener('timeupdate', onTime);
  }, [start, end]);
  const yt = chapter.video.youtube;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-video" role="dialog" aria-modal="true" aria-label="Video clip" onClick={(e) => e.stopPropagation()}>
        {chapter.video.src ? (
          <video ref={ref} src={mediaUrl(chapter, chapter.video.src)} playsInline controls={false} className="clip-video" />
        ) : yt ? (
          <iframe
            className="clip-video"
            title="Video clip"
            allow="autoplay; encrypted-media"
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt.id)}?start=${Math.floor(start)}&end=${Math.ceil(end)}&autoplay=1&controls=0&rel=0&playsinline=1`}
          />
        ) : null}
        <div className="modal-actions">
          {chapter.video.src && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                const v = ref.current;
                if (v) {
                  v.currentTime = start;
                  void v.play();
                }
              }}
            >
              <Icon name="retry" size={20} /> Again
            </button>
          )}
          <button ref={closeRef} type="button" className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/** A marker highlighter swipe behind a right answer. */
export function Highlight() {
  return (
    <svg className="mark-highlight" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true">
      <path className="mark-draw" pathLength={1} d="M6 26 C 30 14, 60 30, 114 16" />
    </svg>
  );
}

/** A pen line through a wrong answer. */
export function CrossOut() {
  return (
    <svg className="mark-cross" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <path className="mark-draw" pathLength={1} d="M4 20 C 30 8, 60 22, 96 8" />
    </svg>
  );
}

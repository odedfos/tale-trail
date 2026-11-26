import { useEffect, useRef, type CSSProperties } from 'react';
import { playableActivities } from '../activities/registry';
import { coverUrl } from '../content/loader';
import { navigate, paths } from '../router';
import { chapterStatus, localDate, totalStars, visibleStreak, type ChapterStatus } from '../state/progress';
import { useGameState } from '../state/store';
import { Stamp, Tape } from '../ui/common';
import { useChapter, useCourse } from '../ui/content';

const TILTS = [-4, 3, -3, 4, -2, 3];
const ROW = 230; // px per chapter on the trail

/** The dashed marker trail behind the chapters; it draws itself once on load. */
function Trail({ count }: { count: number }) {
  if (count < 2) return null;
  const h = count * ROW;
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = i % 2 ? 70 : 30;
    const y = i * ROW + ROW / 2;
    if (i === 0) d = `M${x} ${y}`;
    else {
      const px = (i - 1) % 2 ? 70 : 30;
      const py = (i - 1) * ROW + ROW / 2;
      d += ` C${px} ${py + ROW * 0.55}, ${x} ${y - ROW * 0.55}, ${x} ${y}`;
    }
  }
  return (
    <svg className="trail-line" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" style={{ height: h }} aria-hidden="true">
      <defs>
        <mask id="trail-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height={h}>
          <path className="trail-draw" d={d} pathLength={1} fill="none" stroke="#fff" strokeWidth="16" vectorEffect="non-scaling-stroke" />
        </mask>
      </defs>
      <path d={d} mask="url(#trail-reveal)" fill="none" className="trail-dash" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function CurrentProgress({ chapterId }: { chapterId: string }) {
  const { chapter } = useChapter(chapterId);
  const state = useGameState();
  if (!chapter) return null;
  const acts = playableActivities(chapter);
  const done = acts.filter((a) => state.chapters[chapterId]?.activities[a.id]?.passed).length;
  return <span className="photo-sub">{done === 0 ? 'Start here' : `${done} of ${acts.length} pages done`}</span>;
}

export function Home() {
  const course = useCourse();
  const state = useGameState();
  const statuses: ChapterStatus[] = course.chapters.map((c) => chapterStatus(course, state, c.id));
  const currentIdx = statuses.findIndex((s) => s === 'available' || s === 'in_progress');
  const current = currentIdx >= 0 ? course.chapters[currentIdx] : undefined;
  const showStreak = course.features?.streak !== false;
  const streak = visibleStreak(state.streak, localDate());
  const stars = totalStars(state);
  const currentRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
  }, []);

  return (
    <div className="screen home">
      <header className="home-header">
        <div className="torn-paper home-title">
          <h1>{course.title}</h1>
        </div>
        <a className="sticker-btn" href={paths.settings()} aria-label="Settings">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
          </svg>
        </a>
      </header>
      <div className="stats">
        <span className="sticker sticker-sun" style={{ transform: 'rotate(-5deg)' }}>
          <span aria-hidden="true">★</span> {stars} {stars === 1 ? 'star' : 'stars'}
        </span>
        {showStreak && (
          <span className="sticker sticker-teal" style={{ transform: 'rotate(4deg)' }}>
            {streak} {streak === 1 ? 'day' : 'days'} in a row
          </span>
        )}
      </div>

      <div className="trail-wrap">
        <Trail count={course.chapters.length} />
        <ol className="trail" aria-label="Chapters">
          {course.chapters.map((c, i) => {
            const st = statuses[i];
            const side = i % 2 ? 'right' : 'left';
            const tilt = TILTS[i % TILTS.length];
            const chStars = state.chapters[c.id]?.stars ?? 0;
            const cover = coverUrl(course, c.id);
            if (st === 'locked') {
              const prev = course.chapters[i - 1];
              return (
                <li key={c.id} className={`trail-item ${side}`} style={{ height: ROW }}>
                  <div className="envelope" style={{ transform: `rotate(${tilt}deg)` }} role="img" aria-label={`Chapter ${i + 1}: ${c.title}. Locked.`}>
                    <svg viewBox="0 0 168 112" aria-hidden="true">
                      <rect x="2" y="2" width="164" height="108" rx="4" fill="#F3E7CF" />
                      <path d="M2 4 L84 64 L166 4" fill="#E9D9B8" stroke="#D2BE97" strokeWidth="2" />
                      <path d="M2 110 L66 52 M166 110 L102 52" stroke="#D2BE97" strokeWidth="2" />
                      <circle cx="84" cy="62" r="17" fill="#B5352B" />
                      <circle cx="84" cy="62" r="12" fill="none" stroke="#8E2820" strokeWidth="2" />
                      <rect x="77" y="60" width="14" height="10" rx="2" fill="#F3E7CF" />
                      <path d="M80 60 v-3 a4 4 0 0 1 8 0 v3" stroke="#F3E7CF" strokeWidth="2" fill="none" />
                    </svg>
                    <p className="envelope-label">
                      {c.title}
                      <span>Opens after {prev?.title ?? 'the last chapter'}</span>
                    </p>
                  </div>
                </li>
              );
            }
            const isCurrent = i === currentIdx;
            return (
              <li key={c.id} ref={isCurrent ? currentRef : undefined} className={`trail-item ${side} ${st}`} style={{ height: ROW }}>
                <button
                  type="button"
                  className={`photo photo-btn ${isCurrent ? 'wiggle' : ''}`}
                  style={{ '--tilt': `${tilt}deg` } as CSSProperties}
                  onClick={() => navigate(paths.chapter(c.id))}
                  aria-label={`Chapter ${i + 1}: ${c.title}. ${st === 'complete' ? `Done, ${chStars} stars` : st === 'in_progress' ? 'In progress' : 'Ready to start'}`}
                >
                  <Tape color={isCurrent ? 'teal' : i % 2 ? 'tomato' : 'sun'} className={isCurrent ? 'tape-top' : 'tape-corner'} />
                  {cover ? (
                    <img className="photo-img" src={cover} alt="" draggable={false} />
                  ) : (
                    <span className="photo-img photo-blank" aria-hidden="true">
                      {i + 1}
                    </span>
                  )}
                  <span className="photo-caption">
                    {c.title}
                    {isCurrent && <CurrentProgress chapterId={c.id} />}
                  </span>
                  {st === 'complete' && <Stamp text="done!" stars={chStars} className="stamp-corner" />}
                </button>
                {isCurrent && (
                  <span className={`here-note ${side}`} aria-hidden="true">
                    you are here!
                    <svg width="46" height="26" viewBox="0 0 46 26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                      <path d="M2 18 C 14 6, 28 4, 42 10" />
                      <path d="M34 3 L42 10 L33 15" />
                    </svg>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="action-bar">
        <div className="notebook next-card">
          {current ? (
            <>
              <div className="next-text">
                <span className="next-kicker">{statuses[currentIdx] === 'in_progress' ? 'Next page' : 'New chapter'}</span>
                <span className="next-title">{current.title}</span>
              </div>
              <button type="button" className="btn-sticker" onClick={() => navigate(paths.continue(current.id))}>
                {statuses[currentIdx] === 'in_progress' ? 'Keep going' : "Let's go"}
              </button>
            </>
          ) : (
            <p className="next-text">You finished every chapter! Open any photo to earn more stars.</p>
          )}
        </div>
      </div>
    </div>
  );
}

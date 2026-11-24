import { navigate, paths } from '../router';
import { chapterStatus, localDate, totalStars, visibleStreak, type ChapterStatus } from '../state/progress';
import { useGameState } from '../state/store';
import { Stars } from '../ui/common';
import { useCourse } from '../ui/content';

const STATUS_LABEL: Record<ChapterStatus, string> = {
  locked: 'Locked',
  available: 'Start',
  in_progress: 'In progress',
  complete: 'Complete',
};

export function Home() {
  const course = useCourse();
  const state = useGameState();
  const statuses = course.chapters.map((c) => chapterStatus(course, state, c.id));
  const currentIdx = statuses.findIndex((s) => s === 'available' || s === 'in_progress');
  const current = currentIdx >= 0 ? course.chapters[currentIdx] : undefined;
  const showStreak = course.features?.streak !== false;

  return (
    <div className="screen home">
      <header className="home-header">
        <div>
          <h1 className="brand">{course.title}</h1>
          <div className="stats">
            <span className="stat" aria-label={`${totalStars(state)} stars`}>
              <span aria-hidden="true">⭐</span> {totalStars(state)}
            </span>
            {showStreak && (
              <span className="stat" aria-label={`${visibleStreak(state.streak, localDate())} day streak`}>
                <span aria-hidden="true">🔥</span> {visibleStreak(state.streak, localDate())}
              </span>
            )}
          </div>
        </div>
        <a className="icon-btn" href={paths.settings()} aria-label="Settings">
          <span aria-hidden="true">⚙️</span>
        </a>
      </header>

      <ol className="trail" aria-label="Chapters">
        {course.chapters.map((c, i) => {
          const st = statuses[i];
          const stars = state.chapters[c.id]?.stars ?? 0;
          return (
            <li key={c.id} className={`trail-item ${st} ${i % 2 ? 'right' : 'left'}`}>
              <button
                type="button"
                className="chapter-card"
                disabled={st === 'locked'}
                onClick={() => navigate(paths.chapter(c.id))}
                aria-label={`Chapter ${i + 1}: ${c.title}. ${STATUS_LABEL[st]}${st === 'complete' ? `, ${stars} stars` : ''}`}
              >
                <span className="chapter-num" aria-hidden="true">
                  {st === 'locked' ? '🔒' : st === 'complete' ? '✔' : i + 1}
                </span>
                <span className="chapter-info">
                  <span className="chapter-title">{c.title}</span>
                  <span className="chapter-status">{STATUS_LABEL[st]}</span>
                  {st === 'complete' && <Stars count={stars} size="sm" />}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="action-bar">
        {current ? (
          <button type="button" className="btn btn-primary btn-block btn-big" onClick={() => navigate(paths.continue(current.id))}>
            {statuses[currentIdx] === 'in_progress' ? 'Continue' : 'Start'}: {current.title}
          </button>
        ) : (
          <p className="center">You finished every chapter! 🏆 Replay any chapter to get more stars.</p>
        )}
      </div>
    </div>
  );
}

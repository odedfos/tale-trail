import { useEffect } from 'react';
import { getActivityType, playableActivities, titleFor } from '../activities/registry';
import { mediaUrl } from '../content/loader';
import { navigate, paths } from '../router';
import { activityStatuses, chapterStatus, isRequired, nextActivity } from '../state/progress';
import { useGameState } from '../state/store';
import { Stars } from '../ui/common';
import { Loading, useChapter, useCourse } from '../ui/content';

export function ChapterOverview({ chapterId }: { chapterId: string }) {
  const course = useCourse();
  const state = useGameState();
  const { chapter, error } = useChapter(chapterId);
  const status = chapterStatus(course, state, chapterId);

  useEffect(() => {
    if (status === 'locked') navigate(paths.home(), { replace: true });
  }, [status]);

  if (!chapter || status === 'locked') return <Loading error={error} />;
  const activities = playableActivities(chapter);
  const progress = state.chapters[chapterId];
  const statuses = activityStatuses(activities, progress);
  const next = nextActivity(activities, progress);
  const num = course.chapters.findIndex((c) => c.id === chapterId) + 1;

  return (
    <div className="screen chapter-overview">
      <header className="top-bar">
        <a className="icon-btn" href={paths.home()} aria-label="Back to chapters">
          <span aria-hidden="true">←</span>
        </a>
        <div className="top-bar-mid">
          <span className="top-title">Chapter {num}</span>
        </div>
        <span className="icon-btn-spacer" />
      </header>
      <main>
        <div className="chapter-hero">
          {chapter.video.poster ? (
            <img src={mediaUrl(chapter, chapter.video.poster)} alt="" className="chapter-thumb" />
          ) : (
            <div className="chapter-thumb placeholder" aria-hidden="true">
              🎬
            </div>
          )}
          <h1>{chapter.title}</h1>
          <p className="muted">
            {chapter.level && <span className="badge">{chapter.level}</span>} {chapter.words.length} words · {chapter.sentences.length} sentences
          </p>
          {status === 'complete' && <Stars count={progress?.stars ?? 0} size="md" />}
        </div>
        <ol className="activity-list">
          {activities.map((a, i) => {
            const st = statuses[i];
            const p = progress?.activities[a.id];
            const def = getActivityType(a.type)!;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  className={`activity-row ${st}`}
                  disabled={st === 'locked'}
                  onClick={() => navigate(paths.activity(chapterId, a.id))}
                  aria-label={`${titleFor(a)}${isRequired(a) ? '' : ' (extra)'}: ${st === 'passed' ? `done, ${p?.stars ?? 0} stars` : st}`}
                >
                  <span className="activity-icon" aria-hidden="true">
                    {st === 'locked' ? '🔒' : def.icon}
                  </span>
                  <span className="activity-name">
                    {titleFor(a)}
                    {!isRequired(a) && <span className="badge extra">Extra</span>}
                  </span>
                  {st === 'passed' ? <Stars count={p?.stars ?? 0} size="sm" /> : <span className="activity-state">{st === 'locked' ? '' : 'Play'}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </main>
      <div className="action-bar">
        {next ? (
          <button type="button" className="btn btn-primary btn-block btn-big" onClick={() => navigate(paths.activity(chapterId, next.id))}>
            {progress && Object.keys(progress.activities).length > 0 ? 'Continue' : 'Start'}: {titleFor(next)}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block btn-big" onClick={() => navigate(paths.home())}>
            Back to chapters
          </button>
        )}
      </div>
    </div>
  );
}

/** Opens the next unfinished activity of a chapter (Continue on the home screen). */
export function ContinueChapter({ chapterId }: { chapterId: string }) {
  const { chapter, error } = useChapter(chapterId);
  const state = useGameState();
  useEffect(() => {
    if (!chapter) return;
    const next = nextActivity(playableActivities(chapter), state.chapters[chapterId]);
    navigate(next ? paths.activity(chapterId, next.id) : paths.chapter(chapterId), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, chapterId]);
  return <Loading error={error} />;
}

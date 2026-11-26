import { useEffect } from 'react';
import { getActivityType, playableActivities, titleFor } from '../activities/registry';
import { coverUrl, mediaUrl } from '../content/loader';
import { navigate, paths } from '../router';
import { activityStatuses, chapterStatus, isRequired, nextActivity } from '../state/progress';
import { useGameState } from '../state/store';
import { Photo, Stamp, Stars, Tape } from '../ui/common';
import { Icon } from '../ui/icons';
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
  const cover = coverUrl(course, chapterId);

  return (
    <div className="screen chapter-overview">
      <header className="top-bar">
        <a className="sticker-btn" href={paths.home()} aria-label="Back to chapters">
          <Icon name="back" />
        </a>
        <div className="top-bar-mid">
          <span className="top-title">Chapter {num}</span>
        </div>
        <span className="icon-btn-spacer" />
      </header>
      <main>
        <div className="chapter-hero">
          <Photo className="hero-photo" tilt={-2} caption={<h1 className="hero-title">{chapter.title}</h1>}>
            <Tape color="teal" className="tape-top" />
            {cover ? (
              <img src={cover} alt="" className="photo-img" />
            ) : chapter.video.poster ? (
              <img src={mediaUrl(chapter, chapter.video.poster)} alt="" className="photo-img wide" />
            ) : (
              <span className="photo-img wide photo-blank" aria-hidden="true">
                <Icon name="film" size={48} />
              </span>
            )}
            {status === 'complete' && <Stamp text="done!" stars={progress?.stars ?? 0} className="stamp-corner" />}
          </Photo>
          <p className="chapter-meta">
            {chapter.level && <span className="sticker sticker-sun small">{chapter.level}</span>} {chapter.words.length} words, {chapter.sentences.length} sentences
          </p>
        </div>
        <ol className="activity-list notebook">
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
                  <span className={`check-box ${st}`} aria-hidden="true">
                    {st === 'passed' ? '★' : st === 'locked' ? <Icon name="lock" size={16} /> : ''}
                  </span>
                  <span className="activity-icon">
                    <Icon name={def.icon} size={24} />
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
            {progress && Object.keys(progress.activities).length > 0 ? 'Keep going' : 'Start'}: {titleFor(next)}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block btn-big" onClick={() => navigate(paths.home())}>
            Back to the trail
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

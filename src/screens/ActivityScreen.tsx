import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getActivityType, instructionFor, playableActivities, titleFor } from '../activities/registry';
import { mediaUrl } from '../content/loader';
import { playFile, sfx, speak, stopAudio } from '../lib/audio';
import { navigate, paths, setLeaveGuard } from '../router';
import { activityStatuses, chapterStatus, nextActivity, passPct, recordResult, starsFor, thresholds } from '../state/progress';
import { store, useGameState } from '../state/store';
import { ActionBar, ProgressBar, Stars } from '../ui/common';
import { Loading, useChapter, useCourse } from '../ui/content';

interface Result {
  score: number;
  stars: number;
  passed: boolean;
  best: number;
  chapterJustCompleted: boolean;
}

export function ActivityScreen({ chapterId, activityId }: { chapterId: string; activityId: string }) {
  const course = useCourse();
  const { chapter, error } = useChapter(chapterId);
  const state = useGameState();
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgressState] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<Result | null>(null);
  const finished = useRef(false);

  const activities = useMemo(() => (chapter ? playableActivities(chapter) : []), [chapter]);
  const index = activities.findIndex((a) => a.id === activityId);
  const activity = activities[index];
  const def = activity ? getActivityType(activity.type) : undefined;

  const locked =
    chapter &&
    (chapterStatus(course, state, chapterId) === 'locked' || !activity || activityStatuses(activities, state.chapters[chapterId])[index] === 'locked');

  useEffect(() => {
    if (locked) navigate(chapterStatus(course, state, chapterId) === 'locked' ? paths.home() : paths.chapter(chapterId), { replace: true, force: true });
  }, [locked, course, state, chapterId]);

  // UX-6: confirm before leaving mid-activity. FR-ST-7: nothing mid-activity is saved.
  useEffect(() => {
    setLeaveGuard(result || !activity ? null : 'You will start this activity again next time.');
    return () => setLeaveGuard(null);
  }, [result, activity, attempt]);

  useEffect(() => () => stopAudio(), []);

  const setProgress = useCallback((done: number, total: number) => setProgressState({ done, total }), []);

  const finish = useCallback(
    (score: number) => {
      if (finished.current || !chapter || !activity) return;
      finished.current = true;
      stopAudio();
      setLeaveGuard(null);
      const before = store.get().chapters[chapterId]?.activities[activity.id];
      const r = recordResult(store.get(), { chapterId, activities, activityId: activity.id, score, thresholds: thresholds(course) });
      store.commit(r.state);
      const pass = score >= passPct(activity);
      if (pass) sfx.complete();
      else sfx.wrong();
      setResult({
        score: Math.round(score),
        stars: starsFor(score, passPct(activity), thresholds(course)),
        passed: pass || before?.passed === true,
        best: r.state.chapters[chapterId].activities[activity.id].bestScore,
        chapterJustCompleted: r.chapterJustCompleted,
      });
    },
    [chapter, activity, activities, chapterId, course],
  );

  if (!chapter || locked) return <Loading error={error} />;
  if (!activity || !def) return <Loading error="This activity is not available." />;

  const retry = () => {
    finished.current = false;
    setResult(null);
    setProgressState({ done: 0, total: 0 });
    setAttempt((a) => a + 1);
  };

  const cont = () => {
    if (result?.chapterJustCompleted) return navigate(paths.complete(chapterId), { force: true });
    // The next open, unfinished activity along the path (extras included),
    // else the first unfinished required one anywhere in the chapter.
    const progressNow = store.get().chapters[chapterId];
    const st = activityStatuses(activities, progressNow);
    const after = activities.find((_, i) => i > index && st[i] === 'available');
    const next = after ?? nextActivity(activities, progressNow);
    if (next && next.id !== activity.id) navigate(paths.activity(chapterId, next.id), { force: true });
    else navigate(paths.chapter(chapterId), { force: true });
  };

  const instruction = instructionFor(activity);
  const playInstruction = () => {
    if (activity.instructionAudio) void playFile(mediaUrl(chapter, activity.instructionAudio)).catch(() => speak(instruction));
    else void speak(instruction);
  };

  const Component = def.component;

  return (
    <div className="screen activity-screen">
      <header className="top-bar">
        <button type="button" className="icon-btn" onClick={() => navigate(paths.chapter(chapterId))} aria-label="Back to chapter">
          <span aria-hidden="true">←</span>
        </button>
        <div className="top-bar-mid">
          {!result && !def.hideProgress && progress.total > 0 ? (
            <ProgressBar done={progress.done} total={progress.total} />
          ) : (
            <span className="top-title">{titleFor(activity)}</span>
          )}
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => store.updateSettings({ sound: !state.settings.sound })}
          aria-label={state.settings.sound ? 'Mute sound effects' : 'Turn on sound effects'}
          aria-pressed={!state.settings.sound}
        >
          <span aria-hidden="true">{state.settings.sound ? '🔔' : '🔕'}</span>
        </button>
      </header>

      {result ? (
        <div className="result" role="status">
          <div className="result-icon" aria-hidden="true">
            {result.score >= passPct(activity) ? '🎉' : '💪'}
          </div>
          <h1>{result.score >= passPct(activity) ? 'Well done!' : 'Almost there!'}</h1>
          <Stars count={result.stars} size="lg" />
          <p className="result-score">{result.score}%</p>
          {result.best > result.score && <p className="muted">Your best: {result.best}%</p>}
          {result.score < passPct(activity) && (
            <p>
              You need {passPct(activity)}% to pass.{result.passed ? ' You passed this before, so you can go on.' : ' Try again!'}
            </p>
          )}
          <ActionBar>
            <button type="button" className="btn btn-secondary" onClick={retry}>
              <span aria-hidden="true">↺</span> Retry
            </button>
            <button type="button" className="btn btn-primary btn-grow" onClick={cont} disabled={!result.passed}>
              Continue
            </button>
          </ActionBar>
        </div>
      ) : (
        <main className="activity-body" key={attempt}>
          <div className="instruction">
            <span className="instruction-icon" aria-hidden="true">
              {def.icon}
            </span>
            <p>{instruction}</p>
            <button type="button" className="icon-btn small" onClick={playInstruction} aria-label="Read the instruction aloud">
              <span aria-hidden="true">🔈</span>
            </button>
          </div>
          <Component chapter={chapter} activity={activity} setProgress={setProgress} finish={finish} />
        </main>
      )}
    </div>
  );
}

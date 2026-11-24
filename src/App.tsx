import { useEffect, useState, useSyncExternalStore } from 'react';
import { devIssues, loadCourse, onDevIssues } from './content/loader';
import type { Course } from './content/types';
import { navigate, paths, useRoute } from './router';
import { ActivityScreen } from './screens/ActivityScreen';
import { ChapterComplete } from './screens/ChapterComplete';
import { ChapterOverview, ContinueChapter } from './screens/ChapterOverview';
import { Home } from './screens/Home';
import { Intro } from './screens/Intro';
import { Settings } from './screens/Settings';
import { store, useGameState } from './state/store';
import { CourseContext, Loading } from './ui/content';
import { DialogHost } from './ui/dialog';

function Notices() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  const msgs: string[] = [];
  if (!store.persistent) msgs.push('Progress will not be saved in this browser (for example in private browsing).');
  if (store.recoveredFrom) msgs.push('Your saved progress could not be read, so the game started fresh. A backup copy was kept.');
  if (msgs.length === 0) return null;
  return (
    <div className="banner" role="status">
      {msgs.map((m) => (
        <p key={m}>{m}</p>
      ))}
      <button type="button" className="btn-link" onClick={() => setDismissed(true)}>
        OK
      </button>
    </div>
  );
}

/** FR-CM-4: content problems found in development. */
function DevIssues() {
  const count = useSyncExternalStore(onDevIssues, () => devIssues.length);
  const [open, setOpen] = useState(false);
  if (!import.meta.env.DEV || count === 0) return null;
  return (
    <div className="dev-issues">
      <button type="button" onClick={() => setOpen(!open)}>
        ⚠ {count} content {count === 1 ? 'issue' : 'issues'}
      </button>
      {open && (
        <ul>
          {devIssues.map((i, k) => (
            <li key={k} className={i.level}>
              <strong>{i.where}</strong>: {i.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Screens() {
  const route = useRoute();
  const state = useGameState();
  const firstLaunch = !state.introSeen && route.name === 'home';
  useEffect(() => {
    if (firstLaunch) navigate(paths.intro(), { replace: true });
  }, [firstLaunch]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [JSON.stringify(route)]); // eslint-disable-line react-hooks/exhaustive-deps

  switch (route.name) {
    case 'intro':
      return <Intro />;
    case 'settings':
      return <Settings />;
    case 'chapter':
      return <ChapterOverview key={route.chapterId} chapterId={route.chapterId} />;
    case 'continue':
      return <ContinueChapter chapterId={route.chapterId} />;
    case 'activity':
      return <ActivityScreen key={`${route.chapterId}/${route.activityId}`} chapterId={route.chapterId} activityId={route.activityId} />;
    case 'complete':
      return <ChapterComplete chapterId={route.chapterId} />;
    default:
      return firstLaunch ? <Loading /> : <Home />;
  }
}

export function App() {
  const [course, setCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadCourse().then(setCourse, (e: Error) => setError(e.message));
  }, []);
  if (!course) return <Loading error={error && 'The game could not load. Check your connection and refresh the page.'} />;
  return (
    <CourseContext.Provider value={course}>
      <div className="app">
        <Notices />
        <Screens />
        <DialogHost />
        <DevIssues />
      </div>
    </CourseContext.Provider>
  );
}

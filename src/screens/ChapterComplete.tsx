import { navigate, paths } from '../router';
import { chapterStatus } from '../state/progress';
import { useGameState } from '../state/store';
import { AudioButton, Stars, WordImage } from '../ui/common';
import { Loading, useChapter, useCourse } from '../ui/content';

export function ChapterComplete({ chapterId }: { chapterId: string }) {
  const course = useCourse();
  const state = useGameState();
  const { chapter, error } = useChapter(chapterId);
  if (!chapter) return <Loading error={error} />;
  const idx = course.chapters.findIndex((c) => c.id === chapterId);
  const next = course.chapters[idx + 1];
  const nextOpen = next && chapterStatus(course, state, next.id) !== 'locked';
  const stars = state.chapters[chapterId]?.stars ?? 0;

  return (
    <div className="screen chapter-complete">
      <main className="center">
        <div className="celebrate" aria-hidden="true">
          🏆
        </div>
        <h1>Chapter complete!</h1>
        <p className="muted">{chapter.title}</p>
        <Stars count={stars} size="lg" />
        <h2>Words you learned</h2>
        <ul className="learned">
          {chapter.words.map((w) => (
            <li key={w.id}>
              <WordImage chapter={chapter} word={w} />
              <span>{w.text}</span>
              <AudioButton chapter={chapter} item={w} />
            </li>
          ))}
        </ul>
      </main>
      <div className="action-bar">
        <button type="button" className="btn btn-secondary" onClick={() => navigate(paths.home())}>
          Home
        </button>
        {nextOpen && (
          <button type="button" className="btn btn-primary btn-grow" onClick={() => navigate(paths.chapter(next.id))}>
            Next chapter
          </button>
        )}
      </div>
    </div>
  );
}

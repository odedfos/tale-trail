import { navigate, paths } from '../router';
import { chapterStatus } from '../state/progress';
import { useGameState } from '../state/store';
import { AudioButton, Stamp, Stars, Tape, WordImage } from '../ui/common';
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
        <div className="complete-head notebook">
          <Tape color="sun" className="tape-top" />
          <h1>Chapter complete!</h1>
          <p className="muted">{chapter.title}</p>
          <Stars count={stars} size="lg" />
          <Stamp text="done!" stars={stars} className="stamp-corner stamp-big" />
        </div>
        <h2 className="hand-heading">Words for your word book</h2>
        <ul className="learned">
          {chapter.words.map((w, i) => (
            <li key={w.id} className="sticker-card" style={{ transform: `rotate(${[-3, 2, -1, 3, -2, 1][i % 6]}deg)` }}>
              <WordImage chapter={chapter} word={w} />
              <span>{w.text}</span>
              <AudioButton chapter={chapter} item={w} />
            </li>
          ))}
        </ul>
      </main>
      <div className="action-bar">
        <button type="button" className="btn btn-secondary" onClick={() => navigate(paths.home())}>
          Trail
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

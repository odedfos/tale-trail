import { createContext, useContext, useEffect, useState } from 'react';
import { loadChapter } from '../content/loader';
import type { Course, LoadedChapter } from '../content/types';

export const CourseContext = createContext<Course | null>(null);

export function useCourse(): Course {
  const c = useContext(CourseContext);
  if (!c) throw new Error('useCourse outside CourseContext');
  return c;
}

export function useChapter(chapterId: string): { chapter: LoadedChapter | null; error: string | null } {
  const course = useCourse();
  const [state, setState] = useState<{ id: string; chapter: LoadedChapter | null; error: string | null }>({ id: '', chapter: null, error: null });
  useEffect(() => {
    let live = true;
    if (!course.chapters.some((c) => c.id === chapterId)) {
      setState({ id: chapterId, chapter: null, error: 'This chapter does not exist.' });
      return;
    }
    loadChapter(course, chapterId).then(
      (chapter) => live && setState({ id: chapterId, chapter, error: null }),
      (e: Error) => live && setState({ id: chapterId, chapter: null, error: e.message }),
    );
    return () => {
      live = false;
    };
  }, [course, chapterId]);
  return state.id === chapterId ? state : { chapter: null, error: null };
}

export function Loading({ error }: { error?: string | null }) {
  if (error)
    return (
      <div className="screen center-screen">
        <p className="notice" role="alert">
          {error}
        </p>
        <a className="btn btn-primary" href="#/">
          Home
        </a>
      </div>
    );
  return (
    <div className="screen center-screen" aria-busy="true">
      <div className="spinner" aria-label="Loading" />
    </div>
  );
}

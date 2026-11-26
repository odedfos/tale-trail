// Loads course.json up front and each chapter on demand (NF-6: chapter media
// loads per chapter, not all at once).

import type { Chapter, Course, LoadedChapter } from './types';
import { validateChapter, validateCourse, type Issue } from './validate';

const CONTENT_BASE = 'content/';

const chapterCache = new Map<string, Promise<LoadedChapter>>();

/** Issues found in development, shown in a banner by the app. */
export const devIssues: Issue[] = [];
const devListeners = new Set<() => void>();
export function onDevIssues(fn: () => void) {
  devListeners.add(fn);
  return () => devListeners.delete(fn);
}
function reportDev(issues: Issue[]) {
  if (!import.meta.env.DEV || issues.length === 0) return;
  for (const i of issues) (i.level === 'error' ? console.error : console.warn)(`[content] ${i.where}: ${i.message}`);
  devIssues.push(...issues);
  devListeners.forEach((fn) => fn());
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  return res.json();
}

export async function loadCourse(): Promise<Course> {
  const course = await fetchJson(`${CONTENT_BASE}course.json`);
  const issues = validateCourse(course);
  reportDev(issues);
  if (issues.some((i) => i.level === 'error')) throw new Error('course.json is invalid');
  return course as Course;
}

export function chapterBase(course: Course, chapterId: string): string {
  const ref = course.chapters.find((c) => c.id === chapterId);
  return `${CONTENT_BASE}${ref?.path ?? chapterId}/`;
}

export function loadChapter(course: Course, chapterId: string): Promise<LoadedChapter> {
  let p = chapterCache.get(chapterId);
  if (!p) {
    const baseUrl = chapterBase(course, chapterId);
    p = (async () => {
      const raw = await fetchJson(`${baseUrl}chapter.json`);
      const { issues, media } = validateChapter(raw, chapterId);
      reportDev(issues);
      if (issues.some((i) => i.level === 'error')) throw new Error(`Chapter "${chapterId}" has content errors`);
      if (import.meta.env.DEV) void checkMedia(baseUrl, chapterId, media);
      return { ...(raw as Chapter), baseUrl };
    })();
    p.catch(() => chapterCache.delete(chapterId));
    chapterCache.set(chapterId, p);
  }
  return p;
}

async function checkMedia(baseUrl: string, chapterId: string, media: string[]) {
  const missing: Issue[] = [];
  await Promise.all(
    media.map(async (m) => {
      try {
        const res = await fetch(baseUrl + m, { method: 'HEAD' });
        if (!res.ok) missing.push({ level: 'error', where: `${chapterId}/${m}`, message: 'media file is missing' });
      } catch {
        missing.push({ level: 'error', where: `${chapterId}/${m}`, message: 'media file could not be checked' });
      }
    }),
  );
  reportDev(missing);
}

/** URL of a chapter's cover picture from course.json, if it has one. */
export function coverUrl(course: Course, chapterId: string): string | undefined {
  const ref = course.chapters.find((c) => c.id === chapterId);
  return ref?.cover ? chapterBase(course, chapterId) + ref.cover : undefined;
}

/** Resolves a path from a chapter file to a URL. Absolute URLs pass through. */
export function mediaUrl(chapter: LoadedChapter, path: string): string {
  return /^(https?:)?\/\//.test(path) || path.startsWith('data:') ? path : chapter.baseUrl + path;
}

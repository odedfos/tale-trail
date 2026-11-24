// Unlock rules, scoring and progress updates (sections 3 and 5). Pure
// functions over content + state so they are easy to unit test (NF-12).

import { DEFAULT_PASS_PCT, type ActivityBase, type Course } from '../content/types';
import type { ActivityProgress, ChapterProgress, GameState } from './schema';

export type ChapterStatus = 'locked' | 'available' | 'in_progress' | 'complete';
export type ActivityStatus = 'locked' | 'available' | 'passed';

export interface StarThresholds {
  twoStars: number;
  threeStars: number;
}

export function thresholds(course?: Course): StarThresholds {
  return { twoStars: course?.scoring?.twoStars ?? 85, threeStars: course?.scoring?.threeStars ?? 95 };
}

export function passPct(activity: ActivityBase): number {
  return typeof activity.passPct === 'number' ? activity.passPct : DEFAULT_PASS_PCT;
}

export function isRequired(activity: ActivityBase): boolean {
  return activity.required !== false;
}

/** FR-SC-2: 1 star at the pass threshold, 2 at ≥85%, 3 at ≥95% (configurable). */
export function starsFor(score: number, pass: number, t: StarThresholds): number {
  if (score < pass) return 0;
  if (score >= t.threeStars) return 3;
  if (score >= t.twoStars) return 2;
  return 1;
}

/** FR-SC-3: chapter stars = average of required activities' stars, rounded down. */
export function chapterStars(activities: ActivityBase[], progress: ChapterProgress | undefined): number {
  const req = activities.filter(isRequired);
  if (req.length === 0) return 0;
  const sum = req.reduce((n, a) => n + (progress?.activities[a.id]?.stars ?? 0), 0);
  return Math.floor(sum / req.length);
}

/** Score as a whole percent from per-item credits in [0, 1] (FR-SC-1). */
export function scoreFromItems(credits: number[]): number {
  if (credits.length === 0) return 100;
  const sum = credits.reduce((a, b) => a + Math.max(0, Math.min(1, b)), 0);
  return Math.round((sum / credits.length) * 100);
}

/** FR-ST-1 / FR-ST-2: chapter 1 is open; chapter N+1 opens when N is complete. */
export function chapterStatus(course: Course, state: GameState, chapterId: string): ChapterStatus {
  const idx = course.chapters.findIndex((c) => c.id === chapterId);
  if (idx < 0) return 'locked';
  const p = state.chapters[chapterId];
  if (p?.status === 'complete') return 'complete';
  const open = idx === 0 || state.chapters[course.chapters[idx - 1].id]?.status === 'complete';
  if (!open) return 'locked';
  return p && Object.keys(p.activities).length > 0 ? 'in_progress' : 'available';
}

/**
 * FR-ST-3 / FR-ST-5: activities open in order. An activity is open once every
 * required activity before it is passed; optional ones never block.
 */
export function activityStatuses(activities: ActivityBase[], progress: ChapterProgress | undefined): ActivityStatus[] {
  let blocked = false;
  return activities.map((a) => {
    const passed = progress?.activities[a.id]?.passed === true;
    const status: ActivityStatus = passed ? 'passed' : blocked ? 'locked' : 'available';
    if (isRequired(a) && !passed) blocked = true;
    return status;
  });
}

/** The activity a Continue button should open: the first open activity not yet passed. */
export function nextActivity(activities: ActivityBase[], progress: ChapterProgress | undefined): ActivityBase | undefined {
  const st = activityStatuses(activities, progress);
  const firstRequired = activities.find((a, i) => isRequired(a) && st[i] === 'available');
  return firstRequired ?? activities.find((_, i) => st[i] === 'available');
}

export function isChapterComplete(activities: ActivityBase[], progress: ChapterProgress | undefined): boolean {
  return activities.filter(isRequired).every((a) => progress?.activities[a.id]?.passed === true);
}

/** Local calendar date as YYYY-MM-DD. */
export function localDate(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function dayDiff(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export function updateStreak(streak: GameState['streak'], today: string): GameState['streak'] {
  if (streak.lastPlayedDate === today) return streak;
  const diff = streak.lastPlayedDate ? dayDiff(streak.lastPlayedDate, today) : Infinity;
  return { current: diff === 1 ? streak.current + 1 : 1, lastPlayedDate: today };
}

/** The streak to display: it lapses if the learner missed a whole day. */
export function visibleStreak(streak: GameState['streak'], today: string): number {
  if (!streak.lastPlayedDate) return 0;
  return dayDiff(streak.lastPlayedDate, today) <= 1 ? streak.current : 0;
}

export function totalStars(state: GameState): number {
  return Object.values(state.chapters).reduce((n, c) => n + (c.stars ?? 0), 0);
}

export interface ResultInput {
  chapterId: string;
  /** The chapter's playable activities (unknown types already removed). */
  activities: ActivityBase[];
  activityId: string;
  score: number;
  thresholds: StarThresholds;
  now?: Date;
}

/**
 * Records a finished attempt. Keeps only the best score (FR-SC-4, FR-ST-6),
 * never un-passes an activity, and completes the chapter when every required
 * activity is passed. Returns a new state object.
 */
export function recordResult(state: GameState, input: ResultInput): { state: GameState; chapterJustCompleted: boolean } {
  const { chapterId, activities, activityId, thresholds: t, now = new Date() } = input;
  const activity = activities.find((a) => a.id === activityId);
  if (!activity) return { state, chapterJustCompleted: false };
  const score = Math.max(0, Math.min(100, Math.round(input.score)));
  const pass = passPct(activity);

  const prevChapter: ChapterProgress = state.chapters[chapterId] ?? { status: 'in_progress', activities: {} };
  const prev: ActivityProgress | undefined = prevChapter.activities[activityId];
  const best = Math.max(prev?.bestScore ?? 0, score);
  const nextAct: ActivityProgress = {
    passed: (prev?.passed ?? false) || score >= pass,
    bestScore: best,
    stars: Math.max(prev?.stars ?? 0, starsFor(best, pass, t)),
    attempts: (prev?.attempts ?? 0) + 1,
  };
  const chapter: ChapterProgress = {
    ...prevChapter,
    activities: { ...prevChapter.activities, [activityId]: nextAct },
  };
  const wasComplete = prevChapter.status === 'complete';
  const complete = wasComplete || isChapterComplete(activities, chapter);
  chapter.status = complete ? 'complete' : 'in_progress';
  if (complete) {
    chapter.stars = Math.max(prevChapter.stars ?? 0, chapterStars(activities, chapter));
    chapter.completedAt = prevChapter.completedAt ?? now.toISOString();
  }
  return {
    state: {
      ...state,
      streak: updateStreak(state.streak, localDate(now)),
      chapters: { ...state.chapters, [chapterId]: chapter },
    },
    chapterJustCompleted: complete && !wasComplete,
  };
}

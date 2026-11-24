import { describe, expect, it } from 'vitest';
import type { ActivityBase, Course } from '../content/types';
import { freshState, type GameState } from './schema';
import {
  activityStatuses, chapterStars, chapterStatus, nextActivity, recordResult, scoreFromItems, starsFor,
  thresholds, updateStreak, visibleStreak,
} from './progress';

const course: Course = {
  id: 'c', title: 'Course',
  chapters: [{ id: 'ch1', title: 'One' }, { id: 'ch2', title: 'Two' }, { id: 'ch3', title: 'Three' }],
};
const acts: ActivityBase[] = [
  { id: 'video', type: 'video' },
  { id: 'extra', type: 'spell-it', required: false },
  { id: 'vocab', type: 'picture-match' },
  { id: 'build', type: 'sentence-builder', passPct: 80 },
];
const t = thresholds(course);

function play(state: GameState, activityId: string, score: number, chapterId = 'ch1', now = new Date(2026, 10, 24)) {
  return recordResult(state, { chapterId, activities: acts, activityId, score, thresholds: t, now });
}

describe('stars and scores', () => {
  it('uses the pass threshold for 1 star and 85/95 for 2/3 (FR-SC-2)', () => {
    expect(starsFor(69, 70, t)).toBe(0);
    expect(starsFor(70, 70, t)).toBe(1);
    expect(starsFor(85, 70, t)).toBe(2);
    expect(starsFor(95, 70, t)).toBe(3);
  });
  it('respects configured thresholds', () => {
    const custom = thresholds({ ...course, scoring: { twoStars: 80, threeStars: 90 } });
    expect(starsFor(80, 70, custom)).toBe(2);
    expect(starsFor(90, 70, custom)).toBe(3);
  });
  it('averages required stars rounded down (FR-SC-3)', () => {
    const p = { status: 'complete' as const, activities: {
      video: { passed: true, bestScore: 100, stars: 3, attempts: 1 },
      extra: { passed: true, bestScore: 100, stars: 3, attempts: 1 },
      vocab: { passed: true, bestScore: 90, stars: 2, attempts: 1 },
      build: { passed: true, bestScore: 80, stars: 1, attempts: 1 },
    } };
    expect(chapterStars(acts, p)).toBe(2);
  });
  it('computes item scores with partial credit (FR-SC-1)', () => {
    expect(scoreFromItems([1, 1, 0, 0.75])).toBe(69);
    expect(scoreFromItems([])).toBe(100);
  });
});

describe('unlock rules', () => {
  it('opens chapter 1 only on first launch (FR-ST-2)', () => {
    const s = freshState();
    expect(chapterStatus(course, s, 'ch1')).toBe('available');
    expect(chapterStatus(course, s, 'ch2')).toBe('locked');
    expect(chapterStatus(course, s, 'nope')).toBe('locked');
  });
  it('opens activities in order; optional ones never block (FR-ST-3, FR-ST-5)', () => {
    expect(activityStatuses(acts, undefined)).toEqual(['available', 'locked', 'locked', 'locked']);
    let s = play(freshState(), 'video', 100).state;
    expect(activityStatuses(acts, s.chapters.ch1)).toEqual(['passed', 'available', 'available', 'locked']);
    expect(nextActivity(acts, s.chapters.ch1)?.id).toBe('vocab');
    s = play(s, 'vocab', 50).state;
    expect(activityStatuses(acts, s.chapters.ch1)[3]).toBe('locked');
    expect(chapterStatus(course, s, 'ch1')).toBe('in_progress');
  });
  it('completes the chapter and unlocks the next one', () => {
    let s = freshState();
    s = play(s, 'video', 100).state;
    s = play(s, 'vocab', 90).state;
    const r = play(s, 'build', 80);
    expect(r.chapterJustCompleted).toBe(true);
    expect(r.state.chapters.ch1.status).toBe('complete');
    expect(r.state.chapters.ch1.stars).toBe(2); // (3 + 2 + 1) / 3
    expect(chapterStatus(course, r.state, 'ch2')).toBe('available');
    expect(chapterStatus(course, r.state, 'ch3')).toBe('locked');
  });
  it('uses each activity pass threshold (FR-ST-4)', () => {
    let s = play(freshState(), 'video', 100).state;
    s = play(s, 'vocab', 70).state;
    s = play(s, 'build', 75).state;
    expect(s.chapters.ch1.activities.build.passed).toBe(false);
    expect(s.chapters.ch1.status).toBe('in_progress');
  });
});

describe('replays (FR-ST-6, FR-SC-4)', () => {
  it('keeps only the best score and never un-passes', () => {
    let s = play(freshState(), 'vocab', 90).state;
    s = play(s, 'vocab', 40).state;
    expect(s.chapters.ch1.activities.vocab).toEqual({ passed: true, bestScore: 90, stars: 2, attempts: 2 });
    s = play(s, 'vocab', 100).state;
    expect(s.chapters.ch1.activities.vocab.bestScore).toBe(100);
    expect(s.chapters.ch1.activities.vocab.stars).toBe(3);
  });
  it('ignores unknown activity ids', () => {
    const s = freshState();
    expect(play(s, 'missing', 100).state).toBe(s);
  });
});

describe('streak', () => {
  it('counts consecutive days and resets after a gap', () => {
    let st = updateStreak({ current: 0, lastPlayedDate: null }, '2026-11-24');
    expect(st).toEqual({ current: 1, lastPlayedDate: '2026-11-24' });
    st = updateStreak(st, '2026-11-24');
    expect(st.current).toBe(1);
    st = updateStreak(st, '2026-11-25');
    expect(st.current).toBe(2);
    st = updateStreak(st, '2026-11-28');
    expect(st.current).toBe(1);
  });
  it('works across month and year ends', () => {
    expect(updateStreak({ current: 4, lastPlayedDate: '2026-12-31' }, '2027-01-01').current).toBe(5);
  });
  it('shows 0 once a day has been missed', () => {
    const st = { current: 5, lastPlayedDate: '2026-11-20' };
    expect(visibleStreak(st, '2026-11-21')).toBe(5);
    expect(visibleStreak(st, '2026-11-23')).toBe(0);
  });
});

// Persisted state, schema version 1 (section 5). Progress refers to stable
// chapter and activity ids, never list positions (FR-PS-8).

export const STORAGE_KEY = 'englishGame.v1';
export const CURRENT_SCHEMA_VERSION = 1;

export type SpeechMode = 'auto' | 'self-check';

export interface Settings {
  sound: boolean;
  subtitles: boolean;
  speechMode: SpeechMode;
  /** The microphone explanation screen has been shown (FR-PR-7). */
  micIntroSeen: boolean;
}

export interface ActivityProgress {
  passed: boolean;
  bestScore: number;
  stars: number;
  attempts: number;
}

export interface ChapterProgress {
  status: 'in_progress' | 'complete';
  stars?: number;
  completedAt?: string;
  activities: Record<string, ActivityProgress>;
}

export interface GameState {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  createdAt: string;
  introSeen: boolean;
  settings: Settings;
  streak: { current: number; lastPlayedDate: string | null };
  chapters: Record<string, ChapterProgress>;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  subtitles: true,
  speechMode: 'auto',
  micIntroSeen: false,
};

export function freshState(now = new Date()): GameState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: now.toISOString(),
    introSeen: false,
    settings: { ...DEFAULT_SETTINGS },
    streak: { current: 0, lastPlayedDate: null },
    chapters: {},
  };
}

/**
 * Migrations from version N to N+1, keyed by N. Version 0 is any state saved
 * before schemaVersion existed (pre-release builds). Add an entry here every
 * time GameState changes shape, then bump CURRENT_SCHEMA_VERSION.
 */
const MIGRATIONS: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = {
  0: (s) => ({ ...s, schemaVersion: 1 }),
};

export class StateError extends Error {}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Migrates any older saved state forward and fills in missing fields.
 * Throws StateError if the value cannot be a saved game (FR-PS-3).
 */
export function migrate(raw: unknown): GameState {
  if (!isObj(raw)) throw new StateError('Saved progress is not an object');
  let s: Record<string, unknown> = { ...raw };
  let v = typeof s.schemaVersion === 'number' ? s.schemaVersion : 0;
  if (v > CURRENT_SCHEMA_VERSION) throw new StateError(`Saved progress is from a newer version (${v})`);
  while (v < CURRENT_SCHEMA_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new StateError(`No migration from version ${v}`);
    s = step(s);
    v = s.schemaVersion as number;
  }
  return normalise(s);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function normalise(s: Record<string, unknown>): GameState {
  if (s.chapters !== undefined && !isObj(s.chapters)) throw new StateError('chapters must be an object');
  const base = freshState();
  const settings = isObj(s.settings) ? s.settings : {};
  const streak = isObj(s.streak) ? s.streak : {};
  const chapters: Record<string, ChapterProgress> = {};
  for (const [id, c] of Object.entries((s.chapters as Record<string, unknown>) ?? {})) {
    if (!isObj(c)) continue;
    const acts: Record<string, ActivityProgress> = {};
    for (const [aid, a] of Object.entries(isObj(c.activities) ? c.activities : {})) {
      if (!isObj(a)) continue;
      acts[aid] = {
        passed: a.passed === true,
        bestScore: Math.max(0, Math.min(100, num(a.bestScore, 0))),
        stars: Math.max(0, Math.min(3, Math.floor(num(a.stars, 0)))),
        attempts: Math.max(0, Math.floor(num(a.attempts, a.passed ? 1 : 0))),
      };
    }
    chapters[id] = {
      status: c.status === 'complete' ? 'complete' : 'in_progress',
      ...(typeof c.stars === 'number' ? { stars: c.stars } : {}),
      ...(typeof c.completedAt === 'string' ? { completedAt: c.completedAt } : {}),
      activities: acts,
    };
  }
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: typeof s.createdAt === 'string' ? s.createdAt : base.createdAt,
    // Anyone with saved progress has seen the intro already.
    introSeen: typeof s.introSeen === 'boolean' ? s.introSeen : Object.keys(chapters).length > 0,
    settings: {
      sound: typeof settings.sound === 'boolean' ? settings.sound : DEFAULT_SETTINGS.sound,
      subtitles: typeof settings.subtitles === 'boolean' ? settings.subtitles : DEFAULT_SETTINGS.subtitles,
      speechMode: settings.speechMode === 'self-check' ? 'self-check' : 'auto',
      micIntroSeen: settings.micIntroSeen === true,
    },
    streak: {
      current: Math.max(0, Math.floor(num(streak.current, 0))),
      lastPlayedDate: typeof streak.lastPlayedDate === 'string' ? streak.lastPlayedDate : null,
    },
    chapters,
  };
}

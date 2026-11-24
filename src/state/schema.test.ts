import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, StateError, freshState, migrate } from './schema';
import { loadState, parseImport, serialise, type StorageLike } from './store';

function memStorage(init: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
    removeItem: (k) => { delete data[k]; },
  };
}

const example = {
  schemaVersion: 1,
  createdAt: '2026-11-24T20:00:00Z',
  settings: { sound: true, subtitles: true, speechMode: 'auto' },
  streak: { current: 3, lastPlayedDate: '2026-11-24' },
  chapters: {
    'ch01-at-the-cafe': {
      status: 'complete',
      activities: {
        video: { passed: true, bestScore: 100, stars: 3 },
        'vocab-picture-match': { passed: true, bestScore: 90, stars: 2, attempts: 2 },
      },
    },
    'ch02-shopping': { status: 'in_progress', activities: {} },
  },
};

describe('migrate', () => {
  it('reads the example state from the requirements', () => {
    const s = migrate(example);
    expect(s.schemaVersion).toBe(1);
    expect(s.chapters['ch01-at-the-cafe'].activities.video).toEqual({ passed: true, bestScore: 100, stars: 3, attempts: 1 });
    expect(s.settings.micIntroSeen).toBe(false);
    expect(s.introSeen).toBe(true);
  });
  it('migrates version-less (v0) state forward', () => {
    const { schemaVersion: _, ...v0 } = example;
    expect(migrate(v0).schemaVersion).toBe(1);
  });
  it('round-trips a fresh state', () => {
    const s = freshState(new Date('2026-01-01T00:00:00Z'));
    expect(migrate(JSON.parse(serialise(s)))).toEqual(s);
  });
  it('clamps bad values instead of trusting them', () => {
    const s = migrate({ schemaVersion: 1, chapters: { a: { status: 'weird', activities: { x: { bestScore: 400, stars: 9 } } } } });
    expect(s.chapters.a.status).toBe('in_progress');
    expect(s.chapters.a.activities.x).toEqual({ passed: false, bestScore: 100, stars: 3, attempts: 0 });
  });
  it('rejects newer versions and non-objects', () => {
    expect(() => migrate({ schemaVersion: 99 })).toThrow(StateError);
    expect(() => migrate('hello')).toThrow(StateError);
    expect(() => migrate({ schemaVersion: 1, chapters: [] })).toThrow(StateError);
  });
});

describe('loadState (FR-PS-3)', () => {
  it('starts fresh with no saved state', () => {
    expect(loadState(memStorage()).state.chapters).toEqual({});
    expect(loadState(null).state.chapters).toEqual({});
  });
  it('loads saved state', () => {
    const st = memStorage({ [STORAGE_KEY]: JSON.stringify(example) });
    expect(Object.keys(loadState(st).state.chapters)).toHaveLength(2);
  });
  it('backs up unreadable state and starts fresh', () => {
    const st = memStorage({ [STORAGE_KEY]: '{not json' });
    const r = loadState(st, new Date('2026-11-24T10:00:00Z'));
    expect(r.state.chapters).toEqual({});
    expect(r.recoveredFrom).toBe(`${STORAGE_KEY}.backup-2026-11-24T10:00:00.000Z`);
    expect(st.data[r.recoveredFrom!]).toBe('{not json');
  });
});

describe('parseImport (FR-PS-4)', () => {
  it('accepts an exported file', () => {
    expect(parseImport(JSON.stringify(example)).streak.current).toBe(3);
  });
  it('rejects files that are not progress files', () => {
    expect(() => parseImport('nope')).toThrow('not a progress file');
    expect(() => parseImport('{"hello":1}')).toThrow('not a progress file');
    expect(() => parseImport('{"schemaVersion":5}')).toThrow('newer version');
  });
});

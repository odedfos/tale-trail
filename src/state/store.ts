// The single persisted game state, kept in localStorage under one key
// (FR-PS-1). Saved only after finished activities and settings changes
// (FR-PS-2). Falls back to memory when storage is unavailable (FR-PS-6).

import { useSyncExternalStore } from 'react';
import { CURRENT_SCHEMA_VERSION, STORAGE_KEY, StateError, freshState, migrate, type GameState, type Settings } from './schema';

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

function probeStorage(): StorageLike | null {
  try {
    const s = window.localStorage;
    const k = `${STORAGE_KEY}.probe`;
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}

export interface LoadResult {
  state: GameState;
  /** Set when the saved state could not be read and was backed up. */
  recoveredFrom?: string;
}

/** Reads and migrates saved state. Unreadable state is backed up, then replaced (FR-PS-3). */
export function loadState(storage: StorageLike | null, now = new Date()): LoadResult {
  if (!storage) return { state: freshState(now) };
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return { state: freshState(now) };
  try {
    return { state: migrate(JSON.parse(raw)) };
  } catch {
    const backupKey = `${STORAGE_KEY}.backup-${now.toISOString()}`;
    try {
      storage.setItem(backupKey, raw);
    } catch {
      /* storage full – nothing more we can do */
    }
    return { state: freshState(now), recoveredFrom: backupKey };
  }
}

export function serialise(state: GameState): string {
  return JSON.stringify(state);
}

/** Parses an exported progress file. Throws StateError with a readable message. */
export function parseImport(text: string): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new StateError('This file is not a progress file.');
  }
  if (typeof raw !== 'object' || raw === null || typeof (raw as { schemaVersion?: unknown }).schemaVersion !== 'number')
    throw new StateError('This file is not a progress file.');
  const v = (raw as { schemaVersion: number }).schemaVersion;
  if (v > CURRENT_SCHEMA_VERSION) throw new StateError('This file comes from a newer version of the game.');
  return migrate(raw);
}

class Store {
  private storage = typeof window !== 'undefined' ? probeStorage() : null;
  private state: GameState;
  private listeners = new Set<() => void>();
  readonly persistent: boolean;
  readonly recoveredFrom?: string;
  saveFailed = false;

  constructor() {
    const r = loadState(this.storage);
    this.state = r.state;
    this.recoveredFrom = r.recoveredFrom;
    this.persistent = this.storage !== null;
  }

  get = () => this.state;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  /** Replaces state and writes it to storage. */
  commit(next: GameState) {
    this.state = next;
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEY, serialise(next));
        this.saveFailed = false;
      } catch {
        this.saveFailed = true;
      }
    }
    this.listeners.forEach((fn) => fn());
  }

  updateSettings(patch: Partial<Settings>) {
    this.commit({ ...this.state, settings: { ...this.state.settings, ...patch } });
  }

  reset() {
    this.commit({ ...freshState(), introSeen: true });
  }
}

export const store = new Store();

export function useGameState(): GameState {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export function exportFileName(d = new Date()): string {
  return `tale-trail-progress-${d.toISOString().slice(0, 10)}.json`;
}

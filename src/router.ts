// Hash routing so the app works on any static host (NF-3).

import { useSyncExternalStore } from 'react';
import { confirmDialog } from './ui/dialog';

export type Route =
  | { name: 'home' }
  | { name: 'intro' }
  | { name: 'settings' }
  | { name: 'chapter'; chapterId: string }
  | { name: 'continue'; chapterId: string }
  | { name: 'activity'; chapterId: string; activityId: string }
  | { name: 'complete'; chapterId: string };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'intro') return { name: 'intro' };
  if (parts[0] === 'settings') return { name: 'settings' };
  if (parts[0] === 'chapter' && parts[1]) {
    if (parts[2] === 'activity' && parts[3]) return { name: 'activity', chapterId: parts[1], activityId: parts[3] };
    if (parts[2] === 'complete') return { name: 'complete', chapterId: parts[1] };
    if (parts[2] === 'continue') return { name: 'continue', chapterId: parts[1] };
    return { name: 'chapter', chapterId: parts[1] };
  }
  return { name: 'home' };
}

export const paths = {
  home: () => '#/',
  intro: () => '#/intro',
  settings: () => '#/settings',
  chapter: (id: string) => `#/chapter/${encodeURIComponent(id)}`,
  continue: (id: string) => `#/chapter/${encodeURIComponent(id)}/continue`,
  activity: (c: string, a: string) => `#/chapter/${encodeURIComponent(c)}/activity/${encodeURIComponent(a)}`,
  complete: (id: string) => `#/chapter/${encodeURIComponent(id)}/complete`,
};

// ---------- Leave guard (UX-6) ----------

interface Guard {
  hash: string;
  message: string;
}
let guard: Guard | null = null;
let confirming = false;

/** While set, leaving the current hash (back button, swipe-back, links) asks first. */
export function setLeaveGuard(message: string | null) {
  guard = message ? { hash: location.hash, message } : null;
}

let currentHash = typeof location !== 'undefined' ? location.hash : '';
const listeners = new Set<() => void>();

function onHashChange() {
  if (guard && location.hash !== guard.hash) {
    if (confirming) return;
    const target = location.hash;
    const g = guard;
    // Put the activity back while we ask.
    history.pushState(null, '', g.hash);
    confirming = true;
    void confirmDialog({ title: 'Leave this activity?', body: g.message, ok: 'Leave', cancel: 'Stay' }).then((leave) => {
      confirming = false;
      if (leave) {
        guard = null;
        location.hash = target;
      }
    });
    return;
  }
  currentHash = location.hash;
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') window.addEventListener('hashchange', onHashChange);

export function navigate(hash: string, opts: { replace?: boolean; force?: boolean } = {}) {
  if (opts.force) guard = null;
  if (opts.replace) {
    history.replaceState(null, '', hash);
    onHashChange();
  } else location.hash = hash;
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => currentHash,
  );
  return parseRoute(hash);
}

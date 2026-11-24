// Activity types register by type name (FR-CM-5). Unknown types in content are
// skipped with a warning instead of crashing.

import type { ActivityBase, Chapter } from '../content/types';
import type { ActivityDefinition } from './types';

const registry = new Map<string, ActivityDefinition>();

export function registerActivity(def: ActivityDefinition) {
  registry.set(def.type, def);
}

export function getActivityType(type: string): ActivityDefinition | undefined {
  return registry.get(type);
}

const warned = new Set<string>();

/** The chapter's activities that this build can play, in content order (FR-ST-8). */
export function playableActivities(chapter: Chapter): ActivityBase[] {
  return chapter.activities.filter((a) => {
    if (registry.has(a.type)) return true;
    const k = `${chapter.id}/${a.id}`;
    if (!warned.has(k)) {
      warned.add(k);
      console.warn(`[content] ${k}: unknown activity type "${a.type}" – skipped`);
    }
    return false;
  });
}

export function instructionFor(a: ActivityBase): string {
  return typeof a.instruction === 'string' ? a.instruction : (registry.get(a.type)?.instruction ?? '');
}

export function titleFor(a: ActivityBase): string {
  return a.title ?? registry.get(a.type)?.label ?? a.type;
}

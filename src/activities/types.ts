// The activity plug-in contract (section 4.6). Each activity type is a
// component that reads its own block of the chapter JSON and reports a score.

import type { ComponentType } from 'react';
import type { ActivityBase, LoadedChapter } from '../content/types';

export interface ActivityProps<C extends ActivityBase = ActivityBase> {
  chapter: LoadedChapter;
  activity: C;
  /** Updates the shared progress bar (FR-AC-3). */
  setProgress(done: number, total: number): void;
  /** Reports the final score, 0–100. The shell shows the result screen and saves. */
  finish(score: number): void;
}

export interface ActivityDefinition {
  type: string;
  /** Human name, e.g. "Picture match". */
  label: string;
  /** Icon name (src/ui/icons.tsx) shown with the instruction (FR-AC-1). */
  icon: string;
  /** Default instruction; content can override it with `instruction`. */
  instruction: string;
  component: ComponentType<ActivityProps<any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Hide the item progress bar (e.g. for the video). */
  hideProgress?: boolean;
}

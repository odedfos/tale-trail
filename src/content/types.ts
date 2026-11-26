// Content model (section 6 of the requirements). Everything here is plain JSON
// shipped under /content; adding a chapter is a content task, not a code change.

/** [start, end] in seconds within the chapter video (FR-CM-2). */
export type Clip = [number, number];

export interface Course {
  id: string;
  title: string;
  /** Chapters in play order (FR-ST-2). */
  chapters: CourseChapterRef[];
  /** Star thresholds in percent (FR-SC-2). 1 star is always the activity's pass threshold. */
  scoring?: { twoStars?: number; threeStars?: number };
  /** Optional motivation features (FR-SC-5). */
  features?: { streak?: boolean };
}

export interface CourseChapterRef {
  id: string;
  title: string;
  /** Folder under /content holding chapter.json and media. Defaults to the chapter id. */
  path?: string;
  /** Cover picture for the home map, relative to the chapter folder. */
  cover?: string;
}

export interface VideoSource {
  /** Bundled MP4, relative to the chapter folder (preferred, FR-VI-6). */
  src?: string;
  /** Embedded public video. Only YouTube is supported in v1. */
  youtube?: { id: string; start?: number; end?: number };
  /** WebVTT subtitles, relative to the chapter folder (FR-VI-2). */
  subtitles?: string;
  poster?: string;
  durationSec: number;
  /**
   * Whether the video's soundtrack contains the spoken words. When false, clips
   * are still used for "see it in the video", but audio falls back to
   * recorded files or text-to-speech. Defaults to true.
   */
  hasSpeech?: boolean;
}

export interface Word {
  id: string;
  text: string;
  image?: string;
  audio?: string;
  clip?: Clip;
  example?: string;
  /** Specific wrong answers (word text) to use instead of the chapter list (FR-VO-3). */
  distractors?: string[];
}

export interface Sentence {
  id: string;
  text: string;
  clip?: Clip;
  audio?: string;
  /** Extra accepted word orders, written as full sentences (FR-SB-3). */
  acceptedOrders?: string[];
}

/** Either "all" or an explicit list of ids. */
export type Selection = 'all' | string[];

export interface ActivityBase {
  id: string;
  type: string;
  title?: string;
  required?: boolean;
  /** Pass threshold in percent (FR-ST-4). Default 70. */
  passPct?: number;
  /** Shuffle items per attempt (FR-AC-5). Default true. */
  shuffle?: boolean;
  /** Optional spoken instruction (FR-AC-1), relative to the chapter folder. */
  instructionAudio?: string;
  /** Any other keys belong to the activity type. */
  [key: string]: unknown;
}

export interface Chapter {
  id: string;
  title: string;
  level?: string;
  video: VideoSource;
  words: Word[];
  sentences: Sentence[];
  activities: ActivityBase[];
}

/** A chapter as used at runtime: content plus the base URL of its folder. */
export interface LoadedChapter extends Chapter {
  baseUrl: string;
}

export const DEFAULT_PASS_PCT = 70;

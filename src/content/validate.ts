// Content validation (FR-CM-4, NF-14). Pure functions with no DOM access so the
// same checks run in the browser (development) and in the CI script.

import type { ActivityBase, Chapter, Course, Selection } from './types';

export interface Issue {
  level: 'error' | 'warning';
  where: string;
  message: string;
}

/**
 * Activity types the app knows. Each entry lists which content lists its
 * selection keys refer to, so the validator can check ids without importing UI.
 */
export const KNOWN_ACTIVITY_TYPES: Record<string, { words?: boolean; sentences?: boolean }> = {
  video: {},
  'picture-match': { words: true },
  'listen-pick': { words: true },
  'memory-pairs': { words: true },
  'spell-it': { words: true },
  'fill-gap': { words: true },
  'sentence-builder': { sentences: true },
  pronunciation: { sentences: true },
};

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function checkClip(clip: unknown, where: string, duration: number | undefined, out: Issue[]) {
  if (clip === undefined) return;
  if (!Array.isArray(clip) || clip.length !== 2 || !clip.every((n) => typeof n === 'number')) {
    out.push({ level: 'error', where, message: 'clip must be [start, end] in seconds' });
    return;
  }
  const [s, e] = clip as number[];
  if (s < 0 || e <= s) out.push({ level: 'error', where, message: `clip [${s}, ${e}] must have 0 <= start < end` });
  if (duration !== undefined && e > duration + 0.5)
    out.push({ level: 'error', where, message: `clip end ${e}s is past the video length (${duration}s)` });
}

export function validateCourse(course: unknown): Issue[] {
  const out: Issue[] = [];
  if (!isObj(course)) return [{ level: 'error', where: 'course.json', message: 'must be an object' }];
  if (typeof course.title !== 'string') out.push({ level: 'error', where: 'course.json', message: 'title is required' });
  if (!Array.isArray(course.chapters) || course.chapters.length === 0) {
    out.push({ level: 'error', where: 'course.json', message: 'chapters must be a non-empty list' });
    return out;
  }
  const seen = new Set<string>();
  course.chapters.forEach((c, i) => {
    const where = `course.json chapters[${i}]`;
    if (!isObj(c) || typeof c.id !== 'string') {
      out.push({ level: 'error', where, message: 'each chapter needs an id' });
      return;
    }
    if (!ID_RE.test(c.id)) out.push({ level: 'error', where, message: `id "${c.id}" must be lowercase letters, digits and dashes` });
    if (seen.has(c.id)) out.push({ level: 'error', where, message: `duplicate chapter id "${c.id}"` });
    seen.add(c.id);
    if (typeof c.title !== 'string') out.push({ level: 'error', where, message: 'title is required' });
    if (c.cover !== undefined && typeof c.cover !== 'string') out.push({ level: 'error', where, message: 'cover must be a file path' });
  });
  return out;
}

function checkSelection(sel: unknown, ids: Set<string>, key: string, where: string, out: Issue[]) {
  if (sel === undefined || sel === 'all') return;
  if (!Array.isArray(sel)) {
    out.push({ level: 'error', where, message: `${key} must be "all" or a list of ids` });
    return;
  }
  for (const id of sel as unknown[]) {
    if (typeof id !== 'string' || !ids.has(id)) out.push({ level: 'error', where, message: `${key} refers to unknown id "${String(id)}"` });
  }
}

/**
 * Validates one chapter file. `expectedId` is the id the course index uses.
 * Returns the list of media paths (relative to the chapter folder) so callers
 * can check they exist.
 */
export function validateChapter(chapter: unknown, expectedId?: string): { issues: Issue[]; media: string[] } {
  const out: Issue[] = [];
  const media: string[] = [];
  const file = `${expectedId ?? 'chapter'}/chapter.json`;
  if (!isObj(chapter)) return { issues: [{ level: 'error', where: file, message: 'must be an object' }], media };

  if (typeof chapter.id !== 'string') out.push({ level: 'error', where: file, message: 'id is required' });
  else if (expectedId && chapter.id !== expectedId)
    out.push({ level: 'error', where: file, message: `id "${chapter.id}" does not match course.json id "${expectedId}"` });
  if (typeof chapter.title !== 'string') out.push({ level: 'error', where: file, message: 'title is required' });

  // Video
  const video = chapter.video;
  let duration: number | undefined;
  if (!isObj(video)) out.push({ level: 'error', where: `${file} video`, message: 'video is required' });
  else {
    if (typeof video.durationSec !== 'number' || video.durationSec <= 0)
      out.push({ level: 'error', where: `${file} video`, message: 'durationSec must be a positive number' });
    else duration = video.durationSec;
    if (!video.src && !isObj(video.youtube))
      out.push({ level: 'error', where: `${file} video`, message: 'needs either src (MP4) or youtube' });
    if (typeof video.src === 'string') media.push(video.src);
    if (typeof video.subtitles === 'string') media.push(video.subtitles);
    else out.push({ level: 'warning', where: `${file} video`, message: 'no subtitles (FR-VI-2 expects WebVTT subtitles)' });
    if (typeof video.poster === 'string') media.push(video.poster);
    if (isObj(video.youtube) && typeof video.youtube.id !== 'string')
      out.push({ level: 'error', where: `${file} video.youtube`, message: 'id is required' });
  }

  // Words
  const wordIds = new Set<string>();
  const words = Array.isArray(chapter.words) ? chapter.words : [];
  if (!Array.isArray(chapter.words)) out.push({ level: 'error', where: file, message: 'words must be a list' });
  words.forEach((w, i) => {
    const where = `${file} words[${i}]`;
    if (!isObj(w) || typeof w.id !== 'string' || typeof w.text !== 'string') {
      out.push({ level: 'error', where, message: 'each word needs id and text' });
      return;
    }
    if (wordIds.has(w.id)) out.push({ level: 'error', where, message: `duplicate word id "${w.id}"` });
    wordIds.add(w.id);
    if (typeof w.image === 'string') media.push(w.image);
    if (typeof w.audio === 'string') media.push(w.audio);
    checkClip(w.clip, where, duration, out);
  });

  // Sentences
  const sentenceIds = new Set<string>();
  const sentences = Array.isArray(chapter.sentences) ? chapter.sentences : [];
  if (!Array.isArray(chapter.sentences)) out.push({ level: 'error', where: file, message: 'sentences must be a list' });
  sentences.forEach((s, i) => {
    const where = `${file} sentences[${i}]`;
    if (!isObj(s) || typeof s.id !== 'string' || typeof s.text !== 'string') {
      out.push({ level: 'error', where, message: 'each sentence needs id and text' });
      return;
    }
    if (sentenceIds.has(s.id)) out.push({ level: 'error', where, message: `duplicate sentence id "${s.id}"` });
    sentenceIds.add(s.id);
    if (typeof s.audio === 'string') media.push(s.audio);
    checkClip(s.clip, where, duration, out);
  });

  // Activities
  const activityIds = new Set<string>();
  const activities = Array.isArray(chapter.activities) ? chapter.activities : [];
  if (activities.length === 0) out.push({ level: 'error', where: file, message: 'activities must be a non-empty list' });
  activities.forEach((a, i) => {
    const where = `${file} activities[${i}]`;
    if (!isObj(a) || typeof a.id !== 'string' || typeof a.type !== 'string') {
      out.push({ level: 'error', where, message: 'each activity needs id and type' });
      return;
    }
    const act = a as ActivityBase;
    if (!ID_RE.test(act.id)) out.push({ level: 'error', where, message: `id "${act.id}" must be lowercase letters, digits and dashes` });
    if (activityIds.has(act.id)) out.push({ level: 'error', where, message: `duplicate activity id "${act.id}"` });
    activityIds.add(act.id);
    if (act.passPct !== undefined && (typeof act.passPct !== 'number' || act.passPct < 0 || act.passPct > 100))
      out.push({ level: 'error', where, message: 'passPct must be 0–100' });
    if (typeof act.instructionAudio === 'string') media.push(act.instructionAudio);
    const known = KNOWN_ACTIVITY_TYPES[act.type];
    if (!known) {
      out.push({ level: 'warning', where, message: `unknown activity type "${act.type}" – it will be skipped` });
      return;
    }
    if (known.words) {
      checkSelection(act.words as Selection | undefined, wordIds, 'words', where, out);
      if (wordIds.size < 2) out.push({ level: 'error', where, message: 'word games need at least 2 words' });
    }
    if (known.sentences) {
      checkSelection(act.sentences as Selection | undefined, sentenceIds, 'sentences', where, out);
      if (sentenceIds.size === 0) out.push({ level: 'error', where, message: 'needs at least 1 sentence' });
    }
    if (act.type === 'fill-gap') {
      const sel = selectIds(act.words as Selection | undefined, [...wordIds]);
      for (const id of sel) {
        const w = (words as Chapter['words']).find((x) => x.id === id);
        if (w && !findGapSentence(w.text, w.example, (sentences as Chapter['sentences']).map((s) => s.text)))
          out.push({ level: 'warning', where, message: `no sentence contains "${w.text}" – it is left out of fill-the-gap` });
      }
    }
  });
  if (!activities.some((a) => isObj(a) && a.required !== false))
    out.push({ level: 'warning', where: file, message: 'no required activities – the chapter completes immediately' });

  return { issues: out, media: [...new Set(media)] };
}

export function selectIds(sel: Selection | undefined, all: string[]): string[] {
  if (sel === undefined || sel === 'all') return all;
  return sel.filter((id) => all.includes(id));
}

/** Finds a sentence (example first, then chapter sentences) containing the word as a whole word. */
export function findGapSentence(word: string, example: string | undefined, sentences: string[]): string | undefined {
  const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  if (example && re.test(example)) return example;
  return sentences.find((s) => re.test(s));
}

export function isCourse(v: unknown): v is Course {
  return validateCourse(v).every((i) => i.level !== 'error');
}

export function isChapter(v: unknown, id?: string): v is Chapter {
  return validateChapter(v, id).issues.every((i) => i.level !== 'error');
}

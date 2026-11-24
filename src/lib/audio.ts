// Audio for words and sentences (FR-AC-7, FR-CM-3) and sound effects (FR-AC-6).
// Priority for a word or sentence: recorded file → video clip → text-to-speech.

import { mediaUrl } from '../content/loader';
import type { Clip, LoadedChapter } from '../content/types';
import { store } from '../state/store';

let current: HTMLAudioElement | null = null;
let clipTimer = 0;
let settle: (() => void) | null = null;

export function stopAudio() {
  settle?.();
  settle = null;
  if (current) {
    current.pause();
    current.onended = null;
    current = null;
  }
  cancelAnimationFrame(clipTimer);
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

function playElement(el: HTMLAudioElement, clip?: Clip): Promise<void> {
  return new Promise((resolve, reject) => {
    current = el;
    settle = resolve;
    const done = () => {
      cancelAnimationFrame(clipTimer);
      el.pause();
      resolve();
    };
    el.onended = done;
    el.onerror = () => reject(new Error('audio failed'));
    const start = () => {
      if (clip) el.currentTime = clip[0];
      el.play().then(() => {
        if (!clip) return;
        const tick = () => {
          if (current !== el) return resolve();
          if (el.currentTime >= clip[1]) done();
          else clipTimer = requestAnimationFrame(tick);
        };
        clipTimer = requestAnimationFrame(tick);
      }, reject);
    };
    if (clip && el.readyState < 1) el.addEventListener('loadedmetadata', start, { once: true });
    else start();
  });
}

export function playFile(url: string): Promise<void> {
  stopAudio();
  return playElement(new Audio(url));
}

const clipAudio = new Map<string, HTMLAudioElement>();

/** Plays [start, end] of the chapter video's soundtrack. */
export function playClip(url: string, clip: Clip): Promise<void> {
  stopAudio();
  let el = clipAudio.get(url);
  if (!el) {
    el = new Audio(url);
    el.preload = 'auto';
    clipAudio.set(url, el);
  }
  return playElement(el, clip);
}

let voice: SpeechSynthesisVoice | null | undefined;
function englishVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined && voice !== null) return voice;
  const voices = speechSynthesis.getVoices();
  voice =
    voices.find((v) => v.lang === 'en-US' && v.localService) ??
    voices.find((v) => v.lang === 'en-US') ??
    voices.find((v) => v.lang.startsWith('en')) ??
    null;
  return voice;
}

export const ttsAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, rate = 0.9): Promise<void> {
  stopAudio();
  if (!ttsAvailable) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = rate;
    const v = englishVoice();
    if (v) u.voice = v;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

export interface Playable {
  text: string;
  audio?: string;
  clip?: Clip;
}

/** Whether a clip can be played as audio from the chapter video. */
export function clipHasAudio(chapter: LoadedChapter): boolean {
  return Boolean(chapter.video.src) && chapter.video.hasSpeech !== false;
}

/** Plays a word or sentence using the best available source (FR-CM-3). */
export async function playItem(chapter: LoadedChapter, item: Playable): Promise<void> {
  if (item.audio) {
    try {
      return await playFile(mediaUrl(chapter, item.audio));
    } catch {
      /* fall through */
    }
  }
  if (item.clip && clipHasAudio(chapter)) {
    try {
      return await playClip(mediaUrl(chapter, chapter.video.src!), item.clip);
    } catch {
      /* fall through */
    }
  }
  return speak(item.text);
}

// ---------- Sound effects (synthesised, no files) ----------

let ctx: AudioContext | null = null;
function audioContext(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tones(notes: [freq: number, at: number, dur: number][], type: OscillatorType = 'sine', gain = 0.15) {
  if (!store.get().settings.sound) return;
  const c = audioContext();
  if (!c) return;
  const t0 = c.currentTime;
  for (const [f, at, dur] of notes) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(gain, t0 + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    o.connect(g).connect(c.destination);
    o.start(t0 + at);
    o.stop(t0 + at + dur + 0.05);
  }
}

export const sfx = {
  correct: () => tones([[660, 0, 0.12], [880, 0.1, 0.18]]),
  wrong: () => tones([[220, 0, 0.25]], 'triangle', 0.18),
  tap: () => tones([[520, 0, 0.05]], 'sine', 0.06),
  complete: () => tones([[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.35]]),
};

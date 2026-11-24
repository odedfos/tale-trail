// Microphone capture for "Say it" (FR-PR-2, FR-PR-3, FR-PR-5, FR-PR-6).
// Speech recognition is detected at runtime, never by browser name.
// Recordings stay in memory as object URLs and are never saved (FR-PS-7).

/* Minimal typings for the Web Speech API, which TypeScript's DOM lib omits. */
interface RecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<RecognitionAlternative> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const recognitionSupported = recognitionCtor() !== null;
export const recordingSupported =
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

export interface CaptureResult {
  /** Object URL of the learner's recording, if recording worked. */
  recordingUrl?: string;
  /** Recognition alternatives, best first. Undefined when recognition was not used or failed. */
  alternatives?: string[];
  /** Set when recognition was requested but failed (e.g. no network). */
  recognitionError?: string;
}

export interface Capture {
  stop(): void;
  done: Promise<CaptureResult>;
}

export class MicError extends Error {
  constructor(
    message: string,
    readonly denied: boolean,
  ) {
    super(message);
  }
}

const MAX_MS = 10_000;
const NO_SPEECH_MS = 6_000;
const SILENCE_AFTER_SPEECH_MS = 1_300;

/**
 * Starts recording (and recognition when `recognise` is true). Stops on a
 * second call to stop(), on silence after speech, or after 10 seconds.
 */
export async function startCapture(opts: { recognise: boolean; lang?: string }): Promise<Capture> {
  let stream: MediaStream | null = null;
  if (recordingSupported) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      const name = (e as DOMException)?.name;
      throw new MicError('Microphone is not available', name === 'NotAllowedError' || name === 'SecurityError');
    }
  }

  let stopped = false;
  let resolveDone!: (r: CaptureResult) => void;
  const done = new Promise<CaptureResult>((r) => (resolveDone = r));
  const result: CaptureResult = {};
  let pending = 0;
  const finishPart = () => {
    pending--;
    if (pending <= 0) {
      stream?.getTracks().forEach((t) => t.stop());
      resolveDone(result);
    }
  };

  // Recording
  let recorder: MediaRecorder | null = null;
  if (stream) {
    const chunks: Blob[] = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    recorder.onstop = () => {
      if (chunks.length) result.recordingUrl = URL.createObjectURL(new Blob(chunks, { type: recorder!.mimeType }));
      finishPart();
    };
    pending++;
    recorder.start();
  }

  // Recognition
  let recognition: Recognition | null = null;
  const Ctor = opts.recognise ? recognitionCtor() : null;
  if (Ctor) {
    recognition = new Ctor();
    recognition.lang = opts.lang ?? 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 5;
    recognition.onresult = (e) => {
      const alts: string[] = [];
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        for (let k = 0; k < r.length; k++) alts.push(r[k].transcript);
      }
      result.alternatives = alts;
    };
    recognition.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') result.recognitionError = e.error;
    };
    recognition.onend = () => {
      // Recognition ends by itself on silence; stop the recording with it.
      if (!result.alternatives && !result.recognitionError) result.alternatives = [];
      finishPart();
      stop();
    };
    pending++;
    try {
      recognition.start();
    } catch {
      result.recognitionError = 'start-failed';
      finishPart();
    }
  }

  // Silence detection on the recording stream.
  let audioCtx: AudioContext | null = null;
  let raf = 0;
  if (stream) {
    try {
      audioCtx = new AudioContext();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      audioCtx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const t0 = performance.now();
      let heard = false;
      let lastLoud = t0;
      const tick = () => {
        if (stopped) return;
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        const now = performance.now();
        if (rms > 0.02) {
          heard = true;
          lastLoud = now;
        }
        if (
          now - t0 > MAX_MS ||
          (!heard && now - t0 > NO_SPEECH_MS) ||
          (heard && now - lastLoud > SILENCE_AFTER_SPEECH_MS)
        )
          stop();
        else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    } catch {
      /* no silence detection: rely on tap-to-stop and the max length */
      setTimeout(() => stop(), MAX_MS);
    }
  }

  if (pending === 0) resolveDone(result);

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    void audioCtx?.close();
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    try {
      recognition?.stop();
    } catch {
      /* already stopped */
    }
  }

  return { stop, done };
}

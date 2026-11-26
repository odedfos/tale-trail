import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityBase, Selection } from '../content/types';
import { selectIds } from '../content/validate';
import { playFile, sfx, stopAudio } from '../lib/audio';
import { bestSpeechMatch, type WordResult } from '../lib/match';
import { shuffled } from '../lib/random';
import { MicError, recognitionSupported, recordingSupported, startCapture, type Capture } from '../lib/speech';
import { scoreFromItems } from '../state/progress';
import { store, useGameState } from '../state/store';
import { ActionBar, AudioButton, SeeInVideo, Stamp } from '../ui/common';
import type { ActivityProps } from './types';
import { Icon } from '../ui/icons';

type Config = ActivityBase & { sentences?: Selection; maxAttempts?: number };

type Mode = 'auto' | 'self-check';
type Phase = 'ready' | 'mic-intro' | 'recording' | 'thinking' | 'result';

interface Attempt {
  score: number;
  words?: WordResult[];
  heard?: string;
  recordingUrl?: string;
}

/** Repeat sentences from the video and get feedback (section 4.5). */
export function Pronunciation({ chapter, activity, setProgress, finish }: ActivityProps<Config>) {
  const settings = useGameState().settings;
  const sentences = useMemo(() => {
    const ids = selectIds(activity.sentences, chapter.sentences.map((s) => s.id));
    const list = ids.map((id) => chapter.sentences.find((s) => s.id === id)!);
    return activity.shuffle === true ? shuffled(list) : list;
  }, [chapter, activity]);
  const maxAttempts = activity.maxAttempts ?? 3;

  // FR-PR-6: detect at runtime; the learner can also choose self-check in settings.
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [micBlocked, setMicBlocked] = useState(!recordingSupported);
  const mode: Mode = settings.speechMode === 'auto' && recognitionSupported && !fallbackReason ? 'auto' : 'self-check';

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [credits, setCredits] = useState<number[]>([]);
  const capture = useRef<Capture | null>(null);
  const urls = useRef<string[]>([]);

  const s = sentences[index];
  useEffect(() => {
    setProgress(index, sentences.length);
  }, [index, sentences.length, setProgress]);
  useEffect(
    () => () => {
      capture.current?.stop();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  if (!s) return null;
  const last = attempts[attempts.length - 1];
  const best = attempts.reduce((m, a) => Math.max(m, a.score), 0);
  const attemptsLeft = maxAttempts - attempts.length;

  const record = async (skipIntro = false) => {
    stopAudio();
    if (!skipIntro && !settings.micIntroSeen && !micBlocked) {
      setPhase('mic-intro');
      return;
    }
    if (micBlocked) {
      // No microphone: say it aloud, then self-rate.
      setAttempts([...attempts, { score: 0 }]);
      setPhase('result');
      return;
    }
    try {
      setPhase('recording');
      const c = await startCapture({ recognise: mode === 'auto' });
      capture.current = c;
      const r = await c.done;
      capture.current = null;
      if (r.recordingUrl) urls.current.push(r.recordingUrl);
      if (mode === 'auto' && r.recognitionError) {
        setFallbackReason(
          r.recognitionError === 'network'
            ? 'Speech check needs the internet. Using self-check.'
            : 'Speech check is not working here. Using self-check.',
        );
      }
      if (mode === 'auto' && r.alternatives && !r.recognitionError) {
        const m = bestSpeechMatch(s.text, r.alternatives);
        (m.score >= 70 ? sfx.correct : sfx.wrong)();
        setAttempts([...attempts, { score: m.score, words: m.words, heard: m.heard, recordingUrl: r.recordingUrl }]);
      } else {
        setAttempts([...attempts, { score: 0, recordingUrl: r.recordingUrl }]);
      }
      setPhase('result');
    } catch (e) {
      capture.current = null;
      if (e instanceof MicError) {
        setMicBlocked(true);
        setFallbackReason(
          e.denied ? 'The microphone is blocked. Say the sentence out loud, then check yourself.' : 'No microphone found. Say it out loud, then check yourself.',
        );
      }
      setPhase('ready');
    }
  };

  const stop = () => {
    capture.current?.stop();
    setPhase('thinking');
  };

  const nextSentence = (credit: number) => {
    const all = [...credits, credit];
    setCredits(all);
    if (index + 1 >= sentences.length) {
      finish(scoreFromItems(all));
      return;
    }
    setIndex(index + 1);
    setAttempts([]);
    setPhase('ready');
  };

  const selfRate = (gotIt: boolean) => {
    if (gotIt) {
      sfx.correct();
      nextSentence(1);
    } else if (attemptsLeft > 0) setPhase('ready');
    else nextSentence(0);
  };

  if (phase === 'mic-intro') {
    return (
      <div className="game mic-intro">
        <div className="big-icon">
          <Icon name="mic" size={64} />
        </div>
        <h2>Let&apos;s use the microphone</h2>
        <p>The game listens when you tap the mic, so it can check how you say the sentence.</p>
        <p>Your voice is not saved. It is deleted when you leave this activity.</p>
        <p className="muted">
          In some browsers, the browser company&apos;s online service turns your speech into text. Ask a grown-up if you are not sure.
        </p>
        <ActionBar>
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              store.updateSettings({ micIntroSeen: true });
              setPhase('ready');
              void record(true);
            }}
          >
            OK, use the mic
          </button>
        </ActionBar>
      </div>
    );
  }

  const scored = mode === 'auto' && !micBlocked;

  return (
    <div className="game">
      <p className={`mode-badge ${scored ? 'auto' : 'self'}`} role="status">
        {scored ? 'Speech check is on' : 'Self-check: listen, then decide'}
      </p>
      {fallbackReason && <p className="notice">{fallbackReason}</p>}

      <div className="say-sentence torn-paper" aria-label="Sentence to say">
        {phase === 'result' && last?.words && last.heard
          ? last.words.map((w, i) => (
              <span key={i} className={w.ok ? 'say-word ok' : 'say-word miss'}>
                <span className="sr-only">{w.ok ? 'heard: ' : 'missed: '}</span>
                {w.word}
                <span className="say-mark">
                  <Icon name={w.ok ? 'check' : 'cross'} size={13} />
                </span>
              </span>
            ))
          : s.text}
        {phase === 'result' && scored && last?.heard && last.score >= 70 && <Stamp text={last.score >= 90 ? 'Super!' : 'Good!'} className="stamp-corner" />}
      </div>

      <div className="row-center spaced">
        <AudioButton key={s.id} chapter={chapter} item={s} big label="Listen" autoPlay={phase === 'ready' && attempts.length === 0} />
        {phase === 'result' && last?.recordingUrl && (
          <button type="button" className="btn-audio big mine" onClick={() => void playFile(last.recordingUrl!)} aria-label="Play my voice">
            <Icon name="voice" size={30} />
            <span className="btn-audio-label">My voice</span>
          </button>
        )}
      </div>

      {phase === 'result' && scored && last && (
        <p className="say-score" aria-live="polite">
          {last.heard ? (
            <>
              {last.score >= 90 ? 'Excellent!' : last.score >= 70 ? 'Good job!' : 'Keep trying!'} {last.score}%
              {attempts.length > 1 && <span className="muted"> (best {best}%)</span>}
              <span className="heard">I heard: “{last.heard}”</span>
            </>
          ) : (
            <>
              I didn&apos;t hear anything.
              <span className="heard">Speak a little louder, close to the microphone.</span>
            </>
          )}
        </p>
      )}

      {phase !== 'result' && (
        <div className="mic-area">
          {phase === 'recording' ? (
            <button type="button" className="mic recording" onClick={stop} aria-label="Stop recording">
              <Icon name="stop" size={38} />
            </button>
          ) : (
            <button type="button" className="mic" onClick={() => void record()} disabled={phase === 'thinking'} aria-label={micBlocked ? 'I said it' : 'Tap and say the sentence'}>
              <Icon name={micBlocked ? 'voice' : 'mic'} size={40} />
            </button>
          )}
          <p className="muted center">
            {phase === 'recording'
              ? 'Listening… tap to stop'
              : phase === 'thinking'
                ? 'Checking…'
                : micBlocked
                  ? 'Say it out loud, then tap'
                  : `Tap the mic and say it (${attemptsLeft} ${attemptsLeft === 1 ? 'try' : 'tries'} left)`}
          </p>
        </div>
      )}

      {phase === 'result' && <SeeInVideo chapter={chapter} clip={s.clip} />}

      <ActionBar>
        {phase === 'result' &&
          (scored ? (
            <>
              {attemptsLeft > 0 && best < 100 && (
                <button type="button" className="btn btn-secondary" onClick={() => setPhase('ready')}>
                  <Icon name="retry" size={20} /> Try again
                </button>
              )}
              <button type="button" className="btn btn-primary btn-grow" onClick={() => nextSentence(best / 100)}>
                Next
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => selfRate(false)}>
                {attemptsLeft > 0 ? (
                  <>
                    <Icon name="retry" size={20} /> Try again
                  </>
                ) : (
                  'Skip'
                )}
              </button>
              <button type="button" className="btn btn-primary btn-grow" onClick={() => selfRate(true)}>
                <Icon name="check" size={20} /> I got it
              </button>
            </>
          ))}
      </ActionBar>
    </div>
  );
}

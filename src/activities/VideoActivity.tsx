import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mediaUrl } from '../content/loader';
import type { ActivityBase, LoadedChapter } from '../content/types';
import { stopAudio } from '../lib/audio';
import { cueAt, parseVtt, type Cue } from '../lib/vtt';
import { YT_PLAYING, loadYouTube, type YTPlayer } from '../lib/youtube';
import { useGameState } from '../state/store';
import { ActionBar } from '../ui/common';
import type { ActivityProps } from './types';
import { Icon } from '../ui/icons';

type VideoConfig = ActivityBase & { minWatchedPct?: number; highlightWords?: boolean };

/** Common controls over an HTML5 video or a YouTube player. */
interface Engine {
  play(): void;
  pause(): void;
  seek(t: number): void;
  time(): number;
  isPlaying(): boolean;
  setRate(r: number): void;
}

const BUCKET = 0.5; // seconds per coverage bucket

/** Tracks which parts of the video were actually played (FR-VI-4). */
export class Coverage {
  private buckets: Uint8Array;
  private last: number | null = null;
  constructor(
    private start: number,
    length: number,
  ) {
    this.buckets = new Uint8Array(Math.max(1, Math.ceil(length / BUCKET)));
  }
  /** Feed the playhead while playing. Jumps (seeking, skipping) are not counted. */
  sample(t: number, maxStep = 1.2) {
    const last = this.last;
    this.last = t;
    if (last === null) return;
    const d = t - last;
    if (d <= 0 || d > maxStep) return;
    const a = Math.floor((last - this.start) / BUCKET);
    const b = Math.floor((t - this.start) / BUCKET);
    for (let i = Math.max(0, a); i <= Math.min(this.buckets.length - 1, b); i++) this.buckets[i] = 1;
  }
  /** Call when playback pauses or seeks so the next sample starts fresh. */
  reset() {
    this.last = null;
  }
  get pct(): number {
    let n = 0;
    for (const v of this.buckets) n += v;
    return Math.round((n / this.buckets.length) * 100);
  }
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Renders a cue with vocabulary highlighted; the word being spoken now gets the strongest mark (FR-VI-5). */
function CueText({ cue, chapter, time, highlight }: { cue: Cue; chapter: LoadedChapter; time: number; highlight: boolean }) {
  if (!highlight || chapter.words.length === 0) return <>{cue.text}</>;
  const words = [...chapter.words].sort((a, b) => b.text.length - a.text.length);
  const re = new RegExp(`\\b(${words.map((w) => escapeRe(w.text)).join('|')})\\b`, 'gi');
  const parts = cue.text.split(re);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return <span key={i}>{p}</span>;
        const w = words.find((x) => x.text.toLowerCase() === p.toLowerCase());
        const now = w?.clip && time >= w.clip[0] - 0.1 && time <= w.clip[1] + 0.2;
        return (
          <mark key={i} className={now ? 'vocab speaking' : 'vocab'}>
            {p}
          </mark>
        );
      })}
    </>
  );
}

export function VideoActivity({ chapter, activity, finish }: ActivityProps<VideoConfig>) {
  const settings = useGameState().settings;
  const v = chapter.video;
  const ytStart = v.youtube?.start ?? 0;
  const start = v.src ? 0 : ytStart;
  const length = v.youtube?.end !== undefined && !v.src ? v.youtube.end - ytStart : v.durationSec;
  const minPct = activity.minWatchedPct ?? 90;

  const coverage = useMemo(() => new Coverage(start, length), [start, length]);
  const engine = useRef<Engine | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const ytRef = useRef<HTMLDivElement>(null);

  const [time, setTime] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [watched, setWatched] = useState(0);
  const [rate, setRate] = useState(1);
  const [subs, setSubs] = useState(settings.subtitles);
  const [cues, setCues] = useState<Cue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const passed = watched >= minPct;

  // Subtitles
  useEffect(() => {
    if (!v.subtitles) return;
    let live = true;
    fetch(mediaUrl(chapter, v.subtitles))
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => live && setCues(parseVtt(t)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [chapter, v.subtitles]);

  // HTML5 engine
  useEffect(() => {
    const el = videoRef.current;
    if (!v.src || !el) return;
    stopAudio();
    engine.current = {
      play: () => void el.play().catch(() => setError('Tap play to start the video.')),
      pause: () => el.pause(),
      seek: (t) => (el.currentTime = t),
      time: () => el.currentTime,
      isPlaying: () => !el.paused && !el.ended,
      setRate: (r) => (el.playbackRate = r),
    };
    const onEnd = () => setEnded(true);
    const onErr = () => setError('The video could not be loaded. Check your connection and try again.');
    el.addEventListener('ended', onEnd);
    el.addEventListener('error', onErr);
    el.addEventListener('seeking', coverage.reset.bind(coverage));
    return () => {
      el.removeEventListener('ended', onEnd);
      el.removeEventListener('error', onErr);
      el.pause();
    };
  }, [v.src, coverage]);

  // YouTube engine
  useEffect(() => {
    if (v.src || !v.youtube || !ytRef.current) return;
    let player: YTPlayer | null = null;
    let live = true;
    const host = document.createElement('div');
    ytRef.current.appendChild(host);
    loadYouTube()
      .then((YT) => {
        if (!live) return;
        player = new YT.Player(host, {
          videoId: v.youtube!.id,
          playerVars: {
            start: ytStart,
            ...(v.youtube!.end !== undefined ? { end: v.youtube!.end } : {}),
            controls: 0,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            cc_load_policy: 0,
            disablekb: 1,
          },
          events: {
            onReady: () => {
              const p = player!;
              engine.current = {
                play: () => p.playVideo(),
                pause: () => p.pauseVideo(),
                seek: (t) => p.seekTo(t, true),
                time: () => p.getCurrentTime(),
                isPlaying: () => p.getPlayerState() === YT_PLAYING,
                setRate: (r) => p.setPlaybackRate(r),
              };
            },
            onStateChange: (e) => e.data === 0 && setEnded(true),
          },
        });
      })
      .catch(() => setError('The video player could not be loaded. Check your connection.'));
    return () => {
      live = false;
      player?.destroy();
      host.remove();
    };
  }, [v.src, v.youtube, ytStart]);

  // Poll the playhead for subtitles and coverage.
  useEffect(() => {
    const id = window.setInterval(() => {
      const e = engine.current;
      if (!e) return;
      const t = e.time();
      const p = e.isPlaying();
      setTime(t);
      setPlaying(p);
      if (p) coverage.sample(t, 1.2 * rate);
      else coverage.reset();
      setWatched(coverage.pct);
    }, 200);
    return () => clearInterval(id);
  }, [coverage, rate]);

  // Finish automatically at the end once enough was watched.
  useEffect(() => {
    if (ended && passed) finish(100);
  }, [ended, passed, finish]);

  const toggle = useCallback(() => {
    const e = engine.current;
    if (!e) return;
    setError(null);
    setEnded(false);
    if (e.isPlaying()) e.pause();
    else e.play();
  }, []);

  const back5 = () => {
    const e = engine.current;
    if (!e) return;
    coverage.reset();
    e.seek(Math.max(start, e.time() - 5));
  };

  const toggleRate = () => {
    const r = rate === 1 ? 0.75 : 1;
    setRate(r);
    engine.current?.setRate(r);
  };

  const fullscreen = () => {
    const wrap = wrapRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    const vid = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (wrap?.requestFullscreen) return void wrap.requestFullscreen().catch(() => undefined);
    if (wrap?.webkitRequestFullscreen) return wrap.webkitRequestFullscreen();
    // iPhone Safari: only the native player can go full screen; use native subtitles there.
    if (vid?.webkitEnterFullscreen) {
      if (vid.textTracks[0]) vid.textTracks[0].mode = subs ? 'showing' : 'hidden';
      vid.webkitEnterFullscreen();
    }
  };

  const cue = subs ? cueAt(cues, time) : undefined;

  return (
    <div className="video-activity">
      <div className="video-wrap" ref={wrapRef}>
        {v.src ? (
          <video
            ref={videoRef}
            className="video"
            src={mediaUrl(chapter, v.src)}
            poster={v.poster ? mediaUrl(chapter, v.poster) : undefined}
            playsInline
            preload="metadata"
            onClick={toggle}
            aria-label={`Video: ${chapter.title}`}
          >
            {v.subtitles && <track kind="subtitles" srcLang="en" label="English" src={mediaUrl(chapter, v.subtitles)} />}
          </video>
        ) : (
          <div className="video yt" ref={ytRef} />
        )}
        {cue && (
          <div className="subtitle" aria-live="off">
            <CueText cue={cue} chapter={chapter} time={time} highlight={activity.highlightWords !== false} />
          </div>
        )}
        {!playing && !error && (
          <button type="button" className="video-big-play" onClick={toggle} aria-label="Play video">
            <Icon name="play" size={34} />
          </button>
        )}
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <div className="video-controls" role="toolbar" aria-label="Video controls">
        <button type="button" className="ctrl" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <button type="button" className="ctrl" onClick={back5} aria-label="Replay last 5 seconds">
          <Icon name="replay5" /> 5s
        </button>
        <button type="button" className="ctrl" onClick={toggleRate} aria-label={`Speed ${rate === 1 ? 'normal' : 'slow'}, tap to change`}>
          {rate === 1 ? '1×' : '0.75×'}
        </button>
        <button type="button" className={`ctrl ${subs ? 'on' : ''}`} onClick={() => setSubs(!subs)} aria-pressed={subs} aria-label="Subtitles">
          <Icon name="cc" />
        </button>
        <button type="button" className="ctrl" onClick={fullscreen} aria-label="Full screen">
          <Icon name="expand" />
        </button>
      </div>
      <div className="watch-meter">
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.min(100, watched)}%` }} />
          <div className="progress-goal" style={{ left: `${minPct}%` }} aria-hidden="true" />
        </div>
        <span className="muted">{passed ? 'Watched! Tap Done.' : `Watched ${watched}% – watch to ${minPct}%`}</span>
      </div>
      <ActionBar>
        <button type="button" className="btn btn-primary btn-block" disabled={!passed} onClick={() => finish(100)}>
          {passed ? 'Done' : 'Watch the video'}
        </button>
      </ActionBar>
    </div>
  );
}

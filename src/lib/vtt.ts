// Minimal WebVTT parser for the subtitle overlay (FR-VI-2, FR-VI-5).

export interface Cue {
  start: number;
  end: number;
  text: string;
}

function toSeconds(ts: string): number {
  const parts = ts.trim().split(':').map(Number);
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function parseVtt(src: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = src.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim() !== '');
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->');
    const end = b.trim().split(/\s+/)[0];
    const text = lines
      .slice(i + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '');
    cues.push({ start: toSeconds(a), end: toSeconds(end), text });
  }
  return cues;
}

export function cueAt(cues: Cue[], t: number): Cue | undefined {
  return cues.find((c) => t >= c.start && t < c.end);
}

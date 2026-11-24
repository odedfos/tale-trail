// Generates the placeholder media for the sample chapters: a slide-show video
// (H.264, 480p, silent), a WebP poster and WebVTT subtitles, from the scene
// list below. Real chapters use real videos; this only exists so the sample
// content is playable end to end.
//
// Needs ffmpeg and Playwright's Chromium. Run: node scripts/make-sample-media.mjs

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const SCENE_SEC = 6;
const W = 854;
const H = 480;

const chapters = [
  {
    dir: 'public/content/ch01-at-the-cafe',
    title: 'At the Café',
    colors: ['#ffe8c7', '#dde9ff', '#ffe1dc', '#ffe3ef', '#fff1c2', '#d9f1ff', '#e6f4d8', '#ffe8c7'],
    scenes: [
      { text: 'Hello! Welcome to the café.', card: '☕ Café' },
      { text: 'Here is the menu.', image: 'menu' },
      { text: 'Can I have a coffee, please?', image: 'coffee' },
      { text: 'I would like a piece of cake.', image: 'cake' },
      { text: 'How much is the juice?', image: 'juice' },
      { text: 'A glass of water, please.', image: 'water' },
      { text: 'The sandwich is very good.', image: 'sandwich' },
      { text: 'Thank you very much. Goodbye!', card: 'Goodbye!' },
    ],
  },
  {
    dir: 'public/content/ch02-at-the-park',
    title: 'At the Park',
    colors: ['#dff3dc', '#dcefff', '#fff0dc', '#ffe1e3', '#e4ebff', '#dcf3ff', '#e9f5df', '#dff3dc'],
    scenes: [
      { text: "Let's go to the park!", card: '🌳 Park' },
      { text: 'Look at the big tree.', image: 'tree' },
      { text: 'The dog is happy.', image: 'dog' },
      { text: 'I can catch the ball.', image: 'ball' },
      { text: 'I can ride my bike.', image: 'bike' },
      { text: "Let's fly a kite!", image: 'kite' },
      { text: "Let's sit on the bench.", image: 'bench' },
      { text: 'See you soon!', card: 'See you soon!' },
    ],
  },
];

function frameHtml(ch, scene, color) {
  const body = scene.image
    ? readFileSync(join(ch.dir, 'images', `${scene.image}.svg`), 'utf8').replace('<svg ', '<svg width="300" height="300" ')
    : `<div class="card">${scene.card}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
    body{background:${color};font-family:'DejaVu Sans',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center}
    .title{position:absolute;top:18px;left:24px;font-size:22px;font-weight:700;color:#1b2440;opacity:.6}
    .card{font-size:84px;font-weight:800;color:#2459c8}
    .stage{margin-bottom:70px}
    svg{filter:drop-shadow(0 8px 16px rgba(0,0,0,.15))}
  </style></head><body><div class="title">Tale Trail · ${ch.title}</div><div class="stage">${body}</div></body></html>`;
}

function ts(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(3).padStart(6, '0');
  return `00:${String(m).padStart(2, '0')}:${s}`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });

for (const ch of chapters) {
  const tmp = mkdtempSync(join(tmpdir(), 'tt-media-'));
  try {
    const list = [];
    for (const [i, scene] of ch.scenes.entries()) {
      await page.setContent(frameHtml(ch, scene, ch.colors[i % ch.colors.length]));
      const png = join(tmp, `scene${i}.png`);
      await page.screenshot({ path: png });
      list.push(`file '${png}'`, `duration ${SCENE_SEC}`);
    }
    // The concat demuxer needs the last file repeated to honour its duration.
    list.push(list[list.length - 2]);
    writeFileSync(join(tmp, 'list.txt'), list.join('\n'));

    const total = ch.scenes.length * SCENE_SEC;
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(tmp, 'list.txt'),
      '-t', String(total), '-vf', 'fps=24,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28',
      '-g', '24', '-movflags', '+faststart', '-an', join(ch.dir, 'video.mp4'),
    ]);
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', join(tmp, 'scene1.png'), '-vf', 'scale=640:-2', '-c:v', 'libwebp', '-quality', '80',
      join(ch.dir, 'poster.webp'),
    ]);

    const vtt = ['WEBVTT', ''];
    ch.scenes.forEach((s, i) => {
      const start = i * SCENE_SEC + 0.5;
      vtt.push(String(i + 1), `${ts(start)} --> ${ts(start + SCENE_SEC - 1)}`, s.text, '');
    });
    writeFileSync(join(ch.dir, 'subtitles.vtt'), vtt.join('\n'));
    console.log(`${ch.dir}: ${total}s video, poster, subtitles`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

await browser.close();

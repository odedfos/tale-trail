# Tale Trail

A static, mobile-first web game that teaches English to children aged 9–12. Each
chapter starts with a short video, and the activities that follow use that video's
words and sentences: word games, sentence building and pronunciation practice.

The look is a "sticker scrapbook": a kraft-paper board with taped polaroids, paper
tags and rubber stamps. Chapters are photos on a marker trail, and a right answer
gets a stamp.

There is no backend and no login. Progress is saved in the browser (localStorage)
and can be exported and imported as a file.

## Quick start

```bash
npm install
```

```bash
npm run dev
```

Open the printed URL on your phone (same Wi-Fi, `npm run dev -- --host`) or in a desktop browser.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with content validation in the browser |
| `npm run build` | Typecheck and build the static site into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Unit tests (scoring, unlock rules, state migration, answer matching) |
| `npm run validate-content` | Check every chapter file and its media (runs in CI) |
| `npm run ci` | Everything CI runs |

`dist/` is plain HTML/JS/CSS + media. Upload it to any static host (GitHub Pages,
Netlify, Cloudflare Pages). Routing uses the URL hash, so no server rewrites are needed.

## Project layout

```
public/content/            course content (served as-is)
  course.json              chapter order, star thresholds, features
  ch01-at-the-cafe/        one folder per chapter: chapter.json + media
src/
  content/                 content types, loader, validator (shared with CI)
  state/                   saved-state schema + migrations, progress rules, store
  activities/              activity plug-ins and the registry
    vocab/                 the five vocabulary games
  screens/                 home, chapter, activity shell, complete, settings, intro
  lib/                     audio, speech capture, answer matching, WebVTT, YouTube
  ui/                      shared components and dialogs
scripts/
  validate-content.ts      CI content check
  make-sample-images.mjs   redraws the sample word pictures and chapter covers
  make-sample-media.mjs    regenerates the placeholder sample videos
```

## Writing a chapter

1. Create `public/content/<chapter-id>/` with `chapter.json`, the video, subtitles and images.
2. Add `{ "id": "<chapter-id>", "title": "…", "cover": "cover.svg" }` to `chapters` in
   `public/content/course.json`. `cover` (optional) is the picture on the home trail.
3. Run `npm run validate-content`.

Chapter and activity ids are stable keys for saved progress. Never rename or reuse them.

### chapter.json

```json
{
  "id": "ch01-at-the-cafe",
  "title": "At the Café",
  "level": "A1",
  "video": { "src": "video.mp4", "subtitles": "subtitles.vtt", "poster": "poster.webp", "durationSec": 95 },
  "words": [
    { "id": "coffee", "text": "coffee", "image": "images/coffee.webp", "audio": "audio/coffee.mp3", "clip": [12.4, 13.1] }
  ],
  "sentences": [
    { "id": "s1", "text": "Can I have a coffee, please?", "clip": [12.0, 14.2], "acceptedOrders": ["Please, can I have a coffee?"] }
  ],
  "activities": [
    { "id": "video", "type": "video", "required": true }
  ]
}
```

**video**: `src` is a bundled MP4 (preferred). For a public video that cannot be bundled,
use `"youtube": { "id": "…", "start": 30, "end": 120 }` instead. `hasSpeech: false` marks a
video without spoken audio, so clips are used only for "see it in the video" and audio falls
back to recordings or text-to-speech.

**words**: `text` is required; `image`, `audio`, `clip` (`[start, end]` seconds in the video),
`example` (a sentence for fill-the-gap) and `distractors` (specific wrong answers) are optional.

**sentences**: `text` is required; `clip`, `audio` and `acceptedOrders` (other word orders that
count as correct in sentence building) are optional.

Audio for a word or sentence is chosen in this order: `audio` file → video `clip` → browser text-to-speech.

### Activities

Every activity has `id`, `type`, `required` (default `true`), `passPct` (default 70),
`shuffle` (default `true`), and optional `title`, `instruction` and `instructionAudio`.
Activities open in list order; optional ones never block the chapter.

| type | Extra options |
| --- | --- |
| `video` | `minWatchedPct` (default 90), `highlightWords` (default `true`) |
| `picture-match` | `words` (`"all"` or ids), `options` (default 4) |
| `listen-pick` | `words`, `options` (default 4), `show` (`"pictures"` or `"words"`) |
| `memory-pairs` | `words`, `maxPairs` (default 6) |
| `spell-it` | `words`, `showPicture` (default `true`) |
| `fill-gap` | `words`, `options` (default 3) |
| `sentence-builder` | `sentences`, `distractors` (extra tiles, default 0), `hintCost` (default 0.25) |
| `pronunciation` | `sentences`, `maxAttempts` (default 3) |

Unknown types are skipped with a warning, so content can ship ahead of code.

## Adding an activity type

1. Write a component that takes `ActivityProps` (`src/activities/types.ts`). It reads its own
   block of the chapter JSON, calls `setProgress(done, total)` for the progress bar and
   `finish(score)` with a 0–100 score. The shared shell handles the instruction, progress bar,
   mute button, leave confirmation, saving and the result screen.
2. Register it in `src/activities/index.ts`.
3. Add its name to `KNOWN_ACTIVITY_TYPES` in `src/content/validate.ts`.

## Scoring and progress

- Activity score = share of items right on the first try. Wrong vocabulary items come back at
  the end of the round until answered right, but only the first try counts.
- Stars: 1 at the pass threshold, 2 at 85%, 3 at 95% (configurable in `course.json`).
  Chapter stars = average of required activities' stars, rounded down.
- Replays keep the best score. A passed activity never becomes un-passed.
- State lives under the `englishGame.v1` localStorage key with a `schemaVersion`. To change its
  shape, add a migration in `src/state/schema.ts` and bump `CURRENT_SCHEMA_VERSION`.
  Unreadable state is backed up under `englishGame.v1.backup-<time>` before starting fresh.

## Decisions taken where the requirements left room

- **Sentence-building hints**: the sentence audio is the prompt, so replaying it is free.
  "Show the next word" costs 25% of that item's credit (`hintCost`).
- **Sentence tiles** show words without punctuation; the first word is lowercased (except
  "I") so capitals don't give the answer away.
- **Memory pairs score**: 100% when finished within 1.5 turns per pair, then proportional.
- **Self-check pronunciation** (no speech recognition, or chosen in settings): "I got it"
  gives full credit. If the microphone is blocked, the learner says the sentence aloud and
  rates themselves.
- **Continue** on the result screen goes to the next open activity in list order, extras
  included. Continue on the home screen opens the next unfinished required activity.
- **Fonts**: Patrick Hand for headings and feedback, Lexend for everything a learner
  reads closely (instructions, answer choices, tiles); Lexend was designed for easier
  reading. Both are bundled with the app rather than loaded from Google, so no request
  leaves the device (NF-4, NF-9).
- **Streak** is on (`features.streak` in `course.json` turns it off); this is still an
  open question in the requirements.

## Sample content

The two sample chapters use placeholder slide-show videos without speech
(`hasSpeech: false`), generated by `node scripts/make-sample-media.mjs` (needs ffmpeg
and Playwright's Chromium). Their word pictures and covers come from
`node scripts/make-sample-images.mjs`. Word and sentence audio therefore comes from the browser's
text-to-speech. Replace them with real videos, subtitles and images.

## Before each release (NF-13)

Test on a real iPhone (Safari) and Android phone (Chrome):

- Video plays inline, subtitles toggle, full screen works, skipping ahead does not count as watched.
- "Say it": the mic explanation appears once, then the browser prompt; recognition marks words
  green/red; on a browser without recognition (Firefox) self-check mode is shown.
- Audio plays for words and sentences; sound effects respect the mute button.
- Export a progress file, reset, import it back.
- Private browsing shows the "progress will not be saved" notice.

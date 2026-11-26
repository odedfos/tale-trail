// Validates every content file and checks that referenced media exists.
// Runs in CI and fails the build on broken chapter files (NF-14).
//
//   npm run validate-content [-- path/to/content]

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { validateChapter, validateCourse, type Issue } from '../src/content/validate';
import type { Course } from '../src/content/types';

const root = resolve(process.argv[2] ?? 'public/content');
const issues: Issue[] = [];
const MAX_IMAGE_KB = 150;

function readJson(path: string, where: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    issues.push({ level: 'error', where, message: `cannot read JSON: ${(e as Error).message}` });
    return undefined;
  }
}

const course = readJson(join(root, 'course.json'), 'course.json');
if (course !== undefined) {
  issues.push(...validateCourse(course));
  const chapters = Array.isArray((course as Course).chapters) ? (course as Course).chapters : [];
  for (const ref of chapters) {
    if (!ref || typeof ref.id !== 'string') continue;
    const dir = join(root, ref.path ?? ref.id);
    const file = join(dir, 'chapter.json');
    if (!existsSync(file)) {
      issues.push({ level: 'error', where: `${ref.id}/chapter.json`, message: 'file is missing' });
      continue;
    }
    const chapter = readJson(file, `${ref.id}/chapter.json`);
    if (chapter === undefined) continue;
    const { issues: chIssues, media } = validateChapter(chapter, ref.id);
    issues.push(...chIssues);
    if (typeof ref.cover === 'string') media.push(ref.cover);
    for (const m of media) {
      if (/^(https?:)?\/\//.test(m)) continue;
      const p = join(dir, m);
      if (!existsSync(p)) issues.push({ level: 'error', where: `${ref.id}/${m}`, message: 'media file is missing' });
      else if (/\.(png|jpe?g|webp|svg)$/i.test(m) && statSync(p).size > MAX_IMAGE_KB * 1024)
        issues.push({ level: 'warning', where: `${ref.id}/${m}`, message: `image is over ${MAX_IMAGE_KB} KB (NF-7 targets ~100 KB)` });
    }
  }
  // Chapter folders that the course does not list are probably a mistake.
  const listed = new Set(chapters.map((c) => c?.path ?? c?.id));
  for (const name of readdirSync(root)) {
    if (statSync(join(root, name)).isDirectory() && !listed.has(name))
      issues.push({ level: 'warning', where: name, message: 'folder is not listed in course.json' });
  }
}

const errors = issues.filter((i) => i.level === 'error');
for (const i of issues) console.log(`${i.level === 'error' ? '✖' : '⚠'} ${i.where}: ${i.message}`);
console.log(`\nContent check: ${errors.length} error(s), ${issues.length - errors.length} warning(s).`);
process.exit(errors.length > 0 ? 1 : 0);

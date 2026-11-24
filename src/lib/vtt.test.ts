import { describe, expect, it } from 'vitest';
import { cueAt, parseVtt } from './vtt';

describe('parseVtt', () => {
  it('parses cues with and without hours and ids', () => {
    const cues = parseVtt('WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.500 align:center\nHello <b>there</b>!\n\n00:04.000 --> 00:06.000\nLine one\nLine two\n');
    expect(cues).toEqual([
      { start: 1, end: 3.5, text: 'Hello there!' },
      { start: 4, end: 6, text: 'Line one\nLine two' },
    ]);
    expect(cueAt(cues, 2)?.text).toBe('Hello there!');
    expect(cueAt(cues, 3.7)).toBeUndefined();
  });
});

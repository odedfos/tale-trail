import { useState } from 'react';
import { navigate, paths } from '../router';
import { store } from '../state/store';
import { Tape } from '../ui/common';
import { useCourse } from '../ui/content';
import { Icon } from '../ui/icons';

const SLIDES = [
  { icon: 'film', title: 'Welcome to Tale Trail!', text: 'Watch short videos and learn English words.' },
  { icon: 'puzzle', title: 'Play and practise', text: 'Play word games, build sentences, and say them out loud.' },
  { icon: 'pencil', title: 'Fill your scrapbook', text: 'Finish a chapter to stamp it and open the next page.' },
];

/** First launch: 2–3 intro screens, then chapter 1. */
export function Intro() {
  const course = useCourse();
  const [i, setI] = useState(0);
  const slide = SLIDES[i];
  const last = i === SLIDES.length - 1;
  const done = () => {
    store.commit({ ...store.get(), introSeen: true });
    navigate(paths.chapter(course.chapters[0].id), { replace: true });
  };
  return (
    <div className="screen intro">
      <button type="button" className="btn-link skip" onClick={done}>
        Skip
      </button>
      <main className="center" aria-live="polite">
        <div className="intro-card notebook" key={i}>
          <Tape color={(['teal', 'sun', 'tomato'] as const)[i]} className="tape-top" />
          <div className="intro-icon">
            <Icon name={slide.icon} size={64} />
          </div>
          <h1>{slide.title}</h1>
          <p className="intro-text">{slide.text}</p>
        </div>
        <div className="dots" aria-label={`Page ${i + 1} of ${SLIDES.length}`}>
          {SLIDES.map((_, k) => (
            <span key={k} className={k === i ? 'dot on' : 'dot'} />
          ))}
        </div>
      </main>
      <div className="action-bar">
        <button type="button" className="btn btn-primary btn-block btn-big" onClick={() => (last ? done() : setI(i + 1))}>
          {last ? "Let's go!" : 'Next'}
        </button>
      </div>
    </div>
  );
}

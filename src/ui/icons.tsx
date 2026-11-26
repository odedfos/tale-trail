// Pen-style line icons used across the app (replacing emoji, which render
// differently on every device).

const PATHS: Record<string, string> = {
  back: 'M15 5l-7 7 7 7',
  sound: 'M4 9v6h4l5 4V5L8 9z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12',
  mute: 'M4 9v6h4l5 4V5L8 9z M17 9.5l5 5 M22 9.5l-5 5',
  speaker: 'M4 9v6h4l5 4V5L8 9z M16.5 8.5a5 5 0 0 1 0 7',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5v14 M16 5v14',
  replay5: 'M4 12a8 8 0 1 0 2.4-5.7 M4 4v4h4',
  film: 'M3 5h18v14H3z M10 9.5v5l4.5-2.5z',
  image: 'M4 5h16v14H4z M4 16l5-5 4 4 2-2 5 5 M15.5 9.5a1.5 1.5 0 1 0 0-.1',
  ear: 'M7 15a5 5 0 1 1 9.5-2.2c0 2.2-2.5 2.7-2.5 5a2.3 2.3 0 0 1-4.3 1 M10 12.5a2 2 0 1 1 3.5 1.2',
  cards: 'M4 7h9v13H4z M9 4h11v13',
  letters: 'M4 18l4-12 4 12 M5.5 14h5 M15 6h3.5a3 3 0 0 1 0 6H15z M15 12h4a3 3 0 0 1 0 6h-4z',
  puzzle: 'M5 5h5a2 2 0 1 1 4 0h5v5a2 2 0 1 0 0 4v5h-5a2 2 0 1 0-4 0H5v-5a2 2 0 1 1 0-4z',
  blocks: 'M3 14h8v6H3z M13 14h8v6h-8z M8 7h8v6H8z',
  mic: 'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v3 M8.5 21h7',
  stop: 'M7 7h10v10H7z',
  retry: 'M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M6 6l12 12M18 6L6 18',
  bulb: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  lock: 'M5 11h14v10H5z M8 11V8a4 4 0 0 1 8 0v3',
  gear: 'M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 1 0 0-6.4 M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.3 5.3l2.1 2.1 M16.6 16.6l2.1 2.1 M5.3 18.7l2.1-2.1 M16.6 7.4l2.1-2.1',
  cc: 'M3 6h18v12H3z M10.5 10.2a2.2 2.2 0 1 0 0 3.6 M17 10.2a2.2 2.2 0 1 0 0 3.6',
  expand: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  voice: 'M3 12h2 M7 8v8 M11 5v14 M15 9v6 M19 11v2',
  download: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  upload: 'M12 20V9 M7 14l5-5 5 5 M5 4h14',
  pencil: 'M4 20l4-1 11-11-3-3L5 16z M14 7l3 3',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, label, className = '' }: { name: IconName | string; size?: number; label?: string; className?: string }) {
  const d = PATHS[name] ?? PATHS.image;
  const filled = name === 'play';
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={d} />
    </svg>
  );
}

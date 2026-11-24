/** Fisher–Yates shuffle returning a new array. */
export function shuffled<T>(items: readonly T[], rnd: () => number = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Shuffles, but never returns the original order when it can avoid it (for tiles). */
export function scrambled<T>(items: readonly T[], same: (a: T[], b: readonly T[]) => boolean, rnd: () => number = Math.random): T[] {
  if (items.length < 2) return items.slice();
  let a = shuffled(items, rnd);
  for (let i = 0; i < 10 && same(a, items); i++) a = shuffled(items, rnd);
  return a;
}

export function pickDistinct<T>(items: readonly T[], n: number, rnd: () => number = Math.random): T[] {
  return shuffled(items, rnd).slice(0, Math.max(0, n));
}

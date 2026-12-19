import type { Lang } from './content';
import { isSaid } from './words';

/** Each hooked word renews this, so a long phrase does not expire halfway. */
const KEEP_MS = 5000;
/** One recogniser result: its alternatives as tokens, and how many leading tokens are already spent. */
type Heard = { readonly alts: readonly (readonly string[])[]; readonly used: number; readonly at: number };
export type Hearing = Readonly<Record<number, Heard>>;
export const SILENCE: Hearing = {};

/** Interim results are revised in place, so each update replaces the previous one. */
export const hear = (h: Hearing, index: number, alts: Heard['alts'], now: number): Hearing => ({ ...h, [index]: { alts, used: h[index]?.used ?? 0, at: now } });

/** Marks everything heard so far as spent, e.g. the app's own voice. */
export const discard = (h: Hearing): Hearing =>
  Object.fromEntries(Object.entries(h).map(([i, x]) => [i, { ...x, used: Math.max(x.used, x.alts[0]?.length ?? 0) }]));

/** Spends words up to the expected one. Later words stay queued, so a whole phrase can be said at once. */
export function take(h: Hearing, expected: string, lang: Lang, now: number): Hearing | null {
  for (const i of Object.keys(h).map(Number).sort((a, b) => a - b)) {
    const x = h[i]!;
    if (now - x.at > KEEP_MS) continue;
    const found = x.alts.map((a) => a.findIndex((word, k) => k >= x.used && isSaid([word], expected, lang))).filter((k) => k >= 0);
    if (!found.length) continue;
    const later = Object.fromEntries(Object.entries(h).filter(([j]) => Number(j) > i).map(([j, y]) => [j, { ...y, at: now }]));
    return { ...later, [i]: { ...x, used: Math.min(...found) + 1, at: now } };
  }
  return null;
}

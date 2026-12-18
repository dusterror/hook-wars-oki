import { LESSONS, NAMES, PHRASES, type Lang, type Level } from './content';

export type Kind = 'learn' | 'listen' | 'translate' | 'fill' | 'build' | 'dictate';
/** `word` is the picture id; `answer` is what has to be hooked, in order. */
export type Task = { readonly kind: Kind; readonly word: string; readonly answer: readonly string[]; readonly retry: boolean };
export type Course = { readonly lang: Lang; readonly level: Level; readonly lesson: number; readonly canHear: boolean };
export type Option = { readonly text: string; readonly art: string | null };
export const MAX_ITEMS = 6;

type Step = readonly [Kind, 0 | 1 | 2];
const PLANS: readonly [readonly Step[], readonly Step[], readonly Step[]] = [
  // Beginner: meet every word, then recall it.
  [['learn', 0], ['learn', 1], ['listen', 0], ['translate', 1], ['learn', 2], ['fill', 0], ['listen', 2], ['build', 1], ['translate', 2], ['build', 0]],
  // Intermediate: no introductions, longer phrases, one extra word on the bank.
  [['translate', 0], ['listen', 1], ['translate', 2], ['fill', 0], ['build', 1], ['listen', 0], ['fill', 2], ['build', 0], ['translate', 1], ['build', 2]],
  // Advanced: long phrases, some of them by ear.
  [['listen', 0], ['fill', 1], ['build', 2], ['translate', 0], ['dictate', 1], ['fill', 2], ['build', 0], ['dictate', 2], ['fill', 0], ['build', 1]],
];

export const lessonWords = (lesson: number) => LESSONS[lesson % LESSONS.length]!;
export const nameOf = (word: string, lang: Lang): string => NAMES[word]![lang];
export const phraseOf = (word: string, c: Course): readonly string[] => PHRASES[word]![c.level][c.lang].split(' ');
export const isPhrase = (k: Kind): boolean => k === 'build' || k === 'dictate';
/** Text boards instead of pictures, so the word has to be read. */
export const usesSigns = (k: Kind): boolean => k === 'translate' || k === 'fill' || isPhrase(k);

const SILENT: Partial<Record<Kind, Kind>> = { listen: 'translate', dictate: 'build' };
export function lessonTasks(c: Course): readonly Task[] {
  const words = lessonWords(c.lesson);
  return PLANS[c.level].map(([planned, i]) => {
    const kind = c.canHear ? planned : (SILENT[planned] ?? planned);
    const word = words[i];
    return { kind, word, answer: isPhrase(kind) ? phraseOf(word, c) : [nameOf(word, c.lang)], retry: false };
  });
}

const shuffle = <T>(xs: readonly T[], rng: () => number): readonly T[] => xs.map((x) => ({ x, k: rng() })).sort((p, q) => p.k - q.k).map((p) => p.x);

/** Items on the far bank: the answer plus distractors. */
export function options(t: Task, c: Course, rng: () => number): readonly Option[] {
  if (isPhrase(t.kind)) {
    const extra = LESSONS.flat().flatMap((w) => phraseOf(w, c)).filter((w) => !t.answer.includes(w));
    const decoys = c.level > 0 && t.answer.length < MAX_ITEMS ? shuffle(extra, rng).slice(0, 1) : [];
    return shuffle([...t.answer, ...decoys], rng).map((text) => ({ text, art: null }));
  }
  const same = lessonWords(c.lesson).filter((w) => w !== t.word);
  const other = shuffle(LESSONS.flat().filter((w) => w !== t.word && !same.includes(w)), rng).slice(0, 1);
  return shuffle([t.word, ...same, ...other], rng).map((w) => ({ text: nameOf(w, c.lang), art: w }));
}

import { hasArt, LESSONS, LESSONS_PER_LEVEL, LEVELS, WORDS, wordsOf, type Lang, type Level } from './content';

export type Kind = 'learn' | 'listen' | 'translate' | 'fill' | 'build' | 'dictate';
/** `word` is the dictionary id; `answer` is what has to be hooked, in order. */
export type Task = { readonly kind: Kind; readonly word: string; readonly answer: readonly string[]; readonly retry: boolean };
export type Course = { readonly lang: Lang; readonly level: Level; readonly lesson: number; readonly canHear: boolean };
export type Option = { readonly text: string; readonly art: string | null };
export const MAX_ITEMS = 6;

type Step = readonly [Kind, 0 | 1 | 2];
/** Every level introduces its words, then asks for more: recall, longer phrases, phrases by ear. */
const PLANS: readonly [readonly Step[], readonly Step[], readonly Step[]] = [
  [['learn', 0], ['learn', 1], ['listen', 0], ['translate', 1], ['learn', 2], ['fill', 0], ['listen', 2], ['build', 1], ['translate', 2], ['build', 0]],
  [['learn', 0], ['learn', 1], ['translate', 0], ['listen', 1], ['learn', 2], ['fill', 0], ['build', 1], ['translate', 2], ['build', 0], ['build', 2]],
  [['learn', 0], ['learn', 1], ['fill', 0], ['translate', 1], ['learn', 2], ['build', 0], ['fill', 2], ['dictate', 1], ['build', 2], ['dictate', 0]],
];

export const lessonOf = (c: Course) => LESSONS[c.level][c.lesson % LESSONS_PER_LEVEL]!;
export const lessonWords = (c: Course) => lessonOf(c).words;
export const nameOf = (word: string, lang: Lang): string => WORDS[word]!.name[lang];
export const phraseOf = (word: string, lang: Lang): readonly string[] => WORDS[word]!.phrase[lang].split(' ');
export const isPhrase = (k: Kind): boolean => k === 'build' || k === 'dictate';
/** Text boards instead of pictures: the word has to be read, or cannot be drawn. */
export const usesSigns = (t: Task): boolean => t.kind === 'translate' || t.kind === 'fill' || isPhrase(t.kind) || !hasArt(t.word);

export const isLastInLevel = (c: Course): boolean => c.lesson >= LESSONS_PER_LEVEL - 1;
/** The next lesson; after the last one the learner moves up a level, and the top level starts over. */
export function nextCourse(c: Course): Course {
  if (!isLastInLevel(c)) return { ...c, lesson: c.lesson + 1 };
  return { ...c, lesson: 0, level: LEVELS[c.level + 1] ?? c.level };
}

const SILENT: Partial<Record<Kind, Kind>> = { listen: 'translate', dictate: 'build' };
export function lessonTasks(c: Course): readonly Task[] {
  const words = lessonWords(c);
  return PLANS[c.level].map(([planned, i]) => {
    const kind = c.canHear ? planned : (SILENT[planned] ?? planned);
    const word = words[i];
    return { kind, word, answer: isPhrase(kind) ? phraseOf(word, c.lang) : [nameOf(word, c.lang)], retry: false };
  });
}

const shuffle = <T>(xs: readonly T[], rng: () => number): readonly T[] => xs.map((x) => ({ x, k: rng() })).sort((p, q) => p.k - q.k).map((p) => p.x);

/** Items on the far bank: the answer plus distractors from the same level. */
export function options(t: Task, c: Course, rng: () => number): readonly Option[] {
  const all = wordsOf(c.level);
  if (isPhrase(t.kind)) {
    const extra = all.flatMap((w) => phraseOf(w, c.lang)).filter((w) => !t.answer.includes(w));
    const decoys = c.level > 0 && t.answer.length < MAX_ITEMS ? shuffle(extra, rng).slice(0, 1) : [];
    return shuffle([...t.answer, ...decoys], rng).map((text) => ({ text, art: null }));
  }
  const same = lessonWords(c).filter((w) => w !== t.word);
  const other = shuffle(all.filter((w) => w !== t.word && !same.includes(w)), rng).slice(0, 1);
  return shuffle([t.word, ...same, ...other], rng).map((w) => ({ text: nameOf(w, c.lang), art: hasArt(w) ? w : null }));
}

import { WORDS } from './words';

export type Kind = 'learn' | 'listen' | 'translate' | 'fill' | 'build';
export type Task = { readonly kind: Kind; readonly word: string; readonly retry: boolean };
type Sentence = { readonly fill: readonly [string, string]; readonly fillRu: string; readonly build: readonly string[]; readonly buildRu: string };

export const LESSONS: readonly (readonly [string, string, string])[] = [
  ['bread', 'fish', 'cheese'],
  ['apple', 'banana', 'carrot'],
  ['book', 'key', 'mushroom'],
];

export const SENTENCES: Readonly<Record<string, Sentence>> = {
  bread: { fill: ['I eat', 'every morning.'], fillRu: 'Я ем хлеб каждое утро.', build: ['we', 'need', 'fresh', 'bread'], buildRu: 'Нам нужен свежий хлеб' },
  fish: { fill: ['My cat loves', '.'], fillRu: 'Мой кот обожает рыбу.', build: ['my', 'cat', 'eats', 'fish'], buildRu: 'Мой кот ест рыбу' },
  cheese: { fill: ['The mouse wants', '.'], fillRu: 'Мышь хочет сыр.', build: ['I', 'like', 'this', 'cheese'], buildRu: 'Мне нравится этот сыр' },
  apple: { fill: ['This', 'is red.'], fillRu: 'Это яблоко красное.', build: ['she', 'wants', 'an', 'apple'], buildRu: 'Она хочет яблоко' },
  banana: { fill: ['The monkey has a', '.'], fillRu: 'У обезьяны есть банан.', build: ['he', 'has', 'a', 'banana'], buildRu: 'У него есть банан' },
  carrot: { fill: ['The rabbit eats a', '.'], fillRu: 'Кролик ест морковь.', build: ['give', 'me', 'the', 'carrot'], buildRu: 'Дай мне морковь' },
  book: { fill: ['She reads a', 'at night.'], fillRu: 'Она читает книгу вечером.', build: ['open', 'your', 'book', 'please'], buildRu: 'Открой свою книгу, пожалуйста' },
  key: { fill: ['Open the door with a', '.'], fillRu: 'Открой дверь ключом.', build: ['where', 'is', 'my', 'key'], buildRu: 'Где мой ключ' },
  mushroom: { fill: ['We found a', 'in the forest.'], fillRu: 'Мы нашли гриб в лесу.', build: ['look', 'at', 'that', 'mushroom'], buildRu: 'Посмотри на тот гриб' },
};

/** Meets each word first, then recalls it in harder and harder ways. */
export function lessonTasks(index: number): readonly Task[] {
  const [a, b, c] = LESSONS[index % LESSONS.length]!;
  const plan: readonly [Kind, string][] = [
    ['learn', a], ['learn', b], ['listen', a], ['translate', b], ['learn', c],
    ['fill', a], ['listen', c], ['build', b], ['translate', c], ['build', a],
  ];
  return plan.map(([kind, word]) => ({ kind, word, retry: false }));
}

/** What has to be hooked, in order. */
export const answers = (t: Task): readonly string[] => (t.kind === 'build' ? SENTENCES[t.word]!.build : [t.word]);

/** Items on the far bank: the answer plus distractors from the same lesson first. */
export function options(t: Task, rng: () => number): readonly string[] {
  const shuffle = (xs: readonly string[]) => xs.map((x) => ({ x, k: rng() })).sort((p, q) => p.k - q.k).map((p) => p.x);
  if (t.kind === 'build') return shuffle(answers(t));
  const same = LESSONS.find((l) => l.includes(t.word))!.filter((w) => w !== t.word);
  const other = shuffle(WORDS.map((w) => w.id).filter((w) => w !== t.word && !same.includes(w))).slice(0, 1);
  return shuffle([t.word, ...same, ...other]);
}
/** Text boards instead of pictures, so the English word has to be read. */
export const usesSigns = (k: Kind): boolean => k === 'translate' || k === 'fill' || k === 'build';

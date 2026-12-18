import { describe, expect, test } from 'vitest';
import { challengeUrl, readChallenge } from './challenge';
import { LANGS, LESSONS, LEVELS, NAMES, PHRASES } from './content';
import { isPhrase, lessonTasks, MAX_ITEMS, options, type Course } from './lesson';
import { fold, isSaid, tokens } from './words';
import { createWorld, catHand, currentTask, expected, HEARTS, isOver, RULES, step, type Input, type World } from './world';

const rng = () => 0.5;
const idle: Input = { move: 0, aimX: 0, aimY: 0, fire: null, moveTo: null };
const wait = (w: World, seconds: number): World => Array.from({ length: Math.round(seconds * 60) }).reduce<World>((cur) => step(cur, 1 / 60, idle, rng), w);
/** Moves the chosen item above the hand, throws, and waits until the hook is home. */
const hookItem = (w: World, word: string): World => {
  const x = catHand(w.player.x).x;
  const ents = w.ents.filter((e) => e.word === word).map((e) => ({ ...e, x, min: x, max: x }));
  const others = w.ents.filter((e) => e.word !== word);
  const thrown = step({ ...w, ents, rival: { ...w.rival, cool: 99, safe: 99 } }, 1 / 60, { ...idle, aimX: x, aimY: 500, fire: 'click' }, rng);
  let cur = thrown;
  while (cur.hook.phase !== 'idle') cur = step(cur, 1 / 60, idle, rng);
  return { ...cur, ents: [...cur.ents, ...others] };
};
const answer = (w: World): World => {
  const { index } = w;
  let cur = w;
  while (cur.index === index && !cur.feedback) cur = hookItem(cur, expected(cur));
  return wait(cur, 1.8);
};
const course: Course = { lang: 'en', level: 0, lesson: 0, canHear: true };
const every = LANGS.flatMap((l) => LEVELS.flatMap((level) => LESSONS.map((_, lesson): Course => ({ lang: l.id, level, lesson, canHear: true }))));
const at = (index: number): World => Array.from({ length: index }).reduce<World>((w) => answer(w), createWorld(course, rng));

describe('lesson', () => {
  test('a perfect run completes ten tasks with every heart', () => {
    const end = at(10);
    expect([isOver(end), end.hearts, end.mistakes]).toEqual([true, HEARTS, 0]);
    expect(end.xp).toBeGreaterThanOrEqual(10 * RULES[0].first);
  });
  test('a wrong answer costs a heart and brings the task back at the end', () => {
    const w = at(2);
    const wrong = w.ents.find((e) => e.word !== expected(w) && e.word !== 'granny')!.word;
    const after = hookItem(w, wrong);
    expect([after.hearts, after.feedback?.right, after.tasks.length]).toEqual([HEARTS - 1, false, 11]);
    expect(after.tasks.at(-1)).toEqual({ ...currentTask(w), retry: true });
  });
  test('a phrase is built word by word, and a slip does not restart it', () => {
    const w = at(7);
    const [first, second, third] = currentTask(w).answer;
    const slip = wait(hookItem(hookItem(w, first!), third!), 3.1);
    expect([slip.index, slip.built, expected(slip)]).toEqual([7, [first], second]);
  });
  test('the lesson ends when hearts run out', () => {
    let w = at(2);
    for (let i = 0; i < HEARTS; i++) w = wait(hookItem(w, w.ents.find((e) => e.word !== expected(w))!.word), 3.1);
    expect([w.hearts, isOver(w)]).toEqual([0, true]);
  });
  test('a spoken answer hooks its target past the neighbours, wherever the aim is', () => {
    const w = at(2);
    const right = expected(w);
    let cur = step(w, 1 / 60, { ...idle, aimX: 0, aimY: 500, fire: 'voice' }, rng);
    while (cur.hook.phase !== 'idle') cur = step(cur, 1 / 60, idle, rng);
    expect([cur.feedback?.right, cur.feedback?.picked, cur.hearts]).toEqual([true, right, HEARTS]);
  });
  test('the cat can dodge while its hook is flying', () => {
    const w = step(at(2), 1 / 60, { ...idle, fire: 'voice' }, rng);
    expect(step(w, 1 / 60, { ...idle, move: 1 }, rng).player.x).toBeGreaterThan(w.player.x);
  });
  test('the rival stays away in the first tasks', () => expect(wait(createWorld(course, rng), 10).player.stun).toBe(0));
  test('step does not change the previous world', () => {
    const w = createWorld(course, rng);
    const copy = structuredClone(w);
    step(w, 1 / 60, { ...idle, fire: 'voice' }, rng);
    expect(w).toEqual(copy);
  });
});

describe('content', () => {
  test('every phrase has the dictionary form once, no repeats, and fits the far bank', () => {
    for (const { id } of LANGS) for (const word of LESSONS.flat()) for (const phrase of PHRASES[word]!) {
      const words = phrase[id].split(' ');
      expect(words, `${id}: ${phrase[id]}`).toContain(NAMES[word]![id]);
      expect(new Set(words.map(fold)).size, phrase[id]).toBe(words.length);
      expect(words.length, phrase[id]).toBeLessThanOrEqual(MAX_ITEMS);
      expect(phrase.ru).toBeTruthy();
    }
  });
  test('all 36 courses can be finished without a mistake', () => {
    expect(every).toHaveLength(36);
    for (const c of every) {
      const end = Array.from({ length: 10 }).reduce<World>((w) => answer(w), createWorld(c, Math.random));
      expect([isOver(end), end.hearts, end.mistakes], JSON.stringify(c)).toEqual([true, HEARTS, 0]);
    }
  });
  test('options contain every answer and no duplicates', () => {
    for (const c of every) for (const task of lessonTasks(c)) {
      const texts = options(task, c, Math.random).map((o) => o.text);
      expect(texts).toEqual(expect.arrayContaining([...task.answer]));
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
  test('without a voice for the language there are no listening tasks', () => {
    const kinds = every.flatMap((c) => lessonTasks({ ...c, canHear: false })).map((x) => x.kind);
    expect(kinds).not.toContain('listen');
    expect(kinds).not.toContain('dictate');
  });
  test('only beginners are introduced to words, and higher levels have longer phrases', () => {
    const [easy, middle, hard] = LEVELS.map((level) => lessonTasks({ ...course, level }));
    const longest = (xs: typeof easy) => Math.max(...xs!.filter((x) => isPhrase(x.kind)).map((x) => x.answer.length));
    expect([easy, middle, hard].map((xs) => xs!.some((x) => x.kind === 'learn'))).toEqual([true, false, false]);
    expect(longest(easy)).toBeLessThan(longest(middle));
    expect(longest(middle)).toBeLessThan(longest(hard));
  });
});

describe('speech', () => {
  test('every word of every phrase is accepted when recognised exactly', () => {
    for (const c of every) for (const task of lessonTasks(c)) for (const w of task.answer) expect(isSaid(tokens(w), w, c.lang), w).toBe(true);
  });
  test('accepts a common mishearing', () => expect(isSaid(['bred'], 'bread', 'en')).toBe(true));
  test('ignores accents, case and Kazakh letters replaced by Russian ones', () => {
    expect([isSaid(tokens('KASE'), 'Käse', 'de'), isSaid(tokens('Platano'), 'plátano', 'es'), isSaid(tokens('балык'), 'балық', 'kk')]).toEqual([true, true, true]);
  });
  test('rejects another word', () => expect(isSaid(['fish'], 'bread', 'en')).toBe(false));
});

describe('challenge link', () => {
  const sent = { score: 120, by: 'Aida', lesson: 1, lang: 'kk', level: 2 } as const;
  test('round-trips', () => expect(readChallenge(new URL(challengeUrl('https://x.dev/?a=1', sent)).search)).toEqual(sent));
  test('falls back on an unknown language or level', () => expect(readChallenge('?beat=5&learn=xx&level=9')).toMatchObject({ lang: 'en', level: 0 }));
  test('rejects bad scores', () => expect(['?beat=-1', '?beat=abc', '?beat=99999', ''].map(readChallenge)).toEqual([null, null, null, null]));
  test('strips markup from names', () => expect(readChallenge('?beat=1&by=<img>')?.by).toBe('img'));
});

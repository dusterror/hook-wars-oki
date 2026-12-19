import { describe, expect, test } from 'vitest';
import { challengeUrl, readChallenge } from './challenge';
import { ALL_LANGS, LANGS, LESSONS, LEVELS, NAMES, PHRASES } from './content';
import { discard, hear, SILENCE, take } from './hearing';
import { isPhrase, lessonTasks, MAX_ITEMS, options, type Course } from './lesson';
import { fold, isSaid, tokens } from './words';
import { createWorld, catHand, currentTask, expected, HEARTS, isOver, RULES, step, targetAt, type Input, type World } from './world';

const rng = () => 0.5;
const idle: Input = { move: 0, aimX: 0, aimY: 0, fire: null, moveTo: null, pick: null };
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
const every = ALL_LANGS.flatMap((l) => LEVELS.flatMap((level) => LESSONS.map((_, lesson): Course => ({ lang: l.id, level, lesson, canHear: true }))));
const at = (index: number): World => Array.from({ length: index }).reduce<World>((w) => answer(w), createWorld(course, rng));

describe('lesson', () => {
  test('a perfect run completes ten tasks with every heart', () => {
    const end = at(10);
    expect([isOver(end), end.hearts, end.mistakes]).toEqual([true, HEARTS, 0]);
    expect(end.xp).toBeGreaterThanOrEqual(10 * RULES[0].first);
  });
  test('a wrong answer costs a heart and brings the task back at the end', () => {
    const w = at(2);
    const wrong = w.ents.find((e) => e.word !== expected(w) && e.word !== 'bomb')!.word;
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
  test('a spoken answer flies past the rival', () => {
    const w = at(5);
    const target = w.ents.find((e) => e.word === expected(w))!;
    let cur = step({ ...w, rival: { ...w.rival, x: (target.x + catHand(w.player.x).x) / 2, safe: 0, cool: 99 } }, 1 / 60, { ...idle, fire: 'voice' }, rng);
    while (cur.hook.phase !== 'idle') cur = step(cur, 1 / 60, idle, rng);
    expect(cur.feedback?.right).toBe(true);
  });
  test('a touched answer is hooked exactly, past the rival', () => {
    const w = at(5);
    const target = w.ents.find((e) => e.word === expected(w))!;
    let cur = step({ ...w, rival: { ...w.rival, x: (target.x + catHand(w.player.x).x) / 2, safe: 0, cool: 99 } }, 1 / 60, { ...idle, fire: 'pick', pick: target.id }, rng);
    while (cur.hook.phase !== 'idle') cur = step(cur, 1 / 60, idle, rng);
    expect(cur.feedback?.right).toBe(true);
  });
  test('a tap beside a board counts, and a tap on the river hits nothing', () => {
    const w = at(3);
    const board = w.ents.find((e) => e.sign)!;
    expect(targetAt(w, board.x + 180, board.y - 65)?.id).toBe(board.id);
    expect(targetAt(w, 600, 1000)).toBeUndefined();
  });
  test('hooking a bomb costs a heart and stuns the cat', () => {
    const w = at(2);
    const bomb = w.ents.find((e) => e.word === 'bomb')!;
    let cur = step(w, 1 / 60, { ...idle, fire: 'pick', pick: bomb.id }, rng);
    while (cur.hook.phase !== 'idle') cur = step(cur, 1 / 60, idle, rng);
    expect([cur.hearts, cur.player.stun > 0, cur.feedback?.right]).toEqual([HEARTS - 1, true, false]);
  });
  test('a player who never dodges is not stunned in a loop', () => {
    const start = at(5);
    let w: World = { ...start, rival: { ...start.rival, cool: 0.1 } };
    let stunned = 0;
    for (let i = 0; i < 60 * 30; i++) {
      w = step(w, 1 / 60, idle, rng);
      if (w.player.stun > 0) stunned++;
    }
    expect(stunned).toBeGreaterThan(0);
    expect(stunned / (60 * 30)).toBeLessThan(0.25);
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
    for (const { id } of ALL_LANGS) for (const word of LESSONS.flat()) for (const phrase of PHRASES[word]!) {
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

describe('voice queue', () => {
  const said = (text: string) => hear(SILENCE, 0, [tokens(text)], 0);
  test('a phrase said in one breath answers every word in order', () => {
    let h = said('my cat eats fish');
    for (const word of ['my', 'cat', 'eats', 'fish']) {
      const rest = take(h, word, 'en', 100);
      expect(rest, word).not.toBeNull();
      h = rest!;
    }
    expect(take(h, 'fish', 'en', 100)).toBeNull();
  });
  test('a revised guess is heard, and a spent word is not counted twice', () => {
    const revised = hear(said('bre'), 0, [['bread']], 50);
    const rest = take(revised, 'bread', 'en', 60)!;
    expect(take(hear(rest, 0, [['bread']], 70), 'bread', 'en', 80)).toBeNull();
  });
  test('the second guess of the recogniser counts', () => expect(take(hear(SILENCE, 0, [['beard'], ['bread']], 0), 'bread', 'en', 1)).not.toBeNull());
  test("the app's own voice is ignored, but words after it are heard", () => {
    const h = discard(said('bread'));
    expect(take(h, 'bread', 'en', 10)).toBeNull();
    expect(take(hear(h, 0, [['bread', 'bread']], 20), 'bread', 'en', 30)).not.toBeNull();
  });
  test('a long phrase stays queued while its words are being hooked', () => {
    const first = take(said('my cat eats fish'), 'my', 'en', 4000)!;
    expect(take(first, 'cat', 'en', 8000)).not.toBeNull();
  });
  test('old words expire', () => expect(take(said('bread'), 'bread', 'en', 6000)).toBeNull());
});

describe('challenge link', () => {
  const sent = { score: 120, by: 'Aida', lesson: 1, lang: 'es', level: 2 } as const;
  test('round-trips', () => expect(readChallenge(new URL(challengeUrl('https://x.dev/?a=1', sent)).search)).toEqual(sent));
  test('only finished languages are offered, also through links', () => {
    expect(LANGS.map((l) => l.id)).toEqual(['en', 'es']);
    expect(readChallenge('?beat=5&learn=kk')?.lang).toBe('en');
  });
  test('falls back on an unknown language or level', () => expect(readChallenge('?beat=5&learn=xx&level=9')).toMatchObject({ lang: 'en', level: 0 }));
  test('rejects bad scores', () => expect(['?beat=-1', '?beat=abc', '?beat=99999', ''].map(readChallenge)).toEqual([null, null, null, null]));
  test('strips markup from names', () => expect(readChallenge('?beat=1&by=<img>')?.by).toBe('img'));
});

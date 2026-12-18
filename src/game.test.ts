import { describe, expect, test } from 'vitest';
import { challengeUrl, readChallenge } from './challenge';
import { answers, lessonTasks, LESSONS, options, SENTENCES } from './lesson';
import { isSaid, tokens, WORDS } from './words';
import { createWorld, catHand, currentTask, expected, HEARTS, isOver, step, XP, type Input, type World } from './world';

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
const at = (index: number): World => Array.from({ length: index }).reduce<World>((w) => answer(w), createWorld(0, rng));

describe('lesson', () => {
  test('a perfect run completes ten tasks with every heart', () => {
    const end = at(10);
    expect([isOver(end), end.hearts, end.mistakes]).toEqual([true, HEARTS, 0]);
    expect(end.xp).toBeGreaterThanOrEqual(10 * XP.first);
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
    const [first, second, third] = answers(currentTask(w));
    const slip = wait(hookItem(hookItem(w, first!), third!), 3.1);
    expect([slip.index, slip.built, expected(slip)]).toEqual([7, [first], second]);
  });
  test('the lesson ends when hearts run out', () => {
    let w = at(2);
    for (let i = 0; i < HEARTS; i++) w = wait(hookItem(w, w.ents.find((e) => e.word !== expected(w))!.word), 3.1);
    expect([w.hearts, isOver(w)]).toEqual([0, true]);
  });
  test('the rival stays away in the first tasks', () => expect(wait(createWorld(0, rng), 10).player.stun).toBe(0));
  test('step does not change the previous world', () => {
    const w = createWorld(0, rng);
    const copy = structuredClone(w);
    step(w, 1 / 60, { ...idle, fire: 'voice' }, rng);
    expect(w).toEqual(copy);
  });
});

describe('content', () => {
  test('every lesson word has sentences that use it', () => {
    for (const w of LESSONS.flat()) {
      expect(WORDS.some((x) => x.id === w)).toBe(true);
      expect(SENTENCES[w]!.build).toContain(w);
      expect(new Set(SENTENCES[w]!.build).size).toBe(4);
    }
  });
  test('options always contain the answers', () => {
    for (const task of LESSONS.flatMap((_, i) => lessonTasks(i))) expect(options(task, Math.random)).toEqual(expect.arrayContaining([...answers(task)]));
  });
});

describe('speech', () => {
  test('accepts a common mishearing', () => expect(isSaid(['bred'], 'bread')).toBe(true));
  test('matches plain phrase words regardless of case', () => expect(isSaid(tokens('I like'), 'I')).toBe(true));
  test('rejects another word', () => expect(isSaid(['fish'], 'bread')).toBe(false));
});

describe('challenge link', () => {
  test('round-trips', () => expect(readChallenge(new URL(challengeUrl('https://x.dev/?a=1', { score: 120, by: 'Aida', lesson: 1 })).search)).toEqual({ score: 120, by: 'Aida', lesson: 1 }));
  test('rejects bad scores', () => expect(['?beat=-1', '?beat=abc', '?beat=99999', ''].map(readChallenge)).toEqual([null, null, null, null]));
  test('strips markup from names', () => expect(readChallenge('?beat=1&by=<img>')?.by).toBe('img'));
});

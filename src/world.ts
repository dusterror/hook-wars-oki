import { isPhrase, lessonTasks, options, usesSigns, type Course, type Option, type Task } from './lesson';
import { HEIGHTS } from './words';

export const W = 1152;
export const H = 2048;
export const HEARTS = 5;
/** Right answers in a row that bring a heart back. */
const HEAL_EVERY = 3;
/** Per level: experience, seconds per word for the speed bonus, and how hard the rival plays. */
export const RULES = [
  { first: 10, retry: 5, fast: 5, seconds: 7, rivalFrom: 4, rivalHook: 1150, rest: 2.4 },
  { first: 15, retry: 7, fast: 5, seconds: 6, rivalFrom: 2, rivalHook: 1300, rest: 1.9 },
  { first: 20, retry: 10, fast: 10, seconds: 5, rivalFrom: 1, rivalHook: 1450, rest: 1.5 },
] as const;
const FEEDBACK = { right: 1.7, wrong: 3 } as const;
const SIGN_HEIGHT = 130;
/** Half sizes of the area where a tap counts as a hit: the whole cell around an answer. */
const TAP = { sign: { x: 290, y: 130 }, item: { x: 150, y: 190 } } as const;
export const CAT_FEET = 1700;
export const CAT_H = 430;
export const RIVAL_FEET = 880;
export const RIVAL_H = 290;
const CAT_SPEED = 720;
export const CAT_MIN = 230;
export const CAT_MAX = W - 170;
const HOOK = { click: 1500, sure: 2300, back: 1900 } as const;
const REACH = { click: 34, sure: 62 } as const;
const STUN = { player: 1.2, bomb: 0.8, rival: 2.2 } as const;
const RIVAL_SAFE = 3;
/** Seconds without rival hits after being hooked, so nobody is stunned in a loop. */
const PLAYER_SAFE = 2.5;
/** Calm seconds at the start of a task, to read it. */
const READ_TIME = 2;
/** The Professor's bomb: it flies to where the cat stands, burns, and hurts anyone inside the circle. */
export const BOMB = { fly: 0.9, burn: 0.9, blast: 230 } as const;
const WINDUP = 0.75;
const ROW = { single: 608, back: 492, front: 622 } as const;
const PER_ROW = 3;
const SWAY = 26;

export type Ent = { id: number; word: string; art: string | null; x: number; y: number; h: number; dir: 1 | -1; speed: number; min: number; max: number; sign: boolean };
export type Hook = { phase: 'idle' | 'out' | 'back'; x: number; y: number; dx: number; dy: number; sure: boolean; target: number | null; caught: Ent | null };
export type Sound = 'throw' | 'good' | 'bad' | 'bomb' | 'hit' | 'ouch' | 'miss' | 'windup' | 'win';
export type Bomb = { from: { x: number; y: number }; x: number; t: number };
export type GameEvent = { sound: Sound; x: number; y: number; label?: Label; word?: string; art?: string | null };
export type Label = 'dodge' | 'missed' | 'bomb' | 'ouch' | 'rival' | 'heal';
export type Feedback = { right: boolean; answer: string; picked: string; xp: number; left: number };
export type World = {
  course: Course; t: number; tasks: readonly Task[]; index: number; built: readonly string[]; taskAge: number;
  xp: number; hearts: number; combo: number; mistakes: number; feedback: Feedback | null;
  player: { x: number; stun: number; yank: number; safe: number };
  rival: { x: number; dir: 1 | -1; stun: number; safe: number; cool: number; windup: number; aimX: number; next: 'hook' | 'bomb' };
  bomb: Bomb | null;
  ents: readonly Ent[]; hook: Hook; rivalHook: Hook; weak: readonly string[]; events: readonly GameEvent[];
};
export type Input = { move: number; aimX: number; aimY: number; fire: 'click' | 'voice' | 'pick' | null; moveTo: number | null; pick: number | null };
export type Rng = () => number;

const IDLE: Hook = { phase: 'idle', x: 0, y: 0, dx: 0, dy: 0, sure: false, target: null, caught: null };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const addOnce = (xs: readonly string[], x: string) => (xs.includes(x) ? xs : [...xs, x]);

export const catHand = (x: number) => ({ x: x - 165, y: CAT_FEET - CAT_H * 0.5 });
export const rivalHand = (x: number) => ({ x: x + 92, y: RIVAL_FEET - RIVAL_H * 0.82 });

/** Spreads items evenly; boards use two rows so that long words stay readable. */
function place(items: readonly Option[], sign: boolean, firstId: number, rng: Rng): readonly Ent[] {
  const perRow = !sign || items.length <= PER_ROW ? items.length : Math.ceil(items.length / 2);
  const isSingle = perRow === items.length;
  return items.map((o, i): Ent => {
    const inBack = !isSingle && i < perRow;
    const count = isSingle || inBack ? perRow : items.length - perRow;
    const x = (W / count) * ((isSingle || inBack ? i : i - perRow) + 0.5);
    return {
      id: firstId + i, word: o.text, art: o.art, x, y: isSingle ? ROW.single : inBack ? ROW.back : ROW.front,
      h: sign ? SIGN_HEIGHT : HEIGHTS[o.art!]!, dir: rng() < 0.5 ? 1 : -1, speed: 24, min: x - SWAY, max: x + SWAY, sign,
    };
  });
}
/** Puts the current task's characters on the far bank. */
function setTask(w: World, index: number, rng: Rng): World {
  const task = w.tasks[index];
  if (!task) return { ...w, index, feedback: null };
  const ents = place(options(task, w.course, rng), usesSigns(task), index * 10, rng);
  const rival = { ...w.rival, cool: Math.max(w.rival.cool, READ_TIME) };
  return { ...w, index, built: [], taskAge: 0, feedback: null, ents, rival };
}

export function createWorld(course: Course, rng: Rng): World {
  const blank: World = {
    course, t: 0, tasks: lessonTasks(course), index: 0, built: [], taskAge: 0, xp: 0, hearts: HEARTS, combo: 0, mistakes: 0, feedback: null,
    player: { x: W / 2 + 60, stun: 0, yank: 0, safe: 0 },
    rival: { x: W / 2, dir: 1, stun: 0, safe: 0, cool: 2, windup: 0, aimX: 0, next: 'hook' }, bomb: null,
    ents: [], hook: IDLE, rivalHook: IDLE, weak: [], events: [],
  };
  return setTask(blank, 0, rng);
}

export const currentTask = (w: World): Task => w.tasks[Math.min(w.index, w.tasks.length - 1)]!;
/** The word that has to be hooked right now. */
export const expected = (w: World): string => currentTask(w).answer[w.built.length] ?? '';
export const progress = (w: World): number => w.index / w.tasks.length;
/** The very first beginner task cannot be failed: it teaches the throw. */
export const isFirst = (w: World) => w.index === 0 && currentTask(w).kind === 'learn';

const emit = (w: World, e: GameEvent): World => ({ ...w, events: [...w.events, e] });

function land(w: World, e: Ent): World {
  const at = catHand(w.player.x);
  const task = currentTask(w);
  const full = task.answer;
  if (e.word !== expected(w)) {
    const building = isPhrase(task.kind);
    const wrong: World = {
      ...w, combo: 0, hearts: w.hearts - 1, mistakes: w.mistakes + 1, weak: addOnce(w.weak, task.word),
      ents: building ? [...w.ents, e] : w.ents,
      tasks: building || task.retry ? w.tasks : [...w.tasks, { ...task, retry: true }],
      feedback: { right: false, answer: building ? expected(w) : full.join(' '), picked: e.word, xp: 0, left: FEEDBACK.wrong },
    };
    return emit(wrong, { sound: 'bad', ...at });
  }
  const built = [...w.built, e.word];
  if (built.length < full.length) return emit({ ...w, built }, { sound: 'good', ...at, word: e.word, art: e.art });
  const rules = RULES[w.course.level];
  const xp = (task.retry ? rules.retry : rules.first) + (w.taskAge < rules.seconds * full.length ? rules.fast : 0);
  const combo = w.combo + 1;
  const isHealed = combo % HEAL_EVERY === 0 && w.hearts < HEARTS;
  const done: World = { ...w, built, xp: w.xp + xp, combo, hearts: w.hearts + Number(isHealed), feedback: { right: true, answer: full.join(' '), picked: e.word, xp, left: FEEDBACK.right } };
  const won = emit(done, { sound: 'win', ...at, word: full.join(' '), art: e.art });
  return isHealed ? emit(won, { sound: 'good', ...at, label: 'heal' }) : won;
}

function movePlayer(w: World, dt: number, input: Input): World {
  const p = w.player;
  const stun = Math.max(0, p.stun - dt);
  const yank = Math.max(0, p.yank - dt);
  const safe = Math.max(0, p.safe - dt);
  if (stun > 0) return { ...w, player: { ...p, stun, yank, safe } };
  const gap = input.moveTo === null ? 0 : input.moveTo - p.x;
  const step = input.moveTo === null ? input.move * CAT_SPEED * dt : clamp(gap, -CAT_SPEED * dt, CAT_SPEED * dt);
  return { ...w, player: { x: clamp(p.x + step, CAT_MIN, CAT_MAX), stun, yank, safe } };
}

const centre = (e: Ent) => ({ x: e.x, y: e.y - e.h / 2 });

/** The item under a tap. Edges count, so a finger does not have to hit the middle. */
export function targetAt(w: World, x: number, y: number): Ent | undefined {
  const near = w.ents
    .map((e) => {
      const area = e.sign ? TAP.sign : TAP.item;
      return { e, d: Math.max(Math.abs(x - e.x) / area.x, Math.abs(y - centre(e).y) / area.y) };
    })
    .filter(({ d }) => d < 1)
    .sort((a, b) => a.d - b.d);
  return near[0]?.e;
}

/** A spoken answer finds its own target and a finger names it; a mouse picks what is under it. */
function chooseTarget(w: World, input: Input): Ent | undefined {
  if (input.fire === 'voice' || isFirst(w)) return w.ents.find((e) => e.word === expected(w));
  if (input.fire === 'pick') return w.ents.find((e) => e.id === input.pick);
  return targetAt(w, input.aimX, input.aimY);
}

function throwHook(w: World, input: Input): World {
  if (!input.fire || w.hook.phase !== 'idle' || w.player.stun > 0) return w;
  const from = catHand(w.player.x);
  const target = chooseTarget(w, input);
  const to = target ? centre(target) : { x: input.aimX, y: Math.min(input.aimY, from.y - 200) };
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const hook: Hook = { phase: 'out', ...from, dx: (to.x - from.x) / len, dy: (to.y - from.y) / len, sure: input.fire !== 'click', target: target?.id ?? null, caught: null };
  return emit({ ...w, hook }, { sound: 'throw', ...from });
}

/** Keeps a targeted hook pointed at its moving target. */
function steer(h: Hook, ents: readonly Ent[]): Hook {
  const target = ents.find((e) => e.id === h.target);
  if (!target) return h;
  const to = centre(target);
  const len = Math.hypot(to.x - h.x, to.y - h.y) || 1;
  return { ...h, dx: (to.x - h.x) / len, dy: (to.y - h.y) / len };
}

function flyHook(w: World, dt: number): World {
  const h = w.hook;
  if (h.phase === 'idle') return w;
  const hand = catHand(w.player.x);
  if (h.phase === 'back') {
    const d = Math.hypot(hand.x - h.x, hand.y - h.y);
    const move = HOOK.back * dt;
    if (d > move) return { ...w, hook: { ...h, x: h.x + ((hand.x - h.x) / d) * move, y: h.y + ((hand.y - h.y) / d) * move } };
    const done = { ...w, hook: IDLE };
    return h.caught ? land(done, h.caught) : done;
  }
  const speed = h.sure ? HOOK.sure : HOOK.click;
  const aimed = steer(h, w.ents);
  const next = { ...aimed, x: h.x + aimed.dx * speed * dt, y: h.y + aimed.dy * speed * dt };
  const reach = h.sure ? REACH.sure : REACH.click;
  // Spoken and touched answers always land; only aimed hooks can be blocked by the rival.
  const rivalHit = !h.sure && showsRival(w) && w.rival.safe <= 0 && Math.abs(next.x - w.rival.x) < 80 + reach / 2 && next.y < RIVAL_FEET && next.y > RIVAL_FEET - RIVAL_H;
  if (rivalHit) {
    const rival = { ...w.rival, stun: STUN.rival, safe: STUN.rival + RIVAL_SAFE, windup: 0 };
    return emit({ ...w, rival, hook: { ...next, phase: 'back' } }, { sound: 'hit', x: next.x, y: next.y, label: 'rival' });
  }
  const caught = w.ents.find((e) => (h.target === null || e.id === h.target) && Math.hypot(next.x - e.x, next.y - (e.y - e.h / 2)) < e.h * 0.42 + reach);
  if (caught) {
    const grabbed = { ...w, ents: w.ents.filter((e) => e.id !== caught.id), hook: { ...next, phase: 'back' as const, caught } };
    return emit(grabbed, { sound: 'hit', x: next.x, y: next.y });
  }
  if (next.y < 260 || next.x < 0 || next.x > W) return emit({ ...w, hook: { ...next, phase: 'back' } }, { sound: 'miss', x: W / 2, y: 760, label: 'missed' });
  return { ...w, hook: next };
}

function stepRival(w: World, dt: number, rng: Rng): World {
  const r = { ...w.rival, stun: Math.max(0, w.rival.stun - dt), safe: Math.max(0, w.rival.safe - dt) };
  if (r.stun > 0 || w.rivalHook.phase !== 'idle' || w.bomb) return { ...w, rival: r };
  if (r.windup > 0) {
    const windup = r.windup - dt;
    if (windup > 0) return { ...w, rival: { ...r, windup } };
    const from = rivalHand(r.x);
    const rested = { ...r, windup: 0, cool: (1.8 + rng() * 1.6) * RULES[w.course.level].rest, next: r.next === 'hook' ? ('bomb' as const) : ('hook' as const) };
    if (r.next === 'bomb') return emit({ ...w, rival: rested, bomb: { from, x: r.aimX, t: 0 } }, { sound: 'throw', ...from });
    const to = catHand(r.aimX);
    const dx = r.aimX - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const rivalHook: Hook = { ...IDLE, phase: 'out', ...from, dx: dx / len, dy: dy / len };
    return emit({ ...w, rivalHook, rival: rested }, { sound: 'throw', ...from });
  }
  const cool = r.cool - dt;
  if (cool <= 0) return emit({ ...w, rival: { ...r, cool: 0, windup: WINDUP, aimX: w.player.x } }, { sound: 'windup', x: w.player.x, y: CAT_FEET - CAT_H, label: 'dodge' });
  const x = r.x + r.dir * 190 * dt;
  const turn = x < 200 || x > W - 200 || rng() < dt * 0.35;
  return { ...w, rival: { ...r, cool, x: clamp(x, 200, W - 200), dir: turn ? (r.dir === 1 ? -1 : 1) : r.dir } };
}

/** Takes a heart and stuns the cat for a moment; a short safe time follows. */
const hurt = (w: World, stun: number): World => ({ ...w, hearts: w.hearts - 1, player: { ...w.player, stun, safe: stun + PLAYER_SAFE } });

export const bombSpot = (b: Bomb) => {
  const k = Math.min(1, b.t / BOMB.fly);
  return { x: b.from.x + (b.x - b.from.x) * k, y: b.from.y + (CAT_FEET - b.from.y) * k - Math.sin(k * Math.PI) * 320 };
};

function stepBomb(w: World, dt: number): World {
  if (!w.bomb) return w;
  const bomb = { ...w.bomb, t: w.bomb.t + dt };
  if (bomb.t < BOMB.fly + BOMB.burn) return { ...w, bomb };
  const isHit = w.player.safe <= 0 && Math.abs(w.player.x - bomb.x) < BOMB.blast;
  const gone = { ...w, bomb: null };
  return emit(isHit ? hurt(gone, STUN.bomb) : gone, { sound: 'bomb', x: bomb.x, y: CAT_FEET - 60, ...(isHit ? { label: 'bomb' as const } : {}) });
}

function flyRivalHook(w: World, dt: number): World {
  const h = w.rivalHook;
  if (h.phase === 'idle') return w;
  if (h.phase === 'back') {
    const hand = rivalHand(w.rival.x);
    const d = Math.hypot(hand.x - h.x, hand.y - h.y);
    const move = HOOK.back * dt;
    if (d <= move) return { ...w, rivalHook: IDLE };
    return { ...w, rivalHook: { ...h, x: h.x + ((hand.x - h.x) / d) * move, y: h.y + ((hand.y - h.y) / d) * move } };
  }
  const next = { ...h, x: h.x + h.dx * RULES[w.course.level].rivalHook * dt, y: h.y + h.dy * RULES[w.course.level].rivalHook * dt };
  const hits = w.player.stun <= 0 && w.player.safe <= 0 && Math.abs(next.x - w.player.x) < 135 && next.y > CAT_FEET - CAT_H * 0.8 && next.y < CAT_FEET;
  if (hits) {
    const hit = hurt(w, STUN.player);
    const pulled = { ...hit, player: { ...hit.player, yank: STUN.player }, rivalHook: { ...next, phase: 'back' as const } };
    return emit(pulled, { sound: 'ouch', x: w.player.x, y: CAT_FEET - CAT_H, label: 'ouch' });
  }
  return { ...w, rivalHook: next.y > CAT_FEET ? { ...next, phase: 'back' } : next };
}

const walk = (e: Ent, dt: number): Ent => {
  const x = e.x + e.dir * e.speed * dt;
  return { ...e, x: clamp(x, e.min, e.max), dir: x < e.min ? 1 : x > e.max ? -1 : e.dir };
};

export const isOver = (w: World): boolean => !w.feedback && (w.hearts <= 0 || w.index >= w.tasks.length);
export const showsRival = (w: World): boolean => w.index >= RULES[w.course.level].rivalFrom;

/** Counts the answer panel down, then opens the next task. */
function stepFeedback(w: World, f: Feedback, dt: number, rng: Rng): World {
  const player = { ...w.player, stun: Math.max(0, w.player.stun - dt), yank: Math.max(0, w.player.yank - dt) };
  const waiting = { ...w, player, rivalHook: IDLE, bomb: null, rival: { ...w.rival, windup: 0 } };
  if (f.left > dt) return { ...waiting, feedback: { ...f, left: f.left - dt } };
  const closed = { ...waiting, feedback: null };
  const keepBuilding = !f.right && isPhrase(currentTask(w).kind);
  return w.hearts <= 0 || keepBuilding ? closed : setTask(closed, w.index + 1, rng);
}

/** Advances the lesson by dt seconds and returns a new world. */
export function step(prev: World, dt: number, input: Input, rng: Rng): World {
  if (isOver(prev)) return { ...prev, events: [] };
  const base: World = { ...prev, events: [], t: prev.t + dt, ents: prev.ents.map((e) => (isFirst(prev) ? e : walk(e, dt))) };
  if (base.feedback) return stepFeedback(base, base.feedback, dt, rng);
  const acted = flyHook(throwHook(movePlayer({ ...base, taskAge: base.taskAge + dt }, dt, input), input), dt);
  if (!showsRival(acted) || acted.feedback) return acted;
  // Nobody attacks while a new word is being introduced.
  if (currentTask(acted).kind === 'learn') return acted;
  return stepBomb(flyRivalHook(stepRival(acted, dt, rng), dt), dt);
}

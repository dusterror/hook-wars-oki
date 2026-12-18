import { answers, lessonTasks, options, usesSigns, type Task } from './lesson';
import { GRANNY, GRANNY_HEIGHT, WORDS } from './words';

export const W = 1152;
export const H = 2048;
export const HEARTS = 3;
export const XP = { first: 10, retry: 5, fast: 5 } as const;
const FAST_SECONDS = 7;
const FEEDBACK = { right: 1.7, wrong: 3 } as const;
const GRANNY_FROM = 2;
const RIVAL_FROM = 4;
const SIGN_HEIGHT = 130;
const AIM_ASSIST = 0.24;
export const CAT_FEET = 1700;
export const CAT_H = 430;
export const RIVAL_FEET = 880;
export const RIVAL_H = 290;
const CAT_SPEED = 720;
const HOOK = { click: 1500, voice: 2300, back: 1900, rival: 1150 } as const;
const REACH = { click: 34, voice: 62 } as const;
const STUN = { player: 1.2, granny: 1.7, rival: 2.2 } as const;
const RIVAL_SAFE = 3;
const WINDUP = 0.75;
const LANES = [
  { y: 612, min: 130, max: 260 },
  { y: 600, min: 400, max: 530 },
  { y: 612, min: 640, max: 760 },
  { y: 600, min: 900, max: 1020 },
  { y: 520, min: 180, max: 970 },
] as const;

export type Ent = { id: number; word: string; x: number; y: number; h: number; dir: 1 | -1; speed: number; min: number; max: number; sign: boolean };
export type Hook = { phase: 'idle' | 'out' | 'back'; x: number; y: number; dx: number; dy: number; voice: boolean; caught: Ent | null };
export type Sound = 'throw' | 'good' | 'bad' | 'granny' | 'hit' | 'ouch' | 'miss' | 'windup' | 'win';
export type GameEvent = { sound: Sound; x: number; y: number; label?: Label; word?: string };
export type Label = 'dodge' | 'missed' | 'granny' | 'ouch' | 'rival';
export type Feedback = { right: boolean; answer: string; picked: string; xp: number; left: number };
export type World = {
  t: number; tasks: readonly Task[]; index: number; built: readonly string[]; taskAge: number;
  xp: number; hearts: number; combo: number; mistakes: number; feedback: Feedback | null;
  player: { x: number; stun: number; yank: number };
  rival: { x: number; dir: 1 | -1; stun: number; safe: number; cool: number; windup: number; aimX: number };
  ents: readonly Ent[]; hook: Hook; rivalHook: Hook; weak: readonly string[]; events: readonly GameEvent[];
};
export type Input = { move: number; aimX: number; aimY: number; fire: 'click' | 'voice' | null; moveTo: number | null };
export type Rng = () => number;

const IDLE: Hook = { phase: 'idle', x: 0, y: 0, dx: 0, dy: 0, voice: false, caught: null };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const addOnce = (xs: readonly string[], x: string) => (xs.includes(x) ? xs : [...xs, x]);

export const catHand = (x: number) => ({ x: x - 165, y: CAT_FEET - CAT_H * 0.5 });
export const rivalHand = (x: number) => ({ x: x + 92, y: RIVAL_FEET - RIVAL_H * 0.82 });

function spawn(id: number, lane: number, word: string, sign: boolean, rng: Rng): Ent {
  const l = LANES[lane]!;
  const h = word === GRANNY ? GRANNY_HEIGHT : sign ? SIGN_HEIGHT : WORDS.find((w) => w.id === word)!.height;
  return { id, word, x: l.min + rng() * (l.max - l.min), y: l.y, h, dir: rng() < 0.5 ? 1 : -1, speed: word === GRANNY ? 110 : 45, min: l.min, max: l.max, sign };
}

/** Puts the current task's characters on the far bank. */
function setTask(w: World, index: number, rng: Rng): World {
  const task = w.tasks[index];
  if (!task) return { ...w, index, feedback: null };
  const sign = usesSigns(task.kind);
  const items = options(task, rng).map((word, i) => spawn(index * 10 + i, i, word, sign, rng));
  const granny = index >= GRANNY_FROM ? [spawn(index * 10 + 9, LANES.length - 1, GRANNY, false, rng)] : [];
  return { ...w, index, built: [], taskAge: 0, feedback: null, ents: [...granny, ...items] };
}

export function createWorld(lesson: number, rng: Rng): World {
  const blank: World = {
    t: 0, tasks: lessonTasks(lesson), index: 0, built: [], taskAge: 0, xp: 0, hearts: HEARTS, combo: 0, mistakes: 0, feedback: null,
    player: { x: W / 2 + 60, stun: 0, yank: 0 },
    rival: { x: W / 2, dir: 1, stun: 0, safe: 0, cool: 2, windup: 0, aimX: 0 },
    ents: [], hook: IDLE, rivalHook: IDLE, weak: [], events: [],
  };
  return setTask(blank, 0, rng);
}

export const currentTask = (w: World): Task => w.tasks[Math.min(w.index, w.tasks.length - 1)]!;
/** The word that has to be hooked right now. */
export const expected = (w: World): string => answers(currentTask(w))[w.built.length] ?? '';
export const progress = (w: World): number => w.index / w.tasks.length;
const isFirst = (w: World) => w.index === 0;

const emit = (w: World, e: GameEvent): World => ({ ...w, events: [...w.events, e] });

function land(w: World, e: Ent): World {
  const at = catHand(w.player.x);
  const task = currentTask(w);
  const full = answers(task);
  if (e.word !== expected(w)) {
    const building = task.kind === 'build';
    const isGranny = e.word === GRANNY;
    const wrong: World = {
      ...w, combo: 0, hearts: w.hearts - 1, mistakes: w.mistakes + 1, weak: addOnce(w.weak, task.word),
      ents: building ? [...w.ents, e] : w.ents,
      tasks: building || task.retry ? w.tasks : [...w.tasks, { ...task, retry: true }],
      player: isGranny ? { ...w.player, stun: STUN.granny } : w.player,
      feedback: { right: false, answer: building ? expected(w) : full.join(' '), picked: e.word, xp: 0, left: FEEDBACK.wrong },
    };
    return emit(wrong, { sound: isGranny ? 'granny' : 'bad', ...at, ...(isGranny ? { label: 'granny' as const } : {}) });
  }
  const built = [...w.built, e.word];
  if (built.length < full.length) return emit({ ...w, built }, { sound: 'good', ...at, word: e.word });
  const xp = (task.retry ? XP.retry : XP.first) + (w.taskAge < FAST_SECONDS * full.length ? XP.fast : 0);
  const done: World = { ...w, built, xp: w.xp + xp, combo: w.combo + 1, feedback: { right: true, answer: full.join(' '), picked: e.word, xp, left: FEEDBACK.right } };
  return emit(done, { sound: 'win', ...at, word: full.join(' ') });
}

function movePlayer(w: World, dt: number, input: Input): World {
  const p = w.player;
  const stun = Math.max(0, p.stun - dt);
  const yank = Math.max(0, p.yank - dt);
  if (stun > 0 || w.hook.phase !== 'idle') return { ...w, player: { ...p, stun, yank } };
  const gap = input.moveTo === null ? 0 : input.moveTo - p.x;
  const step = input.moveTo === null ? input.move * CAT_SPEED * dt : clamp(gap, -CAT_SPEED * dt, CAT_SPEED * dt);
  return { ...w, player: { x: clamp(p.x + step, 230, W - 170), stun, yank } };
}

function throwHook(w: World, input: Input): World {
  if (!input.fire || w.hook.phase !== 'idle' || w.player.stun > 0) return w;
  const from = catHand(w.player.x);
  const raw = { x: input.aimX - from.x, y: Math.min(input.aimY, from.y - 200) - from.y };
  // Speaking while aiming is hard, so a shouted hook bends towards a nearly aimed target.
  const target = input.fire === 'voice' || isFirst(w) ? w.ents.find((e) => e.word === expected(w)) : undefined;
  const to = target && { x: target.x - from.x, y: target.y - target.h / 2 - from.y };
  const assisted = to && (isFirst(w) || Math.abs(Math.atan2(to.x, -to.y) - Math.atan2(raw.x, -raw.y)) < AIM_ASSIST);
  const { x: dx, y: dy } = assisted ? to : raw;
  const len = Math.hypot(dx, dy);
  const hook: Hook = { phase: 'out', ...from, dx: dx / len, dy: dy / len, voice: input.fire === 'voice', caught: null };
  return emit({ ...w, hook }, { sound: 'throw', ...from });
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
  const speed = h.voice ? HOOK.voice : HOOK.click;
  const next = { ...h, x: h.x + h.dx * speed * dt, y: h.y + h.dy * speed * dt };
  const reach = h.voice ? REACH.voice : REACH.click;
  const rivalHit = w.index >= RIVAL_FROM && w.rival.safe <= 0 && Math.abs(next.x - w.rival.x) < 80 + reach / 2 && next.y < RIVAL_FEET && next.y > RIVAL_FEET - RIVAL_H;
  if (rivalHit) {
    const rival = { ...w.rival, stun: STUN.rival, safe: STUN.rival + RIVAL_SAFE, windup: 0 };
    return emit({ ...w, rival, hook: { ...next, phase: 'back' } }, { sound: 'hit', x: next.x, y: next.y, label: 'rival' });
  }
  const caught = w.ents.find((e) => (!isFirst(w) || e.word === expected(w)) && Math.hypot(next.x - e.x, next.y - (e.y - e.h / 2)) < e.h * 0.42 + reach);
  if (caught) {
    const grabbed = { ...w, ents: w.ents.filter((e) => e.id !== caught.id), hook: { ...next, phase: 'back' as const, caught } };
    return emit(grabbed, { sound: 'hit', x: next.x, y: next.y });
  }
  if (next.y < 260 || next.x < 0 || next.x > W) return emit({ ...w, hook: { ...next, phase: 'back' } }, { sound: 'miss', x: W / 2, y: 760, label: 'missed' });
  return { ...w, hook: next };
}

function stepRival(w: World, dt: number, rng: Rng): World {
  const r = { ...w.rival, stun: Math.max(0, w.rival.stun - dt), safe: Math.max(0, w.rival.safe - dt) };
  if (r.stun > 0 || w.rivalHook.phase !== 'idle') return { ...w, rival: r };
  if (r.windup > 0) {
    const windup = r.windup - dt;
    if (windup > 0) return { ...w, rival: { ...r, windup } };
    const from = rivalHand(r.x);
    const to = catHand(r.aimX);
    const dx = r.aimX - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const rivalHook: Hook = { ...IDLE, phase: 'out', ...from, dx: dx / len, dy: dy / len };
    return emit({ ...w, rivalHook, rival: { ...r, windup: 0, cool: 1.8 + rng() * 1.6 } }, { sound: 'throw', ...from });
  }
  const cool = r.cool - dt;
  if (cool <= 0) return emit({ ...w, rival: { ...r, cool: 0, windup: WINDUP, aimX: w.player.x } }, { sound: 'windup', x: w.player.x, y: CAT_FEET - CAT_H, label: 'dodge' });
  const x = r.x + r.dir * 190 * dt;
  const turn = x < 200 || x > W - 200 || rng() < dt * 0.35;
  return { ...w, rival: { ...r, cool, x: clamp(x, 200, W - 200), dir: turn ? (r.dir === 1 ? -1 : 1) : r.dir } };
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
  const next = { ...h, x: h.x + h.dx * HOOK.rival * dt, y: h.y + h.dy * HOOK.rival * dt };
  const hits = w.player.stun <= 0 && Math.abs(next.x - w.player.x) < 135 && next.y > CAT_FEET - CAT_H * 0.8 && next.y < CAT_FEET;
  if (hits) {
    const player = { ...w.player, stun: STUN.player, yank: STUN.player };
    const hurt = { ...w, player, rivalHook: { ...next, phase: 'back' as const } };
    return emit(hurt, { sound: 'ouch', x: w.player.x, y: CAT_FEET - CAT_H, label: 'ouch' });
  }
  return { ...w, rivalHook: next.y > CAT_FEET ? { ...next, phase: 'back' } : next };
}

const walk = (e: Ent, dt: number): Ent => {
  const x = e.x + e.dir * e.speed * dt;
  return { ...e, x: clamp(x, e.min, e.max), dir: x < e.min ? 1 : x > e.max ? -1 : e.dir };
};

export const isOver = (w: World): boolean => !w.feedback && (w.hearts <= 0 || w.index >= w.tasks.length);
export const showsRival = (w: World): boolean => w.index >= RIVAL_FROM;

/** Counts the answer panel down, then opens the next task. */
function stepFeedback(w: World, f: Feedback, dt: number, rng: Rng): World {
  const player = { ...w.player, stun: Math.max(0, w.player.stun - dt), yank: Math.max(0, w.player.yank - dt) };
  const waiting = { ...w, player, rivalHook: IDLE, rival: { ...w.rival, windup: 0 } };
  if (f.left > dt) return { ...waiting, feedback: { ...f, left: f.left - dt } };
  const closed = { ...waiting, feedback: null };
  const keepBuilding = !f.right && currentTask(w).kind === 'build';
  return w.hearts <= 0 || keepBuilding ? closed : setTask(closed, w.index + 1, rng);
}

/** Advances the lesson by dt seconds and returns a new world. */
export function step(prev: World, dt: number, input: Input, rng: Rng): World {
  if (isOver(prev)) return { ...prev, events: [] };
  const base: World = { ...prev, events: [], t: prev.t + dt, ents: prev.ents.map((e) => (isFirst(prev) ? e : walk(e, dt))) };
  if (base.feedback) return stepFeedback(base, base.feedback, dt, rng);
  const acted = flyHook(throwHook(movePlayer({ ...base, taskAge: base.taskAge + dt }, dt, input), input), dt);
  if (!showsRival(acted) || acted.feedback) return acted;
  return flyRivalHook(stepRival(acted, dt, rng), dt);
}

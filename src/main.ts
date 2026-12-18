import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/800.css';
import './style.css';
import { isSpeaking, play, pronounce, unlockAudio } from './audio';
import { challengeUrl, readChallenge } from './challenge';
import { draw, loadArt, NO_FX, stepFx, type Art, type Fx } from './render';
import { lang, meaning, t } from './i18n';
import { LESSONS, SENTENCES } from './lesson';
import { listen, type VoiceState } from './voice';
import { createWorld, currentTask, expected, H, HEARTS, isOver, progress, step, W, type Input, type World } from './world';

const MAX_DT = 1 / 30;
const MOVE_ZONE = 1180;
const BLANK = '____';
const SOUND_DELAY = 350;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rival = readChallenge(location.search);
const keys = new Set<string>();

let world: World = createWorld(0, Math.random);
let fx: Fx = NO_FX;
let running = false;
let aim = { x: W / 2, y: 520 };
let moveTo: number | null = null;
let fire: Input['fire'] = null;
let stopVoice = () => {};
let voiceOn = false;
let lesson = rival?.lesson ?? 0;
let shownTask = -1;

const text = (id: string, value: string) => {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
};

/** Opens a task: instruction, picture and sound. The sentence itself is kept up to date by syncHud. */
function showTask(): void {
  shownTask = world.index;
  const { kind, word } = currentTask(world);
  const hasPicture = kind === 'learn' || (lang === 'en' && kind !== 'listen' && kind !== 'build');
  text('ask', t[kind]);
  $('task-img').hidden = !hasPicture;
  if (hasPicture) $<HTMLImageElement>('task-img').src = `/art/${word}.webp`;
  $('sound').hidden = kind !== 'listen' && kind !== 'learn';
  if (!$('sound').hidden) window.setTimeout(() => pronounce(word), SOUND_DELAY);
}

function promptText(): { main: string; sub: string } {
  const { kind, word } = currentTask(world);
  const s = SENTENCES[word]!;
  const ru = (line: string) => (lang === 'ru' ? line : '');
  switch (kind) {
    case 'learn': return { main: word, sub: meaning(word) };
    case 'listen': return { main: '', sub: '' };
    case 'translate': return { main: meaning(word), sub: '' };
    case 'fill': return { main: `${s.fill[0]} ${world.built[0] ?? BLANK} ${s.fill[1]}`.replace(' .', '.'), sub: ru(s.fillRu) };
    case 'build': return { main: s.build.map((w, i) => world.built[i] ?? (lang === 'ru' ? BLANK : w)).join(' '), sub: ru(s.buildRu) };
  }
}

function syncFeedback(): void {
  const f = world.feedback;
  $('feedback').hidden = !f;
  if (!f) return;
  $('feedback').dataset.right = String(f.right);
  const isBuild = currentTask(world).kind === 'build';
  text('fb-title', f.right ? `${t.right} +${f.xp} XP` : t.wrong);
  text('fb-text', f.right ? [f.answer, meaning(f.answer)].filter(Boolean).join(' · ') : `${isBuild ? t.next : t.answer} ${[f.answer, meaning(f.answer)].filter(Boolean).join(' · ')}`);
}

function syncHud(): void {
  if (world.index !== shownTask && world.index < world.tasks.length) showTask();
  const p = promptText();
  text('prompt', p.main);
  text('meaning', p.sub);
  text('score', String(world.xp));
  text('hearts', '♥'.repeat(world.hearts) + '♡'.repeat(HEARTS - world.hearts));
  $('hearts').setAttribute('aria-label', `${world.hearts}/${HEARTS}`);
  const done = world.feedback?.right ? (world.index + 1) / world.tasks.length : progress(world);
  (($('bar').firstElementChild) as HTMLElement).style.transform = `scaleX(${done})`;
  $('bar').setAttribute('aria-valuenow', String(Math.round(done * 100)));
  syncFeedback();
}

function wordChips(): void {
  const items = LESSONS[lesson % LESSONS.length]!.map((w) => {
    const b = document.createElement('button');
    b.className = world.weak.includes(w) ? 'chip weak' : 'chip';
    b.textContent = [w, meaning(w)].filter(Boolean).join(' · ');
    b.onclick = () => pronounce(w);
    return b;
  });
  $('words').replaceChildren(...items);
}

const passed = () => world.hearts > 0;
function finish(): void {
  running = false;
  stopVoice();
  const isDuel = rival !== null && rival.lesson === lesson;
  const duel = isDuel && (world.xp > rival.score ? `${t.beat} ${rival.score} XP` : `${rival.by} ${t.leads} ${rival.score} XP`);
  text('result-title', !passed() ? t.over : duel || t.done);
  text('result-score', String(world.xp));
  const tried = world.index + world.mistakes;
  text('result-accuracy', `${tried ? Math.round((Math.max(0, tried - world.mistakes) / tried) * 100) : 0}%`);
  text('result-time', `${Math.floor(world.t / 60)}:${String(Math.floor(world.t % 60)).padStart(2, '0')}`);
  text('next', passed() ? t.nextLesson : t.again);
  wordChips();
  $('hud').hidden = true;
  $('result').hidden = false;
}

const VOICE_TEXT: Record<VoiceState, string> = {
  listening: t.listening,
  blocked: t.blocked,
  unsupported: t.unsupported,
};

function start(useVoice: boolean): void {
  unlockAudio();
  stopVoice();
  voiceOn = useVoice;
  shownTask = -1;
  world = createWorld(lesson, Math.random);
  fx = NO_FX;
  fire = null;
  moveTo = null;
  running = true;
  $('start').hidden = $('result').hidden = true;
  $('hud').hidden = false;
  $('mic').dataset.state = useVoice ? 'wait' : 'off';
  text('heard', useVoice ? t.allow : t.tapMode);
  stopVoice = useVoice
    ? listen({
        expected: () => expected(world),
        isMuted: () => isSpeaking() || world.feedback !== null,
        onHeard: (said) => text('heard', `${t.heard} “${said.slice(-18)}”`),
        onState: (s) => {
          voiceOn = s === 'listening';
          $('mic').dataset.state = s;
          text('heard', VOICE_TEXT[s]);
        },
        onWord: () => (fire = 'voice'),
      })
    : () => {};
}

function frame(now: number, last: number, art: Art): void {
  const dt = Math.min(MAX_DT, (now - last) / 1000);
  if (running) {
    const move = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
    world = step(world, dt, { move, aimX: aim.x, aimY: aim.y, fire, moveTo }, Math.random);
    fire = null;
    for (const e of world.events) {
      play(e.sound);
      if (e.word) pronounce(e.word);
    }
    syncHud();
  }
  fx = stepFx(fx, running ? world.events : [], dt);
  draw(ctx, art, world, fx, aim, calm, running);
  if (running && isOver(world)) finish();
  requestAnimationFrame((n) => frame(n, now, art));
}

function toWorld(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

async function share(): Promise<void> {
  const name = $<HTMLInputElement>('name').value;
  const url = challengeUrl(location.href, { score: world.xp, by: name, lesson });
  const message = `${t.message} ${world.xp} XP. ${t.dare}`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text: message, url });
    await navigator.clipboard.writeText(`${message} ${url}`);
    text('share', t.copied);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    $<HTMLInputElement>('link').value = url;
    $('link').hidden = false;
  }
}

function bind(): void {
  canvas.onpointermove = (e) => {
    const p = toWorld(e);
    if (p.y < MOVE_ZONE) aim = p;
    if (p.y >= MOVE_ZONE && e.buttons) moveTo = p.x;
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    const p = toWorld(e);
    if (p.y >= MOVE_ZONE) moveTo = p.x;
    if (p.y >= MOVE_ZONE) return;
    aim = p;
    fire = 'click';
  };
  canvas.onpointerup = canvas.onpointercancel = () => (moveTo = null);
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space' && running) {
      e.preventDefault();
      fire = 'click';
    }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  $('play-voice').onclick = () => start(true);
  $('play-tap').onclick = () => start(false);
  $('next').onclick = () => {
    if (passed()) lesson = (lesson + 1) % LESSONS.length;
    start(voiceOn);
  };
  $('sound').onclick = () => pronounce(currentTask(world).word);
  $('sound').setAttribute('aria-label', t.repeat);
  $('share').onclick = () => void share();
  $('oki').onclick = () => text('oki', t.okiMock);
}

async function boot(): Promise<void> {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = t[el.dataset.t as keyof typeof t];
  $<HTMLInputElement>('name').placeholder = t.name;
  $('name').setAttribute('aria-label', t.name);
  text('lesson', `${t.lesson} ${lesson + 1}: ${LESSONS[lesson % LESSONS.length]!.join(', ')}`);
  canvas.width = W;
  canvas.height = H;
  bind();
  if (rival) {
    text('challenge', `${rival.by} ${t.scored} ${rival.score} XP. ${t.dare}`);
    $('challenge').hidden = false;
    text('goal', `${t.target} ${rival.score}`);
  }
  const [art] = await Promise.all([loadArt(), document.fonts.load('700 84px Fredoka'), document.fonts.load('800 72px Nunito', 'слово')]);
  requestAnimationFrame((n) => frame(n, n, art));
}
boot().catch((err: unknown) => {
  console.error(err);
  text('tagline', t.failed);
});

// Lets tools/shots.mjs play the lesson; left out of production builds.
if (import.meta.env.DEV) Object.assign(window, { okiDebug: () => ({ world, want: expected(world), kind: currentTask(world).kind }) });

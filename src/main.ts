import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/800.css';
import './style.css';
import { canPronounce, hush, isSpeaking, play, pronounce, unlockAudio } from './audio';
import { BOMB } from './words';
import { challengeUrl, readChallenge } from './challenge';
import { draw, loadArt, NO_FX, stepFx, type Art, type Fx } from './render';
import { LANGS, LESSONS, LEVELS } from './content';
import { meaning, phraseMeaning, t, ui } from './i18n';
import { isPhrase, lessonWords, usesSigns, nameOf, phraseOf, type Course } from './lesson';
import { listen, NO_VOICE, type Voice, type VoiceState } from './voice';
import { createWorld, currentTask, expected, H, HEARTS, isOver, progress, step, targetAt, W, type Input, type World } from './world';

const MAX_DT = 1 / 30;
const MOVE_ZONE = 1180;
const DRAG_START = 40;
const FEW_PADS = 4;
const DRAG_GAIN = 1.5;
const BLANK = '___';
const LONG_PROMPT = 22;
const STORE = 'oki-hook-course';
const SOUND_DELAY = 350;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('game');
const ctx = canvas.getContext('2d')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rival = readChallenge(location.search);
const keys = new Set<string>();

let fx: Fx = NO_FX;
let running = false;
let aim = { x: W / 2, y: 520 };
let moveTo: number | null = null;
let usesMouse = false;
let picked: number | null = null;
let soundTimer = 0;
let shownPads = '';
let wantsVoice = false;
const isTouch = matchMedia('(pointer: coarse)').matches;
let touch: { id: number; x: number; y: number; catX: number; moved: boolean } | null = null;
let fire: Input['fire'] = null;
let voice: Voice = NO_VOICE;
let isWaiting = false;
let voiceOn = false;
let course: Course = rival ? { lang: rival.lang, level: rival.level, lesson: rival.lesson, canHear: true } : savedCourse();
let world: World = createWorld(course, Math.random);
let shownTask = -1;

const text = (id: string, value: string) => {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
};

const speech = () => LANGS.find((l) => l.id === course.lang)!.speech;
const isDuel = () => rival !== null && rival.lesson === course.lesson && rival.lang === course.lang && rival.level === course.level;

/** Opens a task: instruction, picture and sound. The sentence itself is kept up to date by syncHud. */
function showTask(): void {
  shownTask = world.index;
  const { kind, word, answer } = currentTask(world);
  const hasMeaning = meaning(word, course.lang) !== '';
  const hasPicture = kind === 'learn' || (!hasMeaning && (kind === 'translate' || kind === 'fill'));
  const isAudio = kind === 'listen' || kind === 'dictate' || kind === 'learn';
  text('ask', t[kind]);
  $('task-img').hidden = !hasPicture;
  if (hasPicture) $<HTMLImageElement>('task-img').src = `/art/${word}.webp`;
  $('sound').hidden = !isAudio || !course.canHear;
  window.clearTimeout(soundTimer);
  if ($('sound').hidden) hush();
  else soundTimer = window.setTimeout(() => pronounce(answer.join(' '), speech()), SOUND_DELAY);
}

const sentence = (words: readonly string[]) => words.join(' ').replace(/^./u, (c) => c.toUpperCase());
function promptText(): { main: string; sub: string } {
  const { kind, word, answer } = currentTask(world);
  const translation = phraseMeaning(word, course.lang, course.level);
  const name = nameOf(word, course.lang);
  switch (kind) {
    case 'learn': return { main: name, sub: meaning(word, course.lang) };
    case 'listen': return { main: '', sub: '' };
    case 'translate': return { main: meaning(word, course.lang), sub: '' };
    case 'fill': return { main: sentence(phraseOf(word, course).map((w) => (w === name ? (world.built[0] ?? BLANK) : w))), sub: translation };
    case 'dictate': return { main: sentence(answer.map((_, i) => world.built[i] ?? BLANK)), sub: '' };
    case 'build': return { main: sentence(answer.map((w, i) => world.built[i] ?? (translation ? BLANK : w))), sub: translation };
  }
}

function syncFeedback(): void {
  const f = world.feedback;
  $('feedback').hidden = !f;
  if (!f) return;
  $('feedback').dataset.right = String(f.right);
  const { kind, word } = currentTask(world);
  const isBuild = isPhrase(kind);
  const sense = !isBuild ? meaning(word, course.lang) : f.right ? phraseMeaning(word, course.lang, course.level) : '';
  text('fb-title', f.right ? `${t.right} +${f.xp} XP` : t.wrong);
  text('fb-text', f.right ? [f.answer, sense].filter(Boolean).join(' · ') : `${isBuild ? t.next : t.answer} ${[f.answer, sense].filter(Boolean).join(' · ')}`);
}

function pad(id: number, word: string, art: string | null): HTMLButtonElement {
  const { kind } = currentTask(world);
  const b = document.createElement('button');
  b.dataset.id = String(id);
  if (art && !usesSigns(kind)) {
    const img = new Image(80, 80);
    img.src = `/art/${art}.webp`;
    img.alt = meaning(art, course.lang) || word;
    b.append(img);
  }
  if (kind !== 'listen') b.append(word);
  const choose = () => {
    if (world.feedback || world.hook.phase !== 'idle') return;
    picked = id;
    fire = 'pick';
  };
  // pointerdown also works while another finger is moving the cat; click covers keyboards.
  b.onpointerdown = choose;
  b.onclick = (e) => e.detail === 0 && choose();
  return b;
}

/** On touch screens without voice, the answers sit under the thumb and the hook aims itself. */
function syncPads(): void {
  const isShown = isTouch && !voiceOn;
  const items = isShown ? world.ents.filter((e) => e.word !== BOMB).sort((a, b) => a.id - b.id) : [];
  const key = `${world.index}:${items.map((e) => e.id).join()}`;
  $('hud').classList.toggle('touch', isShown);
  $('pads').classList.toggle('busy', world.hook.phase !== 'idle' || world.player.stun > 0);
  if (key === shownPads) return;
  shownPads = key;
  $('pads').dataset.cols = items.some((e) => !e.sign) ? '4' : items.length > FEW_PADS ? '3' : '2';
  $('pads').replaceChildren(...items.map((e) => pad(e.id, e.word, e.art)));
}

function syncHud(): void {
  if (world.index !== shownTask && world.index < world.tasks.length) showTask();
  const p = promptText();
  text('prompt', p.main);
  $('prompt').classList.toggle('long', p.main.length > LONG_PROMPT);
  text('meaning', p.sub);
  text('score', String(world.xp));
  text('hearts', '♥'.repeat(world.hearts) + '♡'.repeat(HEARTS - world.hearts));
  $('hearts').setAttribute('aria-label', `${world.hearts}/${HEARTS}`);
  const done = world.feedback?.right ? (world.index + 1) / world.tasks.length : progress(world);
  (($('bar').firstElementChild) as HTMLElement).style.transform = `scaleX(${done})`;
  $('bar').setAttribute('aria-valuenow', String(Math.round(done * 100)));
  syncFeedback();
  syncPads();
}

function wordChips(): void {
  const items = lessonWords(course.lesson).map((w) => {
    const b = document.createElement('button');
    b.className = world.weak.includes(w) ? 'chip weak' : 'chip';
    b.textContent = [nameOf(w, course.lang), meaning(w, course.lang)].filter(Boolean).join(' · ');
    b.onclick = () => pronounce(nameOf(w, course.lang), speech());
    return b;
  });
  $('words').replaceChildren(...items);
}

const passed = () => world.hearts > 0;
function finish(): void {
  running = false;
  voice.stop();
  window.clearTimeout(soundTimer);
  const duel = rival && isDuel() && (world.xp > rival.score ? `${t.beat} ${rival.score} XP` : `${rival.by} ${t.leads} ${rival.score} XP`);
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
  nolang: t.nolang,
  offline: t.offline,
  listening: t.listening,
  blocked: t.blocked,
  unsupported: t.unsupported,
};

function savedCourse(): Course {
  const fallback: Course = { lang: 'en', level: 0, lesson: 0, canHear: true };
  try {
    const [lang, level] = (localStorage.getItem(STORE) ?? '').split(':');
    return { ...fallback, lang: LANGS.find((l) => l.id === lang)?.id ?? 'en', level: LEVELS.find((l) => String(l) === level) ?? 0 };
  } catch {
    return fallback; // Storage can be blocked in private windows.
  }
}

function pick(next: Partial<Course>): void {
  course = { ...course, ...next, lesson: 0 };
  try {
    localStorage.setItem(STORE, `${course.lang}:${course.level}`);
  } catch {
    // The choice still applies to this visit.
  }
  drawPickers();
}

function picker(id: string, items: readonly { label: string; on: boolean; choose: () => void }[]): void {
  $(id).replaceChildren(...items.map((i) => {
    const b = document.createElement('button');
    b.textContent = i.label;
    b.setAttribute('aria-pressed', String(i.on));
    b.onclick = i.choose;
    return b;
  }));
}

function drawPickers(): void {
  picker('langs', LANGS.map((l) => ({ label: l.name, on: l.id === course.lang, choose: () => pick({ lang: l.id }) })));
  picker('levels', LEVELS.map((l) => ({ label: t[`level${l}`], on: l === course.level, choose: () => pick({ level: l }) })));
  text('lesson', `${t.lesson} ${course.lesson + 1}: ${lessonWords(course.lesson).map((w) => nameOf(w, course.lang)).join(', ')}`);
  text('goal', rival && isDuel() ? `${t.target} ${rival.score}` : '');
}

function start(useVoice: boolean): void {
  unlockAudio();
  voice.stop();
  voiceOn = wantsVoice = useVoice;
  isWaiting = false;
  shownTask = -1;
  course = { ...course, canHear: canPronounce(speech()) };
  world = createWorld(course, Math.random);
  fx = NO_FX;
  fire = picked = null;
  moveTo = null;
  running = true;
  $('start').hidden = $('result').hidden = true;
  $('hud').hidden = false;
  text('goal', rival && isDuel() ? `${t.target} ${rival.score}` : '');
  $('mic').dataset.state = useVoice ? 'wait' : 'off';
  text('heard', useVoice ? t.allow : t.tapMode);
  voice = useVoice
    ? listen({
        lang: course.lang,
        speech: speech(),
        onHeard: (said) => isWaiting || text('heard', `${t.heard} “${said.slice(-18)}”`),
        onState: (s) => {
          voiceOn = s === 'listening';
          $('mic').dataset.state = s;
          text('heard', VOICE_TEXT[s]);
        },
      })
    : NO_VOICE;
}

/** Throws when the expected word is in the queue, or ignores the microphone while the app itself is talking. */
function pollVoice(): void {
  if (!voiceOn) return;
  const isBusy = isSpeaking();
  if (isBusy !== isWaiting) {
    isWaiting = isBusy;
    $('mic').dataset.state = isBusy ? 'wait' : 'listening';
    text('heard', isBusy ? t.wait : t.listening);
  }
  if (isBusy || world.feedback) return voice.discard();
  const isReady = world.hook.phase === 'idle' && world.player.stun <= 0;
  if (isReady && voice.take(expected(world))) fire = 'voice';
}

function frame(now: number, last: number, art: Art): void {
  const dt = Math.min(MAX_DT, (now - last) / 1000);
  if (running) {
    pollVoice();
    const move = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
    world = step(world, dt, { move, aimX: aim.x, aimY: aim.y, fire, moveTo, pick: picked }, Math.random);
    fire = picked = null;
    for (const e of world.events) {
      play(e.sound);
      // Speaking mutes the microphone, so in voice mode a phrase is read out only when it is complete.
      if (e.word && (e.sound === 'win' || !voiceOn)) pronounce(e.word, speech());
    }
    syncHud();
  }
  fx = stepFx(fx, running ? world.events : [], dt, course.lang);
  draw(ctx, art, world, fx, usesMouse && !voiceOn ? aim : null, calm, running);
  if (running && isOver(world)) finish();
  requestAnimationFrame((n) => frame(n, now, art));
}

function toWorld(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

async function share(): Promise<void> {
  const name = $<HTMLInputElement>('name').value;
  const url = challengeUrl(location.href, { score: world.xp, by: name, lesson: course.lesson, lang: course.lang, level: course.level });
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

/** A tap that hits nothing is ignored, so a finger near the river never wastes a throw. */
function tapAt(p: { x: number; y: number }): void {
  const target = targetAt(world, p.x, p.y);
  if (!target || world.hook.phase !== 'idle') return;
  picked = target.id;
  fire = 'pick';
}

function bind(): void {
  canvas.onpointermove = (e) => {
    const p = toWorld(e);
    usesMouse = e.pointerType === 'mouse';
    if (usesMouse && p.y < MOVE_ZONE) aim = p;
    if (usesMouse && p.y >= MOVE_ZONE && e.buttons) moveTo = p.x;
    if (touch?.id !== e.pointerId) return;
    const dx = p.x - touch.x;
    const moved = touch.moved || Math.abs(dx) > DRAG_START;
    touch = { ...touch, moved };
    if (moved) moveTo = touch.catX + dx * DRAG_GAIN;
  };
  canvas.onpointerdown = (e) => {
    const p = toWorld(e);
    canvas.setPointerCapture(e.pointerId);
    usesMouse = e.pointerType === 'mouse';
    if (!usesMouse) {
      if (touch) return tapAt(p); // A second finger answers while the first one moves the cat.
      touch = { id: e.pointerId, ...p, catX: world.player.x, moved: false };
      return;
    }
    if (p.y >= MOVE_ZONE) {
      moveTo = p.x;
      return;
    }
    aim = p;
    fire = 'click';
  };
  // A finger that slid was moving the cat; a short tap throws the hook.
  canvas.onpointerup = (e) => {
    if (touch && touch.id !== e.pointerId) return;
    if (touch && !touch.moved) tapAt(touch);
    touch = null;
    moveTo = null;
  };
  canvas.onpointercancel = (e) => {
    if (touch && touch.id !== e.pointerId) return;
    touch = null;
    moveTo = null;
  };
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
    if (passed()) course = { ...course, lesson: (course.lesson + 1) % LESSONS.length };
    start(wantsVoice);
  };
  $('sound').onclick = () => pronounce(currentTask(world).answer.join(' '), speech());
  $('sound').setAttribute('aria-label', t.repeat);
  $('share').onclick = () => void share();
  $('menu').onclick = () => {
    $('result').hidden = true;
    $('start').hidden = false;
    drawPickers();
  };
  $('oki').onclick = () => text('oki', t.okiMock);
}

async function boot(): Promise<void> {
  document.documentElement.lang = ui;
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) el.textContent = t[el.dataset.t as keyof typeof t];
  $<HTMLInputElement>('name').placeholder = t.name;
  $('name').setAttribute('aria-label', t.name);
  if ('speechSynthesis' in window) speechSynthesis.getVoices(); // Starts loading the list that canPronounce needs.
  drawPickers();
  canvas.width = W;
  canvas.height = H;
  bind();
  if (rival) {
    text('challenge', `${rival.by} ${t.scored} ${rival.score} XP. ${t.dare}`);
    $('challenge').hidden = false;
  }
  const [art] = await Promise.all([loadArt(), document.fonts.load('700 84px Fredoka'), document.fonts.load('800 72px Nunito', 'словоәіқ')]);
  requestAnimationFrame((n) => frame(n, n, art));
}
boot().catch((err: unknown) => {
  console.error(err);
  text('tagline', t.failed);
});

// Lets tools/shots.mjs play the lesson; present only in `vite build --mode debug`, never in production builds.
if (import.meta.env.MODE === 'debug') Object.assign(window, { okiDebug: () => ({ world, want: expected(world), kind: currentTask(world).kind, answer: currentTask(world).answer }) });

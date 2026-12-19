import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/800.css';
import './style.css';
import { canPronounce, hush, isSpeaking, play, pronounce, silence, wake, unlockAudio } from './audio';
import { challengeUrl, readChallenge } from './challenge';
import { dragTo, startDrag, type Drag } from './drag';
import { draw, loadArt, NO_FX, stepFx, type Art, type Fx } from './render';
import { hasArt, LANGS, LESSONS_PER_LEVEL, LEVELS } from './content';
import { explain, meaning, phraseMeaning, t, ui } from './i18n';
import { isLastInLevel, isPhrase, lessonOf, lessonWords, nextCourse, nameOf, phraseOf, type Course } from './lesson';
import { platformOf, requestMic } from './mic';
import { canListen, listen, NO_VOICE, type Voice, type VoiceState } from './voice';
import { createWorld, currentTask, expected, H, HEARTS, isOver, progress, step, targetAt, W, type Input, type World } from './world';

const MAX_DT = 1 / 30;
const MOVE_ZONE = 1180;
const BLANK = '___';
const LONG_PROMPT = 22;
const STORE = 'oki-hook-course';
const OKI_SITE = 'https://okilang.app';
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
let shownHearts = HEARTS;
let wantsVoice = false;
let touch: { id: number; x: number; y: number; drag: Drag } | null = null;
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
  const hasPicture = hasArt(word) && (kind === 'learn' || (!hasMeaning && (kind === 'translate' || kind === 'fill')));
  const isAudio = kind === 'listen' || kind === 'dictate' || kind === 'learn';
  text('ask', kind === 'translate' && !hasMeaning ? t.match : t[kind]);
  $('task-img').hidden = !hasPicture;
  if (hasPicture) $<HTMLImageElement>('task-img').src = `/art/${word}.webp`;
  $('sound').hidden = !isAudio || !course.canHear;
  window.clearTimeout(soundTimer);
  soundTimer = 0;
  if ($('sound').hidden) hush();
  else soundTimer = window.setTimeout(() => {
    soundTimer = 0;
    pronounce(answer.join(' '), speech());
  }, SOUND_DELAY);
}

const sentence = (words: readonly string[]) => words.join(' ').replace(/^./u, (c) => c.toUpperCase());
function promptText(): { main: string; sub: string } {
  const { kind, word, answer } = currentTask(world);
  const translation = phraseMeaning(word, course.lang);
  const name = nameOf(word, course.lang);
  switch (kind) {
    case 'learn': return { main: name, sub: explain(word, course.lang) };
    case 'listen': return { main: '', sub: '' };
    case 'translate': return { main: explain(word, course.lang), sub: '' };
    case 'fill': return { main: sentence(phraseOf(word, course.lang).map((w) => (w === name ? (world.built[0] ?? BLANK) : w))), sub: translation || explain(word, course.lang) };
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
  const sense = !isBuild ? meaning(word, course.lang) : f.right ? phraseMeaning(word, course.lang) : '';
  text('fb-title', f.right ? `${t.right} +${f.xp} XP` : t.wrong);
  text('fb-text', f.right ? [f.answer, sense].filter(Boolean).join(' · ') : `${isBuild ? t.next : t.answer} ${[f.answer, sense].filter(Boolean).join(' · ')}`);
}

function syncHud(): void {
  if (world.index !== shownTask && world.index < world.tasks.length) showTask();
  const p = promptText();
  text('prompt', p.main);
  $('prompt').classList.toggle('long', p.main.length > LONG_PROMPT);
  text('meaning', p.sub);
  text('score', String(world.xp));
  if (world.hearts !== shownHearts) {
    if (!calm && world.hearts < shownHearts) $('hearts').animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 350);
    shownHearts = world.hearts;
  }
  text('hearts', '♥'.repeat(world.hearts) + '♡'.repeat(HEARTS - world.hearts));
  $('hearts').setAttribute('aria-label', `${world.hearts}/${HEARTS}`);
  const done = world.feedback?.right ? (world.index + 1) / world.tasks.length : progress(world);
  (($('bar').firstElementChild) as HTMLElement).style.transform = `scaleX(${done})`;
  $('bar').setAttribute('aria-valuenow', String(Math.round(done * 100)));
  syncFeedback();
}

function wordChips(): void {
  const items = lessonWords(course).map((w) => {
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
  soundTimer = 0;
  const duel = rival && isDuel() && (world.xp > rival.score ? `${t.beat} ${rival.score} XP` : `${rival.by} ${t.leads} ${rival.score} XP`);
  text('result-title', !passed() ? t.over : duel || t.done);
  text('result-score', String(world.xp));
  const tried = world.index + world.mistakes;
  text('result-accuracy', `${tried ? Math.round((Math.max(0, tried - world.mistakes) / tried) * 100) : 0}%`);
  text('result-time', `${Math.floor(world.t / 60)}:${String(Math.floor(world.t % 60)).padStart(2, '0')}`);
  text('next', !passed() ? t.again : isLastInLevel(course) && course.level < 2 ? t.nextLevel : t.nextLesson);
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
    const [lang, level, lesson] = (localStorage.getItem(STORE) ?? '').split(':');
    return { ...fallback, lang: LANGS.find((l) => l.id === lang)?.id ?? 'en', level: LEVELS.find((l) => String(l) === level) ?? 0, lesson: Number(lesson) < LESSONS_PER_LEVEL && /^\d$/.test(lesson ?? '') ? Number(lesson) : 0 };
  } catch {
    return fallback; // Storage can be blocked in private windows.
  }
}

/** Remembers the place, so the next visit continues from the same lesson. */
function saveCourse(next: Course): void {
  course = next;
  try {
    localStorage.setItem(STORE, `${course.lang}:${course.level}:${course.lesson}`);
  } catch {
    // The choice still applies to this visit.
  }
}

function pick(next: Partial<Course>): void {
  saveCourse({ ...course, ...next, lesson: 0 });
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
  text('about', t[`about${course.level}`]);
  text('lesson', `${t.lesson} ${course.lesson + 1}/${LESSONS_PER_LEVEL}: ${lessonOf(course).theme[ui]}`);
  text('goal', rival && isDuel() ? `${t.target} ${rival.score}` : '');
}

const MIC_STEPS = { ios: t.micIos, android: t.micAndroid, desktop: t.micDesktop } as const;
function showMicHelp(message: string): void {
  running = false;
  voice.stop();
  hush();
  $('start').hidden = $('result').hidden = $('hud').hidden = true;
  text('mic-text', message);
  $('mic-help').hidden = false;
}

/** Asks for the microphone before every voice lesson, so the lesson never starts deaf. */
async function startWithVoice(): Promise<void> {
  unlockAudio(); // Must happen inside the tap, before waiting for the answer.
  if (!canListen()) return showMicHelp(t.micBrowser);
  const buttons = ['play-voice', 'mic-retry', 'next'].map((id) => $<HTMLButtonElement>(id));
  buttons.forEach((b) => (b.disabled = true));
  text('play-voice', t.allow);
  const access = await requestMic(navigator.mediaDevices);
  buttons.forEach((b) => (b.disabled = false));
  text('play-voice', t.voice);
  if (access === 'granted') return start(true);
  showMicHelp(access === 'missing' ? t.micMissing : MIC_STEPS[platformOf(navigator.userAgent)]);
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
  $('start').hidden = $('result').hidden = $('mic-help').hidden = true;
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
          if (s === 'blocked') return showMicHelp(MIC_STEPS[platformOf(navigator.userAgent)]);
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
  // Phones beep at every switch, so the microphone stays closed from the throw that completes an answer until the next task has been read out.
  const isLastThrow = world.hook.phase !== 'idle' && world.built.length >= currentTask(world).answer.length - 1;
  const isBusy = soundTimer !== 0 || isSpeaking() || isLastThrow || world.feedback?.right === true;
  if (isBusy !== isWaiting) {
    isWaiting = isBusy;
    if (isBusy) voice.pause();
    else voice.resume();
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

/** The strips around the game also move the cat: on tall phones the thumb rests there. */
const isField = (e: Event) => e.target === canvas || (running && e.target === document.body);

function bind(): void {
  // Stops the browser from scrolling or going back a page; pointer events still arrive.
  document.addEventListener('touchstart', (e) => {
    if (running && isField(e) && e.cancelable) e.preventDefault();
  }, { passive: false });
  const field = document.body;
  field.onpointermove = (e) => {
    const p = toWorld(e);
    usesMouse = e.pointerType === 'mouse';
    if (usesMouse && p.y < MOVE_ZONE) aim = p;
    if (usesMouse && p.y >= MOVE_ZONE && e.buttons) moveTo = p.x;
    if (touch?.id !== e.pointerId) return;
    touch = { ...touch, drag: dragTo(touch.drag, p.x) };
    if (touch.drag.moved) moveTo = touch.drag.to;
  };
  field.onpointerdown = (e) => {
    if (!isField(e) || (e.pointerType === 'mouse' && e.target !== canvas)) return;
    const p = toWorld(e);
    canvas.setPointerCapture(e.pointerId);
    usesMouse = e.pointerType === 'mouse';
    if (!usesMouse) {
      if (touch) return tapAt(p); // A second finger answers while the first one moves the cat.
      touch = { id: e.pointerId, ...p, drag: startDrag(p.x, world.player.x) };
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
  field.onpointerup = (e) => {
    if (touch && touch.id !== e.pointerId) return;
    if (touch && !touch.drag.moved) tapAt(touch);
    touch = null;
    moveTo = null;
  };
  field.onpointercancel = (e) => {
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
  addEventListener('pagehide', silence);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return silence();
    wake();
    // Says the task again, because its sound may have been cut off.
    if (running && !world.feedback && !$('sound').hidden) pronounce(currentTask(world).answer.join(' '), speech());
  });
  $('play-voice').onclick = $('mic-retry').onclick = () => void startWithVoice();
  $('mic-skip').onclick = () => start(false);
  $('play-tap').onclick = () => start(false);
  $('next').onclick = () => {
    if (passed()) saveCourse(nextCourse(course));
    if (wantsVoice) void startWithVoice();
    else start(false);
  };
  $('sound').onclick = () => pronounce(currentTask(world).answer.join(' '), speech());
  $('sound').setAttribute('aria-label', t.repeat);
  $('share').onclick = () => void share();
  $('menu').onclick = () => {
    $('result').hidden = true;
    $('start').hidden = false;
    drawPickers();
  };
  $<HTMLAnchorElement>('oki').href = `${OKI_SITE}/${ui}`;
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

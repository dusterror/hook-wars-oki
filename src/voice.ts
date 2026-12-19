import type { Lang } from './content';
import { discard, hear, SILENCE, take, type Hearing } from './hearing';
import { tokens } from './words';

type Alt = { transcript: string };
type ResultEvent = { resultIndex: number; results: ArrayLike<ArrayLike<Alt>> };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: ResultEvent) => void) | null; onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null; onstart: (() => void) | null;
  start(): void; abort(): void;
};
export type VoiceState = 'listening' | 'blocked' | 'unsupported' | 'nolang' | 'offline';
type Options = { lang: Lang; speech: string; onHeard: (text: string) => void; onState: (s: VoiceState) => void };
export type Voice = {
  /** True once when the expected word has been said; the words after it stay queued. */
  take: (expected: string) => boolean;
  discard: () => void;
  /** Switches recognition off while the app speaks, so that it never hears itself, not even late. */
  pause: () => void;
  resume: () => void;
  stop: () => void;
};
export const NO_VOICE: Voice = { take: () => false, discard: () => {}, pause: () => {}, resume: () => {}, stop: () => {} };

const RESTART_MS = 30;
const RETRY_MS = 400;
const MAX_RETRY_MS = 5000;
const OFFLINE_AFTER = 3;
const CHECK_MS = 5000;
const STALLED_MS = 20000;
const FATAL = ['not-allowed', 'service-not-allowed', 'audio-capture'];
/** Phones start a new session after every phrase; numbering sessions keeps the words still in the queue. */
const SESSION_SIZE = 10000;

const findApi = () => {
  const scope = window as unknown as Record<string, (new () => Recognition) | undefined>;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
};
export const canListen = (): boolean => findApi() !== undefined;

/** Keeps listening and queues words; interim results are used so the hook flies without waiting for a pause. */
export function listen(o: Options): Voice {
  const Api = findApi();
  if (!Api) {
    o.onState('unsupported');
    return NO_VOICE;
  }
  let heard: Hearing = SILENCE;
  let state: VoiceState | null = null;
  let isActive = true;
  let isOpen = false;
  let isStarted = false;
  let isPaused = false;
  let session = 0;
  let failures = 0;
  let lastSign = 0;
  let timer = 0;
  const rec = new Api();
  rec.lang = o.speech;
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;

  const report = (next: VoiceState) => {
    if (state === next) return;
    state = next;
    o.onState(next);
  };
  const begin = () => {
    if (!isActive || isOpen || isPaused || document.hidden) return;
    try {
      rec.start();
      isOpen = true;
    } catch {
      schedule(RETRY_MS); // The previous session has not closed yet.
    }
  };
  const schedule = (ms: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(begin, ms);
  };
  const works = () => {
    failures = 0;
    lastSign = performance.now();
    report('listening');
  };
  rec.onstart = () => {
    session++;
    isStarted = true;
    lastSign = performance.now();
    if (failures === 0) report('listening');
  };
  rec.onresult = (e) => {
    if (isPaused || !isStarted) return; // Left over from a session that was switched off.
    works();
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const alts = Array.from(e.results[i]!, (a) => a.transcript);
      heard = hear(heard, session * SESSION_SIZE + i, alts.map(tokens), performance.now());
      o.onHeard(alts[0]?.trim() ?? '');
    }
  };
  rec.onerror = (e) => {
    if (document.hidden) return;
    if (e.error === 'no-speech') return works();
    if (e.error === 'network') {
      failures++;
      if (failures >= OFFLINE_AFTER) report('offline');
      return;
    }
    const noLanguage = e.error === 'language-not-supported';
    if (!noLanguage && !FATAL.includes(e.error)) return;
    close();
    report(noLanguage ? 'nolang' : 'blocked');
  };
  rec.onend = () => {
    isOpen = isStarted = false;
    schedule(failures ? Math.min(MAX_RETRY_MS, RETRY_MS * 2 ** failures) : RESTART_MS);
  };
  const reopen = () => {
    isOpen = isStarted = false;
    rec.abort();
    schedule(RETRY_MS);
  };
  // Browsers drop the microphone in the background and sometimes stop without saying so.
  const onVisibility = () => (document.hidden ? rec.abort() : reopen());
  const watchdog = window.setInterval(() => {
    if (isStarted && !document.hidden && performance.now() - lastSign > STALLED_MS) reopen();
  }, CHECK_MS);
  const close = () => {
    isActive = false;
    window.clearTimeout(timer);
    window.clearInterval(watchdog);
    document.removeEventListener('visibilitychange', onVisibility);
  };
  document.addEventListener('visibilitychange', onVisibility);
  begin();
  return {
    take: (expected) => {
      const rest = take(heard, expected, o.lang, performance.now());
      if (rest) heard = rest;
      return rest !== null;
    },
    discard: () => (heard = discard(heard)),
    pause: () => {
      isPaused = true;
      isStarted = false;
      heard = SILENCE;
      window.clearTimeout(timer);
      rec.abort();
    },
    resume: () => {
      isPaused = isOpen = false; // If the old session is still closing, start() fails and is tried again.
      schedule(RESTART_MS);
    },
    stop: () => {
      close();
      rec.onstart = rec.onresult = rec.onerror = rec.onend = null;
      rec.abort();
    },
  };
}

import type { Sound } from './world';

type Tone = { from: number; to: number; time: number; type: OscillatorType; gain: number; delay?: number };
const TONES: Record<Sound, readonly Tone[]> = {
  throw: [{ from: 220, to: 780, time: 0.18, type: 'sawtooth', gain: 0.07 }],
  hit: [{ from: 170, to: 50, time: 0.16, type: 'square', gain: 0.16 }, { from: 1400, to: 700, time: 0.09, type: 'triangle', gain: 0.12 }],
  good: [{ from: 660, to: 880, time: 0.14, type: 'triangle', gain: 0.16 }],
  bad: [{ from: 300, to: 130, time: 0.32, type: 'triangle', gain: 0.2 }],
  bomb: [{ from: 160, to: 32, time: 0.55, type: 'sawtooth', gain: 0.28 }, { from: 900, to: 60, time: 0.22, type: 'square', gain: 0.1 }],
  ouch: [{ from: 520, to: 90, time: 0.4, type: 'sawtooth', gain: 0.13 }],
  miss: [{ from: 420, to: 260, time: 0.14, type: 'sine', gain: 0.1 }],
  win: [523, 659, 784, 1047].map((f, i) => ({ from: f, to: f, time: 0.16, type: 'triangle' as const, gain: 0.16, delay: i * 0.07 })),
  windup: [{ from: 330, to: 440, time: 0.1, type: 'square', gain: 0.05 }, { from: 440, to: 550, time: 0.1, type: 'square', gain: 0.05, delay: 0.14 }],
};
let ctx: AudioContext | null = null;

/** Must be called from a user gesture so the browser allows sound. */
export function unlockAudio(): void {
  if (!ctx && 'speechSynthesis' in window) {
    // iPhones only allow later speech after something was spoken inside a tap.
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    speechSynthesis.speak(silent);
  }
  ctx ??= new AudioContext();
  void ctx.resume();
}
export function play(sound: Sound): void {
  if (!ctx || document.hidden) return;
  for (const t of TONES[sound]) {
    const at = ctx.currentTime + (t.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = t.type;
    osc.frequency.setValueAtTime(t.from, at);
    osc.frequency.exponentialRampToValueAtTime(t.to, at + t.time);
    gain.gain.setValueAtTime(t.gain, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + t.time);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + t.time);
  }
}
const ECHO_MS = 450;
const CANCEL_MS = 150;
/** A safety limit in case the browser never reports the end of a phrase; longer phrases get longer. */
const START_MS = 1500;
const PER_LETTER_MS = 150;
let quietAt = 0;
let current: SpeechSynthesisUtterance | null = null;
export const isSpeaking = (): boolean => performance.now() < quietAt;

const voiceFor = (speech: string) => speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(speech.slice(0, 2)));
/** Some devices have no Kazakh voice; reading it with another one would teach a wrong sound. */
export function canPronounce(speech: string): boolean {
  if (!('speechSynthesis' in window)) return false;
  const isListed = speechSynthesis.getVoices().length > 0;
  return isListed ? voiceFor(speech) !== undefined : !speech.startsWith('kk');
}

export function pronounce(phrase: string, speech: string): void {
  if (document.hidden || !canPronounce(speech)) return;
  const say = new SpeechSynthesisUtterance(phrase);
  say.lang = speech;
  say.voice = voiceFor(speech) ?? null;
  say.rate = 0.9;
  const limit = START_MS + phrase.length * PER_LETTER_MS;
  quietAt = performance.now() + limit;
  say.onstart = () => {
    if (current === say) quietAt = performance.now() + limit;
  };
  // A cancelled phrase also reports its end, so only the current one may reopen the microphone.
  say.onend = say.onerror = () => {
    if (current === say) quietAt = performance.now() + ECHO_MS;
  };
  current = say;
  speechSynthesis.cancel();
  speechSynthesis.speak(say);
}

export function hush(): void {
  if (!isSpeaking()) return;
  current = null;
  quietAt = performance.now() + CANCEL_MS;
  speechSynthesis.cancel();
}

/** Complete silence while the game is in the background or closed; the system voice would otherwise go on alone. */
export function silence(): void {
  current = null;
  quietAt = 0;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  void ctx?.suspend();
}
export const wake = (): void => void ctx?.resume();

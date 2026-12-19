import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { listen, type VoiceState } from './voice';

class FakeRecognition {
  static last: FakeRecognition;
  static starts = 0;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  start() { FakeRecognition.last = this; FakeRecognition.starts++; this.onstart?.(); }
  abort() { this.onend?.(); }
  say(text: string) { this.onresult?.({ resultIndex: 0, results: [[{ transcript: text }]] }); }
  fail(error: string) { this.onerror?.({ error }); this.onend?.(); }
}
let hidden = false;
let onVisibility = () => {};
const states: VoiceState[] = [];
const open = () => listen({ lang: 'en', speech: 'en-US', onHeard: () => {}, onState: (s) => states.push(s) });

beforeEach(() => {
  vi.useFakeTimers();
  FakeRecognition.starts = 0;
  states.length = 0;
  hidden = false;
  vi.stubGlobal('window', { SpeechRecognition: FakeRecognition, setTimeout, clearTimeout, setInterval, clearInterval });
  vi.stubGlobal('document', { get hidden() { return hidden; }, addEventListener: (_: string, f: () => void) => (onVisibility = f), removeEventListener: () => {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('words still in the queue survive a new session, as on phones', () => {
  const voice = open();
  FakeRecognition.last.say('my cat eats fish');
  expect(voice.take('my')).toBe(true);
  FakeRecognition.last.onend?.();
  vi.advanceTimersByTime(100);
  expect(FakeRecognition.starts).toBe(2);
  expect(['cat', 'eats', 'fish'].map(voice.take)).toEqual([true, true, true]);
});
test('without a connection it says so, slows down, and recovers', () => {
  open();
  for (let i = 0; i < 3; i++) {
    FakeRecognition.last.fail('network');
    vi.advanceTimersByTime(5000);
  }
  expect(states).toEqual(['listening', 'offline']);
  const before = FakeRecognition.starts;
  FakeRecognition.last.fail('network');
  vi.advanceTimersByTime(1000);
  expect(FakeRecognition.starts).toBe(before);
  vi.advanceTimersByTime(5000);
  FakeRecognition.last.say('fish');
  expect(states.at(-1)).toBe('listening');
});
test('it pauses in the background and listens again on return', () => {
  open();
  hidden = true;
  onVisibility();
  vi.advanceTimersByTime(10000);
  expect(FakeRecognition.starts).toBe(1);
  hidden = false;
  onVisibility();
  vi.advanceTimersByTime(1000);
  expect(FakeRecognition.starts).toBe(2);
});
test('a silent stall restarts the microphone', () => {
  open();
  vi.advanceTimersByTime(30000);
  expect(FakeRecognition.starts).toBe(2);
});
test('the app never hears itself, even when the result comes late', () => {
  const voice = open();
  voice.pause();
  FakeRecognition.last.say('cheese');
  voice.resume();
  FakeRecognition.last.say('cheese');
  expect(voice.take('cheese')).toBe(false);
  vi.advanceTimersByTime(1000);
  FakeRecognition.last.say('cheese');
  expect(voice.take('cheese')).toBe(true);
});
test('nothing restarts the microphone while the app speaks', () => {
  open().pause();
  vi.advanceTimersByTime(60000);
  expect(FakeRecognition.starts).toBe(1);
});
test('after stop nothing restarts', () => {
  open().stop();
  vi.advanceTimersByTime(60000);
  expect(FakeRecognition.starts).toBe(1);
});

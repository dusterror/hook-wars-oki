import type { Lang } from './content';
import { isSaid, tokens } from './words';

type Alt = { transcript: string };
type ResultEvent = { resultIndex: number; results: ArrayLike<ArrayLike<Alt>> };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: ResultEvent) => void) | null; onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null; onstart: (() => void) | null;
  start(): void; abort(): void;
};
export type VoiceState = 'listening' | 'blocked' | 'unsupported' | 'nolang';
type Options = { lang: Lang; speech: string; expected: () => string; isMuted: () => boolean; onWord: () => void; onHeard: (text: string) => void; onState: (s: VoiceState) => void };

const RESTART_MS = 250;
const FATAL = ['not-allowed', 'service-not-allowed', 'audio-capture'];

/** Listens for game words; interim results are used so the hook flies without waiting for a pause. */
export function listen(o: Options): () => void {
  const scope = window as unknown as Record<string, (new () => Recognition) | undefined>;
  const Api = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  if (!Api) {
    o.onState('unsupported');
    return () => {};
  }
  let active = true;
  let used = { index: -1, count: 0 };
  const rec = new Api();
  rec.lang = o.speech;
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  rec.onstart = () => {
    used = { index: -1, count: 0 };
    o.onState('listening');
  };
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const alts = Array.from(e.results[i]!, (a) => tokens(a.transcript));
      const skip = used.index === i ? used.count : 0;
      const fresh = alts.flatMap((t) => t.slice(skip));
      if (i < used.index || !fresh.length) continue;
      // Skip the app's own pronunciation picked up by the microphone.
      if (o.isMuted()) {
        used = { index: i, count: alts[0]!.length };
        continue;
      }
      o.onHeard(alts[0]!.slice(skip).join(' '));
      if (!isSaid(fresh, o.expected(), o.lang)) continue;
      used = { index: i, count: alts[0]!.length };
      o.onWord();
    }
  };
  rec.onerror = (e) => {
    const noLanguage = e.error === 'language-not-supported';
    if (!noLanguage && !FATAL.includes(e.error)) return;
    active = false;
    o.onState(noLanguage ? 'nolang' : 'blocked');
  };
  rec.onend = () => {
    if (active) window.setTimeout(() => active && rec.start(), RESTART_MS);
  };
  rec.start();
  return () => {
    active = false;
    rec.abort();
  };
}

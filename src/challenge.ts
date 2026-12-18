export type Challenge = { readonly score: number; readonly by: string; readonly lesson: number };
const MAX_LESSON = 99;
const MAX_SCORE = 999;
const MAX_NAME = 16;

export const cleanName = (raw: string): string => raw.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, MAX_NAME);

export function readChallenge(search: string): Challenge | null {
  const q = new URLSearchParams(search);
  const score = Number(q.get('beat'));
  if (!q.has('beat') || !Number.isInteger(score) || score < 0 || score > MAX_SCORE) return null;
  const lesson = Number(q.get('lesson') ?? 0);
  const isValid = Number.isInteger(lesson) && lesson >= 0 && lesson <= MAX_LESSON;
  return { score, lesson: isValid ? lesson : 0, by: cleanName(q.get('by') ?? '') || 'a friend' };
}

export function challengeUrl(base: string, c: Challenge): string {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('beat', String(c.score));
  url.searchParams.set('lesson', String(c.lesson));
  const by = cleanName(c.by);
  if (by) url.searchParams.set('by', by);
  return url.toString();
}

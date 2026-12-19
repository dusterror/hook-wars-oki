import { expect, test, vi } from 'vitest';
import { platformOf, requestMic } from './mic';

const failing = (name: string) => ({ getUserMedia: () => Promise.reject(Object.assign(new Error(name), { name })) });

test('asks every time and releases the microphone for the recogniser', async () => {
  const stop = vi.fn();
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
  expect([await requestMic({ getUserMedia }), await requestMic({ getUserMedia })]).toEqual(['granted', 'granted']);
  expect(getUserMedia).toHaveBeenCalledTimes(2);
  expect(stop).toHaveBeenCalledTimes(2);
});
test('tells a refusal from a missing microphone', async () => {
  expect([await requestMic(failing('NotAllowedError')), await requestMic(failing('NotFoundError'))]).toEqual(['denied', 'missing']);
});
test('leaves the question to the recogniser when the browser has no microphone API', async () => expect(await requestMic(undefined)).toBe('granted'));
test('knows which instructions to show', () => {
  expect(['Mozilla/5.0 (iPhone; CPU', 'Mozilla/5.0 (Linux; Android 14', 'Mozilla/5.0 (Macintosh'].map(platformOf)).toEqual(['ios', 'android', 'desktop']);
});

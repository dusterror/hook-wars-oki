export type MicAccess = 'granted' | 'denied' | 'missing';
export type Platform = 'ios' | 'android' | 'desktop';
const DENIED = ['NotAllowedError', 'SecurityError'];

export const platformOf = (agent: string): Platform => (/iPhone|iPad|iPod/.test(agent) ? 'ios' : /Android/.test(agent) ? 'android' : 'desktop');

/** Asks for the microphone on every voice start. The browser shows its question unless it already has an answer. */
export async function requestMic(devices: Pick<MediaDevices, 'getUserMedia'> | undefined): Promise<MicAccess> {
  if (!devices?.getUserMedia) return 'granted'; // The recogniser asks by itself.
  try {
    const stream = await devices.getUserMedia({ audio: true });
    // Only the permission is needed: an open stream would block the recogniser on phones.
    stream.getTracks().forEach((track) => track.stop());
    return 'granted';
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (DENIED.includes(name)) return 'denied';
    return name === 'NotFoundError' ? 'missing' : 'granted';
  }
}

// Plays whole lessons in Chrome. Serve a debug build first:
// npx vite build --mode debug --outDir /tmp/oki && npx vite preview --outDir /tmp/oki
// node tools/shots.mjs <url> <outdir>
import { chromium } from 'playwright-core';
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream', '--mute-audio'] });
const errors = [];
/** The system voice ignores --mute-audio, so speech is replaced: otherwise the bots talk through the speakers. */
const muteSpeech = () => {
  const spoken = (window.spoken = []);
  const fake = { getVoices: () => ['en-US', 'es-ES'].map((lang) => ({ lang })), cancel: () => (window.cancelled = (window.cancelled ?? 0) + 1), speak: (u) => { spoken.push(u.text); setTimeout(() => u.onend?.(), 900); } };
  Object.defineProperty(window, 'speechSynthesis', { value: fake });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
};
const WORLD = { w: 1152, h: 2048 };

async function lesson(name, query, viewport, useVoice, touchOnly = false, choose = []) {
  const page = await browser.newPage({ viewport, hasTouch: touchOnly, isMobile: touchOnly, permissions: ['microphone'] });
  await page.addInitScript(muteSpeech);
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.clock.install();
  await page.addInitScript(() => {
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.rec = this; window.said = 0; this.onstart(); } abort() { this.onend?.(); } };
  });
  await page.goto(url + query, { waitUntil: 'networkidle' });
  await page.clock.runFor(300);
  for (const label of choose) await page.getByRole('button', { name: label, exact: true }).click();
  await page.screenshot({ path: `${out}/${name}-start.png` });
  await page.click(useVoice ? '#play-voice' : '#play-tap');
  await page.waitForSelector('#hud:not([hidden])');
  const box = await page.locator('#game').boundingBox();
  const seen = new Set();
  let spokeAt = 0;
  const shot = async (id) => !seen.has(id) && (seen.add(id), page.screenshot({ path: `${out}/${name}-${id}.png` }));
  for (let turn = 0; turn < 200 && !(await page.isVisible('#result')); turn++) {
    await page.clock.runFor(250);
    const s = await page.evaluate(() => {
      const { world, want, kind, answer } = window.okiDebug();
      const slip = world.index === 2 && world.mistakes === 0;
      const e = world.ents.find((x) => (slip ? x.word !== want : x.word === want));
      const { rival, bomb, rivalHook, player } = world;
      const threat = bomb ? bomb.x : rival.windup > 0 || rivalHook.phase === 'out' ? rival.aimX : null;
      return { threat, next: rival.next, bomb: Boolean(bomb), catX: player.x, id: e?.id, kind, want, answer, feedback: world.feedback, idle: world.hook.phase === 'idle' && !world.player.stun, built: world.built.length, slip, at: e && { x: e.x, y: e.y - e.h / 2 } };
    });
    // Dodges like a player: away from the marked spot, towards the wider side.
    const isNear = s.threat !== null && Math.abs(s.catX - s.threat) < 300;
    const away = isNear ? (s.threat > WORLD.w / 2 ? 'KeyA' : 'KeyD') : null;
    for (const key of ['KeyA', 'KeyD']) await (key === away ? page.keyboard.down(key) : page.keyboard.up(key));
    if (s.bomb) await shot('bomb');
    if (s.feedback) await shot(s.feedback.right ? 'right' : 'wrong');
    if (s.feedback || !s.idle || !s.at) continue;
    if (s.kind !== 'build' || s.built === 2) await shot(s.kind);
    const to = [box.x + (s.at.x / WORLD.w) * box.width, box.y + (s.at.y / WORLD.h) * box.height];
    if (!useVoice || s.slip) await (touchOnly ? page.touchscreen.tap(to[0] + 12, to[1]) : page.mouse.click(...to));
    else if (s.built === 0 || turn - spokeAt > 30) {
      spokeAt = turn;
      // Phrases are said in one breath: the queue has to answer the rest.
      await page.evaluate((word) => {
        const n = window.said++;
        window.rec.onresult({ resultIndex: n, results: Array.from({ length: n + 1 }, () => [{ transcript: word }]) });
        window.rec.onend(); // Phones close the session after every phrase.
      }, s.answer.slice(s.built).join(' '));
    }
    await page.clock.runFor(500);
  }
  if (!(await page.isVisible('#result'))) {
    const left = await page.evaluate(() => {
      const { world, want, kind } = window.okiDebug();
      return JSON.stringify({ kind, want, index: world.index, of: world.tasks.length, built: world.built, t: world.t, age: world.taskAge, hook: world.hook.phase, stun: world.player.stun, feedback: world.feedback, hearts: world.hearts, mic: document.querySelector('#heard').textContent });
    });
    errors.push(`${name} did not finish: ${left}`);
  }
  await page.clock.runFor(300);
  await shot('result');
  const oki = await page.getAttribute('#oki', 'href');
  if (!/^https:\/\/okilang\.app\/(en|ru)$/.test(oki ?? '')) errors.push(`${name}: wrong Oki link ${oki}`);
  if (useVoice) console.log(name, 'recogniser language:', await page.evaluate(() => window.rec.lang));
  console.log(name, '|', await page.textContent('#result-title'), '| XP', await page.textContent('#result-score'), await page.textContent('#result-accuracy'), await page.textContent('#result-time'));
}
/** A refused microphone must lead to help, and "check again" must start the lesson. */
async function refused() {
  const page = await browser.newPage({ viewport: PHONE, permissions: ['microphone'] });
  await page.addInitScript(muteSpeech);
  page.on('pageerror', (e) => errors.push(`refused: ${e.message}`));
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.asked = 0;
    navigator.mediaDevices.getUserMedia = (c) => (window.asked++ ? real(c) : Promise.reject(new DOMException('no', 'NotAllowedError')));
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { this.onstart(); } abort() {} };
  });
  await page.goto(`${url}?lang=ru`, { waitUntil: 'networkidle' });
  await page.click('#play-voice');
  await page.waitForSelector('#mic-help:not([hidden])');
  await page.screenshot({ path: `${out}/refused.png` });
  await page.click('#mic-retry');
  await page.waitForSelector('#hud:not([hidden])');
  // In the background the game must stop talking and stay silent.
  const quiet = await page.evaluate(async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    const before = window.cancelled ?? 0;
    document.dispatchEvent(new Event('visibilitychange'));
    const count = window.spoken.length;
    document.querySelector('#sound').click();
    await new Promise((r) => setTimeout(r, 800));
    return window.cancelled > before && window.spoken.length === count;
  });
  if (!quiet) errors.push('refused: the game speaks in the background');
  console.log('refused | help shown, then started | asked', await page.evaluate(() => window.asked));
}
/** The recogniser hears the app itself and reports it late. A silent player must not get an answer out of that. */
async function echo() {
  const page = await browser.newPage({ viewport: PHONE, permissions: ['microphone'] });
  page.on('pageerror', (e) => errors.push(`echo: ${e.message}`));
  await page.addInitScript(() => {
    let session = 0;
    let live = null;
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() { session++; live = this; setTimeout(() => this.onstart?.(), 20); }
      abort() { session++; live = null; setTimeout(() => this.onend?.(), 20); }
    };
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [{ lang: 'en-US' }], cancel() {}, speak(u) {
      setTimeout(() => {
        u.onend?.();
        const heardIn = session;
        setTimeout(() => heardIn === session && live?.onresult({ resultIndex: 0, results: [[{ transcript: u.text }]] }), 900);
      }, 700);
    } } });
  });
  await page.goto(`${url}?lang=ru`, { waitUntil: 'networkidle' });
  await page.click('#play-voice');
  await page.waitForSelector('#hud:not([hidden])');
  await page.waitForTimeout(4000);
  const xp = await page.textContent('#score');
  if (xp !== '0') errors.push(`echo: the game answered itself, ${xp} XP`);
  console.log('echo | silent player has', xp, 'XP');
}
const PHONE = { width: 390, height: 700 };
const runs = await Promise.allSettled(process.env.ONLY === 'echo' ? [echo()] : [
  echo(),
  refused(),
  lesson('en', '?lang=en', PHONE, true, false, ['English', 'Beginner']),
  lesson('es', '?lang=ru&beat=90&by=Aida&learn=es&level=1&lesson=1', PHONE, true),
  lesson('touch', '?lang=en', PHONE, false, true, ['English', 'Advanced']),
]);
console.log('errors:', errors, runs.filter((r) => r.status === 'rejected').map((r) => r.reason.message.slice(0, 400)));
await browser.close();

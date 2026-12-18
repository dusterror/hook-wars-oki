// Plays whole lessons in Chrome against the dev server: node tools/shots.mjs <url> <outdir>
import { chromium } from 'playwright-core';
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
const WORLD = { w: 1152, h: 2048 };

async function lesson(name, query, viewport, useVoice) {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.clock.install();
  await page.addInitScript(() => {
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.rec = this; window.said = 0; this.onstart(); } abort() {} };
  });
  await page.goto(url + query, { waitUntil: 'networkidle' });
  await page.clock.runFor(300);
  await page.screenshot({ path: `${out}/${name}-start.png` });
  await page.click(useVoice ? '#play-voice' : '#play-tap');
  const box = await page.locator('#game').boundingBox();
  const seen = new Set();
  const shot = async (id) => !seen.has(id) && (seen.add(id), page.screenshot({ path: `${out}/${name}-${id}.png` }));
  for (let turn = 0; turn < 200 && !(await page.isVisible('#result')); turn++) {
    await page.clock.runFor(250);
    const s = await page.evaluate(() => {
      const { world, want, kind } = window.okiDebug();
      const slip = world.index === 2 && world.mistakes === 0;
      const e = world.ents.find((x) => (slip ? x.word !== want && x.word !== 'granny' : x.word === want));
      return { kind, want, feedback: world.feedback, idle: world.hook.phase === 'idle' && !world.player.stun, built: world.built.length, slip, at: e && { x: e.x, y: e.y - e.h / 2 } };
    });
    if (s.feedback) await shot(s.feedback.right ? 'right' : 'wrong');
    if (s.feedback || !s.idle || !s.at) continue;
    if (s.kind !== 'build' || s.built === 2) await shot(s.kind);
    const to = [box.x + (s.at.x / WORLD.w) * box.width, box.y + (s.at.y / WORLD.h) * box.height];
    if (!useVoice || s.slip) await page.mouse.click(...to);
    else {
      await page.mouse.move(...to);
      await page.evaluate((word) => {
        const n = window.said++;
        window.rec.onresult({ resultIndex: n, results: Array.from({ length: n + 1 }, () => [{ transcript: word }]) });
      }, s.want);
    }
    await page.clock.runFor(500);
  }
  await page.clock.runFor(300);
  await shot('result');
  console.log(name, '|', await page.textContent('#result-title'), '| XP', await page.textContent('#result-score'), await page.textContent('#result-accuracy'), await page.textContent('#result-time'));
}
const runs = await Promise.allSettled([
  lesson('ru', '?lang=ru&beat=90&by=Aida', { width: 390, height: 844 }, true),
  lesson('en', '?lang=en', { width: 1280, height: 800 }, false),
]);
console.log('errors:', errors, runs.filter((r) => r.status === 'rejected').map((r) => r.reason.message.slice(0, 400)));
await browser.close();

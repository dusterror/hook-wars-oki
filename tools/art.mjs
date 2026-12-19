// Renders tools/art/*.svg into transparent sprites in Chrome: node tools/art.mjs
import { chromium } from 'playwright-core';
import { readFile, writeFile } from 'node:fs/promises';
const HEIGHT = { rival: 480, bomb: 300 };
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
for (const [name, h] of Object.entries(HEIGHT)) {
  const svg = await readFile(`tools/art/${name}.svg`, 'utf8');
  const data = await page.evaluate(async ([src, height]) => {
    const img = new Image();
    img.src = `data:image/svg+xml;base64,${btoa(src)}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.height = height;
    c.width = Math.round((img.width * height) / img.height);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.9).split(',')[1];
  }, [svg, h]);
  await writeFile(`public/art/${name}.webp`, Buffer.from(data, 'base64'));
}
await browser.close();

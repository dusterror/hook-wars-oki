// Draws the picture that messengers show for a shared link: node tools/og.mjs
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
const data = async (path, type) => `data:${type};base64,${(await readFile(path)).toString('base64')}`;
const art = (name) => data(`public/art/${name}.webp`, 'image/webp');
const font = await data('node_modules/@fontsource/fredoka/files/fredoka-latin-700-normal.woff2', 'font/woff2');
const [bg, cat, rival, bread, bomb] = await Promise.all(['bg', 'cat', 'rival', 'bread', 'bomb'].map(art));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face{font-family:F;src:url(${font})}
body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;font:700 40px F;background:url(${bg}) center 42%/cover}
img,svg,h1,p{position:absolute;margin:0}
h1{left:56px;top:50px;font-size:138px;line-height:.92;color:#fff;-webkit-text-stroke:26px #4a2410;paint-order:stroke fill;filter:drop-shadow(0 10px 0 #4a2410)}
p{left:56px;top:356px;padding:14px 24px;font-size:31px;border-radius:26px;background:#fffaf0;border:6px solid #4a2410;color:#4a2410}
</style>
<svg width="1200" height="630"><path d="M757 420L965 150" stroke="#4a2410" stroke-width="16"/><path d="M757 420L965 150" stroke="#ffd23f" stroke-width="8" stroke-dasharray="16 6"/></svg>
<img src="${bread}" style="left:930px;top:30px;height:180px;transform:rotate(10deg)"><img src="${rival}" style="left:985px;top:262px;height:290px"><img src="${bomb}" style="left:590px;top:470px;height:130px;transform:rotate(-14deg)">
<img src="${cat}" style="left:735px;top:290px;height:350px">
<h1>Say it.<br>Hook it.</h1><p>A language game you play with your voice</p>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 86 });
await browser.close();

import type { Lang } from './content';
import { meaning, t } from './i18n';
import { wordsOf } from './content';
import { BOMB, bombSpot, CAT_FEET, CAT_H, catHand, H, RIVAL_FEET, RIVAL_H, currentTask, expected, isFirst, rivalHand, showsRival, W, type Ent, type GameEvent, type Hook, type World } from './world';

export type Art = Readonly<Record<string, HTMLImageElement>>;
type Bit = { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number };
type Floating = { x: number; y: number; life: number; text: string; color: string };
/** Large word shown over the river after a catch. */
type Banner = { word: string; sub: string; art: string | null; life: number };
const BANNER_TIME = 1.5;
export type Fx = { shake: number; bits: readonly Bit[]; labels: readonly Floating[]; banner: Banner | null };
export const NO_FX: Fx = { shake: 0, bits: [], labels: [], banner: null };

const MAX_BOARD_TEXT = 290;
const INK = '#4a2410';
const COLORS: Partial<Record<GameEvent['sound'], readonly string[]>> = {
  good: ['#ffd23f', '#fff6df'], win: ['#ffd23f', '#ff7a1a', '#58cc02', '#fff6df'], hit: ['#ffffff', '#ffd23f'], bomb: ['#ff7a1a', '#ffd23f', '#4a4458', '#ffffff'], ouch: ['#8d78b8', '#ffffff'], bad: ['#b9c2c9'],
};
const SHAKE: Partial<Record<GameEvent['sound'], number>> = { hit: 16, good: 10, bomb: 30, ouch: 30 };

export async function loadArt(): Promise<Art> {
  const names = ['bg', 'cat', 'rival', 'bomb', ...wordsOf(0)];
  const images = await Promise.all(names.map(async (n) => {
    const img = new Image();
    img.src = `/art/${n}.webp`;
    await img.decode();
    return [n, img] as const;
  }));
  return Object.fromEntries(images);
}

export function stepFx(fx: Fx, events: readonly GameEvent[], dt: number, learning: Lang): Fx {
  const bits = events.flatMap((e) => {
    const colors = COLORS[e.sound];
    if (!colors) return [];
    return Array.from({ length: 16 }, (_, i): Bit => {
      const a = (i / 16) * Math.PI * 2 + Math.random();
      const v = 200 + Math.random() * 460;
      return { x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 180, life: 0.6, color: colors[i % colors.length]!, size: 9 + Math.random() * 15 };
    });
  });
  const labels = events.filter((e) => e.label).map((e): Floating => ({ x: Math.max(400, Math.min(W - 400, e.x)), y: e.y - 60, life: 1.3, text: t[e.label!], color: e.label === 'rival' ? '#ffd23f' : e.label === 'heal' ? '#9cf05a' : '#ffffff' }));
  const caught = events.find((e) => (e.sound === 'good' || e.sound === 'win') && e.word && !e.word.includes(' '));
  const old = fx.banner && fx.banner.life > dt ? { ...fx.banner, life: fx.banner.life - dt } : null;
  return {
    banner: caught?.word ? { word: caught.word, sub: caught.art ? meaning(caught.art, learning) : '', art: caught.art ?? null, life: BANNER_TIME } : old,
    shake: Math.max(fx.shake * Math.exp(-9 * dt), ...events.map((e) => SHAKE[e.sound] ?? 0)),
    bits: [...fx.bits, ...bits].filter((b) => b.life > 0).map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt, vy: b.vy + 1100 * dt, life: b.life - dt })),
    labels: [...fx.labels, ...labels].filter((l) => l.life > 0).map((l) => ({ ...l, y: l.y - 90 * dt, life: l.life - dt })),
  };
}

type Pose = { x: number; feet: number; h: number; tilt?: number; squash?: number; flip?: boolean };
function sprite(c: CanvasRenderingContext2D, img: HTMLImageElement, p: Pose): void {
  const w = (img.width / img.height) * p.h;
  const s = p.squash ?? 1;
  c.save();
  c.translate(p.x, p.feet);
  c.fillStyle = 'rgba(30,50,20,.26)';
  c.beginPath();
  c.ellipse(0, 0, w * 0.4, p.h * 0.065, 0, 0, Math.PI * 2);
  c.fill();
  c.rotate(p.tilt ?? 0);
  c.scale((p.flip ? -1 : 1) / s, s);
  c.drawImage(img, -w / 2, -p.h, w, p.h);
  c.restore();
}

function rope(c: CanvasRenderingContext2D, from: { x: number; y: number }, h: Hook, color: string): void {
  const wave = h.phase === 'out' ? 14 : 0;
  const mid = { x: (from.x + h.x) / 2 + wave, y: (from.y + h.y) / 2 };
  const line = (style: string, width: number, dash: number[]) => {
    c.strokeStyle = style;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.quadraticCurveTo(mid.x, mid.y, h.x, h.y);
    c.stroke();
  };
  c.save();
  c.lineCap = 'butt';
  line(INK, 20, []);
  line(color, 12, [18, 5]);
  c.setLineDash([]);
  c.translate(h.x, h.y);
  c.rotate(Math.atan2(h.y - from.y, h.x - from.x) + Math.PI / 2);
  c.lineCap = c.lineJoin = 'round';
  // Crescent blade: thick at the bend, sharp at the tip.
  c.beginPath();
  c.moveTo(13, 14);
  c.lineTo(13, -40);
  c.bezierCurveTo(16, -150, -132, -150, -116, 2);
  c.bezierCurveTo(-98, -66, -18, -96, -13, -34);
  c.lineTo(-13, 14);
  c.closePath();
  c.fillStyle = '#c3ced9';
  c.strokeStyle = '#23202b';
  c.lineWidth = 9;
  c.fill();
  c.stroke();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(3, -44);
  c.bezierCurveTo(0, -112, -84, -118, -98, -56);
  c.stroke();
  c.fillStyle = '#8f5a2b';
  c.strokeStyle = '#23202b';
  c.beginPath();
  c.roundRect(-20, 2, 40, 26, 8);
  c.fill();
  c.stroke();
  c.restore();
}

function aimBeam(c: CanvasRenderingContext2D, w: World, aim: { x: number; y: number }): void {
  if (w.hook.phase !== 'idle' || w.player.stun > 0) return;
  const from = catHand(w.player.x);
  c.save();
  c.strokeStyle = 'rgba(255,255,255,.8)';
  c.lineWidth = 9;
  c.lineCap = 'round';
  c.setLineDash([4, 30]);
  c.lineDashOffset = -w.t * 90;
  c.beginPath();
  c.moveTo(from.x, from.y);
  c.lineTo(aim.x, aim.y);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(aim.x, aim.y, 40, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function stars(c: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  c.fillStyle = '#ffd23f';
  c.strokeStyle = INK;
  c.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    const a = t * 6 + (i * Math.PI * 2) / 3;
    c.beginPath();
    c.arc(x + Math.cos(a) * 90, y + Math.sin(a) * 24, 15, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
}

/** The circle the cat has to leave before the bomb goes off. */
function danger(c: CanvasRenderingContext2D, x: number, t: number): void {
  c.save();
  c.fillStyle = `rgba(220,38,60,${0.26 + 0.14 * Math.sin(t * 18)})`;
  c.strokeStyle = '#d7263d';
  c.lineWidth = 8;
  c.setLineDash([34, 20]);
  c.beginPath();
  c.ellipse(x, CAT_FEET, BOMB.blast, BOMB.blast * 0.32, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.restore();
}

function warning(c: CanvasRenderingContext2D, w: World): void {
  if (w.rival.windup <= 0) return;
  if (w.rival.next === 'bomb') return danger(c, w.rival.aimX, w.t);
  const from = rivalHand(w.rival.x);
  c.save();
  c.strokeStyle = `rgba(220,38,60,${0.3 + 0.25 * Math.sin(w.t * 30)})`;
  c.lineWidth = 60;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(from.x, from.y);
  c.lineTo(w.rival.aimX, CAT_FEET - CAT_H / 2);
  c.stroke();
  c.restore();
}

function outlined(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void {
  c.font = `700 ${size}px Fredoka, Nunito, sans-serif`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = size * 0.24;
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function nameTag(c: CanvasRenderingContext2D, w: World, e: Ent): void {
  if (e.sign || currentTask(w).kind === 'listen') return;
  const text = e.word;
  c.font = '700 38px Fredoka, Nunito, sans-serif';
  const width = c.measureText(text).width + 34;
  const x = Math.max(width / 2 + 8, Math.min(W - width / 2 - 8, e.x));
  c.fillStyle = '#fffaf0';
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.beginPath();
  c.roundRect(x - width / 2, e.y - 6, width, 50, 18);
  c.fill();
  c.stroke();
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.fillText(text, x, e.y + 32);
}

function sign(c: CanvasRenderingContext2D, e: Ent, x: number, feet: number, tilt: number): void {
  c.save();
  c.translate(x, feet);
  c.rotate(tilt);
  c.font = '700 54px Fredoka, Nunito, sans-serif';
  const size = Math.min(54, (54 * MAX_BOARD_TEXT) / c.measureText(e.word).width);
  c.font = `700 ${size}px Fredoka, Nunito, sans-serif`;
  const width = Math.max(150, c.measureText(e.word).width + 46);
  c.strokeStyle = INK;
  c.lineWidth = 7;
  c.fillStyle = '#8f5a2b';
  for (const dx of [-0.28, 0.28]) {
    c.beginPath();
    c.rect(dx * width - 9, -50, 18, 50);
    c.fill();
    c.stroke();
  }
  c.fillStyle = '#ffe9c2';
  c.beginPath();
  c.roundRect(-width / 2, -e.h, width, 88, 20);
  c.fill();
  c.stroke();
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.fillText(e.word, 0, -e.h + 62);
  c.restore();
}

function pointer(c: CanvasRenderingContext2D, w: World): void {
  const e = isFirst(w) && w.hook.phase === 'idle' ? w.ents.find((x) => x.word === expected(w)) : undefined;
  if (!e) return;
  const up = e.sign ? -1 : 1;
  const bounce = 30 + Math.abs(Math.sin(w.t * 5)) * 34;
  const y = e.sign ? e.y + bounce : e.y - e.h - bounce;
  c.fillStyle = '#ff4d0d';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 10;
  c.lineJoin = 'round';
  c.beginPath();
  for (const [dx, dy] of [[0, 0], [-50, -54], [-20, -54], [-20, -110], [20, -110], [20, -54], [50, -54]] as const) c.lineTo(e.x + dx, y + dy * up);
  c.closePath();
  c.stroke();
  c.fill();
}

function raft(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.fillStyle = 'rgba(255,255,255,.45)';
  c.beginPath();
  c.ellipse(x, y + 34, 215, 34, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? '#b8743a' : '#cf8a4a';
    c.beginPath();
    c.roundRect(x - 180 + (i % 2) * 10, y - 30 + i * 19, 350, 22, 10);
    c.fill();
    c.stroke();
  }
}

function ambience(c: CanvasRenderingContext2D, now: number): void {
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 16; i++) {
    const x = (i * 197 + now * (26 + (i % 4) * 14)) % (W + 120) - 60;
    const glow = Math.max(0, Math.sin(now * 2 + i * 1.9));
    c.beginPath();
    c.ellipse(x, 760 + ((i * 83) % 320), 34 * glow, 4, 0, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 4; i++) {
    const x = W / 2 + Math.sin(now * 0.35 + i * 2.1) * 520;
    const y = (i % 2 ? 1330 : 620) + Math.sin(now * 1.3 + i * 1.7) * 90;
    const flap = Math.abs(Math.sin(now * 11 + i)) * 18 + 4;
    c.fillStyle = ['#ffffff', '#ffd23f', '#ff9ab5', '#a7c8ff'][i]!;
    c.beginPath();
    c.ellipse(x - flap / 1.4, y, flap, 17, 0.5, 0, Math.PI * 2);
    c.ellipse(x + flap / 1.4, y, flap, 17, -0.5, 0, Math.PI * 2);
    c.fill();
  }
}

function banner(c: CanvasRenderingContext2D, art: Art, b: Banner): void {
  const age = BANNER_TIME - b.life;
  const pop = Math.min(1, age * 7) * (1 + 0.18 * Math.max(0, 1 - age * 4));
  c.save();
  c.globalAlpha = Math.min(1, b.life * 4);
  c.translate(W / 2, 930);
  c.scale(pop, pop);
  const img = b.art ? art[b.art] : undefined;
  if (img) c.drawImage(img, -(img.width / img.height) * 115, -330, (img.width / img.height) * 230, 230);
  const word = b.word.toUpperCase();
  outlined(c, word, 0, 60, Math.min(190, 1350 / word.length), '#ffd23f');
  if (b.sub) outlined(c, b.sub, 0, 150, 72, '#ffffff');
  c.restore();
}

const bob = (t: number, seed: number) => 1 + Math.sin(t * 9 + seed) * 0.035;

export function draw(c: CanvasRenderingContext2D, art: Art, w: World, fx: Fx, aim: { x: number; y: number } | null, calm: boolean, live: boolean): void {
  const s = calm ? 0 : fx.shake;
  c.save();
  c.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  c.drawImage(art.bg!, -20, -35, W + 40, H + 70);
  ambience(c, calm ? 0 : performance.now() / 1000);
  const scared = w.hook.phase === 'out';
  const walker = (e: Ent) => () => e.sign ? sign(c, e, e.x, e.y, Math.sin(w.t * 3 + e.id) * 0.03) : sprite(c, art[e.art!]!, { x: e.x, feet: e.y - (scared && !calm ? Math.abs(Math.sin(w.t * 20 + e.id)) * 26 : 0), h: e.h, squash: bob(w.t, e.id), tilt: Math.sin(w.t * 8 + e.id) * 0.05 });
  const rival = () => {
    raft(c, w.rival.x, RIVAL_FEET + Math.sin(w.t * 2) * 5);
    sprite(c, art.rival!, { x: w.rival.x, feet: RIVAL_FEET, h: RIVAL_H, squash: w.rival.windup > 0 ? 0.9 : bob(w.t, 9), tilt: w.rival.stun > 0 ? Math.sin(w.t * 25) * 0.12 : 0 });
  };
  if (live) [...w.ents.map((e) => ({ y: e.y, paint: () => { walker(e)(); nameTag(c, w, e); } })), ...(showsRival(w) ? [{ y: RIVAL_FEET, paint: rival }] : [])].sort((a, b) => a.y - b.y).forEach((x) => x.paint());
  if (live) pointer(c, w);
  if (w.rival.stun > 0) stars(c, w.rival.x, RIVAL_FEET - RIVAL_H, w.t);
  warning(c, w);
  if (w.bomb) danger(c, w.bomb.x, w.t);
  if (live && aim) aimBeam(c, w, aim);
  const lift = Math.sin((w.player.yank / 1.2) * Math.PI) * 300;
  sprite(c, art.cat!, { x: w.player.x, feet: CAT_FEET - lift, h: CAT_H, squash: w.hook.phase === 'out' ? 1.07 : bob(w.t, 0), tilt: w.player.stun > 0 ? Math.sin(w.t * 22) * 0.1 : 0 });
  if (w.bomb) {
    const at = bombSpot(w.bomb);
    const burning = Math.max(0, w.bomb.t - BOMB.fly) / BOMB.burn;
    sprite(c, art.bomb!, { x: at.x, feet: at.y + 20, h: 150 * (1 + burning * 0.25), tilt: burning ? Math.sin(w.t * 45) * 0.12 : w.bomb.t * 7 });
  }
  if (w.player.stun > 0) stars(c, w.player.x, CAT_FEET - CAT_H - lift, w.t);
  if (w.rivalHook.phase !== 'idle') rope(c, rivalHand(w.rival.x), w.rivalHook, '#ffb03a');
  if (w.hook.phase !== 'idle') {
    const e = w.hook.caught;
    if (e?.sign) sign(c, e, w.hook.x - 20, w.hook.y + 90, Math.sin(w.t * 30) * 0.15);
    else if (e) sprite(c, art[e.art!]!, { x: w.hook.x - 20, feet: w.hook.y + e.h * 0.75, h: e.h * 1.15, tilt: Math.sin(w.t * 30) * 0.2 });
    rope(c, catHand(w.player.x), w.hook, w.hook.sure ? '#ffd23f' : '#ffe2b0');
  }
  for (const b of fx.bits) {
    c.globalAlpha = Math.max(0, b.life / 0.6);
    c.fillStyle = b.color;
    c.fillRect(b.x, b.y, b.size, b.size);
  }
  c.globalAlpha = 1;
  if (fx.banner) banner(c, art, fx.banner);
  for (const l of fx.labels) {
    c.globalAlpha = Math.min(1, Math.max(0, l.life * 2));
    outlined(c, l.text, l.x, l.y, 72, l.color);
  }
  c.restore();
}

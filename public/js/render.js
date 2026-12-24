// Draws the storm: tissue-paper kites over the flat roofs of an old town.
import { SEGS, CLAP_AT, clamp, level } from './rules.js';
import { drawPlayer, drawRival, INK } from './kites.js';

const TAU = Math.PI * 2;
// top, middle, horizon, far roofs, near roofs
const SKIES = [
  ['#7f9bb0', '#b9cdc4', '#f6dcae', '#c39a86', '#6d4b5e'],
  ['#6d8fa6', '#a6c6bd', '#f8d08f', '#c98f76', '#74475a'],
  ['#77929a', '#b9c69c', '#f2d27c', '#b18f63', '#60503f'],
  ['#6f6f9c', '#b59ab4', '#f6b696', '#b27488', '#5a3555'],
  ['#8a7f96', '#d8a78c', '#fbd08a', '#c07a5a', '#6e3843'],
  ['#5f8391', '#93b8b4', '#dfdcae', '#7f9484', '#3f5359'],
  ['#66709a', '#9aa4c4', '#f3c4a6', '#94809e', '#483c62'],
  ['#5a5c85', '#a0788f', '#f29a6a', '#96566a', '#3f2a4c'],
];
const FONT = 'Rockwell, "Rockwell Nova", "Roboto Slab", "Noto Serif", Cambria, Georgia, serif'; // same as --gs-display
const BOLT = '#fff1a8';
export const COLORS = ['#c8324f', '#1f6f96'];
const SKINS = ['#f0c29a', '#c98a5e', '#e3a877', '#9c6644'];
const SHIRTS = ['#6f8f5a', '#8a6aa8', '#d08a3c', '#5b7f96', '#b5655a'];

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false });
    this.calm = false; this.bg = new Map(); this.clouds = new Map();
    this.reset(); this.time = 0;
  }
  reset() {
    this.fx = []; this.bits = []; this.pops = []; this.shake = 0; this.sky = -1; this.oldSky = -1; this.skyT = 1; this.names = new Map(); this.runX = {};
    this.folk = []; this.joy = 0; this.fear = 0; this.flash = 0; this.punch = 0; this.px = this.py = 0; this.happy = [0, 0];
  }

  size(W, H) {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (this.cv.width !== Math.round(w * d) || this.cv.height !== Math.round(h * d) || this.W !== W || this.H !== H) {
      this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
      this.bg.clear();
    }
    this.W = W; this.H = H; this.w = w; this.h = h; this.d = d;
    this.k = Math.min(w / W, h / H);
    this.big = clamp(0.74 / this.k, 1, 1.5); // numbers and calls stay readable on a phone
    this.ox = (w - W * this.k) / 2; this.oy = h - H * this.k;
  }

  // ---------- backdrop ----------
  backdrop(i) {
    if (this.bg.has(i)) return this.bg.get(i);
    const [top, mid, low, far, near] = SKIES[i];
    const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height;
    const g = c.getContext('2d'); g.scale(this.d, this.d);
    const { w, h, k } = this, floor = this.oy + (this.H - 62) * k;
    const sky = g.createLinearGradient(0, 0, 0, floor);
    sky.addColorStop(0, top); sky.addColorStop(0.55, mid); sky.addColorStop(1, low);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    let s = 91 + i * 37; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    // torn sheets of sky
    for (let n = 0; n < 4; n++) {
      const y = floor * (0.2 + n * 0.2); g.beginPath(); g.moveTo(0, h);
      g.lineTo(0, y);
      for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, y + Math.sin(x / (90 + n * 40) + n * 2 + i) * 16 * k * 2 + (r() - 0.5) * 3);
      g.lineTo(w, h); g.closePath(); g.fillStyle = `rgba(255,246,220,${0.07 + n * 0.02})`; g.fill();
    }
    const town = (base, tone, unit, tall, detail) => {
      let x = -20;
      g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = detail ? Math.max(1.5, 2.6 * k) : 0;
      while (x < w + 20) {
        const bw = unit * (0.7 + r() * 0.9), bh = tall * (0.25 + r() * 0.75);
        g.fillStyle = tone; g.fillRect(x, base - bh, bw + 1, h - base + bh);
        if (detail) {
          g.fillStyle = 'rgba(255,246,224,.16)'; g.fillRect(x, base - bh, bw * 0.3, h);
          g.strokeRect(x, base - bh, bw, h); g.fillStyle = tone;
        }
        const kind = r();
        if (kind < 0.18) { g.beginPath(); g.arc(x + bw / 2, base - bh, bw * 0.3, Math.PI, 0); g.fill(); g.fillRect(x + bw / 2 - 1, base - bh - bw * 0.42, 2, bw * 0.16); }
        else if (kind < 0.4) { g.fillRect(x + bw * 0.2, base - bh - unit * 0.24, unit * 0.3, unit * 0.2); g.fillRect(x + bw * 0.24, base - bh - unit * 0.06, 2, unit * 0.08); g.fillRect(x + bw * 0.2 + unit * 0.25, base - bh - unit * 0.06, 2, unit * 0.08); }
        else if (kind < 0.55) { g.fillRect(x + bw * 0.6, base - bh - unit * 0.5, 1.5, unit * 0.5); g.fillRect(x + bw * 0.6 - 6, base - bh - unit * 0.46, 13, 1.5); g.fillRect(x + bw * 0.6 - 4, base - bh - unit * 0.38, 9, 1.5); }
        if (detail) {
          for (let q = 0; q < 3; q++) if (r() < 0.6) { g.fillStyle = r() < 0.4 ? 'rgba(255,205,110,.75)' : 'rgba(30,15,40,.25)'; g.fillRect(x + bw * (0.15 + q * 0.28), base - bh + 12 + r() * 8, unit * 0.09, unit * 0.13); }
        }
        x += bw;
      }
    };
    town(floor - 4 * k, mix(far, low, 0.45), 58 * k + 8, 130 * k, false);
    town(floor + 6 * k, far, 84 * k + 10, 74 * k, true);
    // the roof everybody stands on
    g.fillStyle = near; g.fillRect(0, floor + 14 * k, w, h);
    g.fillStyle = 'rgba(255,246,224,.35)'; g.fillRect(0, floor + 14 * k, w, 7 * k);
    g.fillStyle = INK; g.fillRect(0, floor + 13 * k, w, Math.max(2, 3 * k)); g.fillRect(0, floor + 21 * k, w, Math.max(1, 1.6 * k));
    const windows = [];
    let x = -10;
    while (x < w) {
      const bw = (70 + r() * 90) * k; g.fillStyle = `rgba(20,8,30,${0.08 + r() * 0.12})`; g.fillRect(x, floor + 22 * k, bw, h);
      if (bw > 72 * k) windows.push({ x: (x + bw / 2 - this.ox) / k, seed: r() });
      x += bw;
    }
    // print dots, a little off the grid
    g.fillStyle = INK; g.globalAlpha = 0.055; g.beginPath();
    for (let y = 0, row = 0; y < h; y += 8, row++) for (let q = row % 2 ? 4 : 0; q < w; q += 8) { const px = q + r(), py = y + r(); g.moveTo(px + 1.1, py); g.arc(px, py, 1.1, 0, TAU); }
    g.fill(); g.globalAlpha = 1;
    c.windows = windows;
    this.bg.set(i, c);
    if (this.bg.size > 3) this.bg.delete(this.bg.keys().next().value);
    return c;
  }

  cloud(c) {
    let q = this.clouds.get(c.id);
    if (q) return q;
    const R = c.r, S = 1.5, w = R * 3, h = R * 2.3;
    const make = (cols) => {
      const cv = document.createElement('canvas'); cv.width = w * S; cv.height = h * S;
      const g = cv.getContext('2d'); g.scale(S, S); g.translate(w / 2, h / 2);
      let s = Math.floor(c.seed * 1e6) + 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      cols.forEach((col, n) => {
        const f = 1 - n * 0.2; g.beginPath();
        const N = 9, off = r() * 6;
        for (let i = 0; i <= N * 8; i++) {
          const a = (i / (N * 8)) * TAU, bump = Math.abs(Math.sin((a * N) / 2 + off)) * 0.17 + 0.9;
          const px = Math.cos(a) * R * f * bump + n * 5, py = Math.sin(a) * R * 0.72 * f * bump * (Math.sin(a) > 0 ? 0.88 : 1.05) - n * 4;
          i ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.closePath();
        if (!n) { g.save(); g.translate(5, 8); g.fillStyle = 'rgba(43,27,51,.2)'; g.fill(); g.restore(); }
        g.fillStyle = col; g.fill();
        if (!n) { g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
      });
      return cv;
    };
    q = { dark: make(['#5a5f86', '#474a72', '#34345c']), pale: make(['#e8e6e0', '#d8d9d8', '#c9ccd0']), w, h };
    this.clouds.set(c.id, q);
    if (this.clouds.size > 14) this.clouds.delete(this.clouds.keys().next().value);
    return q;
  }

  // ---------- effects ----------
  spark(x, y, n, col, sp = 200) {
    if (this.calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n && this.bits.length < 260; i++) {
      const a = Math.random() * TAU, v = sp * (0.3 + Math.random());
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.35 + Math.random() * 0.45, col, s: 3 + Math.random() * 4, r: Math.random() * 6 });
    }
  }
  pop(x, y, text, size = 26, col = '#fffaf0') {
    // Numbers that come up together stack instead of covering each other.
    for (let i = 0; i < 6 && this.pops.some((p) => p.t < 0.6 && Math.abs(p.x - x) < 130 && Math.abs(p.y - p.t * 46 - y) < (p.size + size) * 0.55 * this.big); i++) y -= 26;
    this.pops.push({ x, y, text, size, col, t: 0 }); if (this.pops.length > 14) this.pops.shift(); }
  bump(v) { if (!this.calm) this.shake = Math.min(1, Math.max(this.shake, v)); }
  add(o) { this.fx.push({ t: 0, ...o }); }

  // ---------- the town takes part ----------
  cheer(v = 1, i = -1) { this.joy = Math.max(this.joy, v); this.happy.forEach((_, q) => { if (i < 0 || q === i) this.happy[q] = 1.1; }); }
  scare(v = 1) { this.fear = Math.max(this.fear, v); this.light(v * 0.7); }
  /** Lightning lights up the houses. Never more than one flash at a time, and none with reduced motion. */
  light(v) { if (this.flash < 0.1) this.flash = Math.min(1, v); }
  /** A line is cut: it snaps back to its owner, who falls over, and the town cheers. */
  snap(e) {
    this.add({ type: 'snap', line: e.line, x: e.x, y: e.y, life: 0.55 });
    this.cheer(Math.min(1, 0.45 + e.k * 0.2 + e.n * 0.03), e.i);
    this.light(0.35 + e.n * 0.05 + e.k * 0.1);
    if (!this.calm) { this.punch = Math.min(1, 0.5 + e.n * 0.04 + e.k * 0.12); this.px = e.x; this.py = e.y; }
    if (e.hp <= 0) this.folk.push({ x: e.line[0].x, t: 0, id: e.id, life: 2.4, dir: e.x < e.line[0].x ? 1 : -1 });
  }
  fall(x, i, sooty) { this.folk.push({ x, t: 0, id: i, life: 1.15, mine: true, sooty, dir: 1 }); }

  person(x, y, col, o = {}) {
    const g = this.g, { T = 0, id = 0, run = 0, joy = 0, fear = 0, tx = x, ty = y - 200, n = 0, sooty = false, sit = 0, tilt = 0, hand = null } = o;
    const hop = joy > 0 ? Math.abs(Math.sin(T * 11 + id)) * 11 : run ? Math.abs(Math.sin(T * 16 + id)) * 3 : 0;
    g.save(); g.translate(x, y - (this.calm ? 0 : hop)); g.rotate(tilt); g.scale(1.12, 1.12 * (1 - fear * 0.22));
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = INK;
    const s = run ? Math.sin(T * 16 + id) * 9 : 4.5;
    g.lineWidth = 5; g.beginPath();
    if (sit) { g.moveTo(-3, -5); g.lineTo(13, -2); g.moveTo(3, -7); g.lineTo(15, -7); } else { g.moveTo(-s, 0); g.lineTo(0, -12); g.lineTo(s, 0); }
    // arms: one to the line, or both up
    const up = joy > 0 || fear > 0.3;
    if (up) { g.moveTo(-5, -24); g.lineTo(-13, -37); g.moveTo(5, -24); g.lineTo(13, -37); }
    else if (hand) { const a = Math.atan2(hand.y - y + 24, hand.x - x); g.moveTo(-3, -22); g.lineTo(Math.cos(a) * 17, -23 + Math.sin(a) * 17); g.moveTo(4, -20); g.lineTo(Math.cos(a) * 12, -21 + Math.sin(a) * 12); }
    else { g.moveTo(-6, -22); g.lineTo(-12, -12); g.moveTo(6, -22); g.lineTo(12, -12); }
    g.stroke();
    g.beginPath(); g.moveTo(-6, -27); g.lineTo(6, -27); g.lineTo(9, -9); g.lineTo(-9, -9); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 2.4; g.stroke();
    // head: looks at the kite
    const a = Math.atan2(ty - y + 34, tx - x), ex = Math.cos(a) * 2.6, ey = Math.sin(a) * 2.6;
    g.beginPath(); g.arc(0, -35, 9, 0, TAU); g.fillStyle = sooty ? '#4a3d4c' : SKINS[Math.floor(id) % 4]; g.fill(); g.stroke();
    g.beginPath(); g.arc(0, -36.500, 9, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fillStyle = INK; g.fill();
    if (n >= 5 || sooty) { g.lineWidth = 2; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(i * 3.4, -43); g.lineTo(i * 5.6, -50 - (i % 2 ? 0 : 3)); } g.stroke(); }
    g.fillStyle = sooty ? '#fffaf0' : INK;
    if (sit) { g.lineWidth = 1.6; g.strokeStyle = sooty ? '#fffaf0' : INK; g.beginPath(); for (const q of [-3.4, 3.4]) { g.moveTo(q - 1.7, -36); g.lineTo(q + 1.7, -32.600); g.moveTo(q + 1.7, -36); g.lineTo(q - 1.7, -32.600); } g.stroke(); }
    else { g.beginPath(); g.arc(-3 + ex, -34 + ey, 1.5, 0, TAU); g.arc(3 + ex, -34 + ey, 1.5, 0, TAU); g.fill(); if (up) { g.beginPath(); g.arc(ex * 0.6, -30, 2.2, 0, TAU); g.fill(); } }
    g.restore();
  }

  town(s, dt, T) {
    const g = this.g, floor = s.floor + 14, p = s.players.find((q) => q.dead <= 0) || s.players[0], windy = s.gusts.reduce((v, w) => (w.t > w.warn ? w.dir : v), 0);
    this.joy = Math.max(0, this.joy - dt / 1.9); this.fear = Math.max(0, this.fear - dt / 0.9); this.flash = Math.max(0, this.flash - dt * 3.2);
    this.happy = this.happy.map((v) => Math.max(0, v - dt));
    if (this.flash > 0 && !this.calm) { const l = g.createLinearGradient(0, floor - 260, 0, floor - 60); l.addColorStop(0, 'rgba(255,246,214,0)'); l.addColorStop(1, `rgba(255,246,214,${0.34 * this.flash})`); g.fillStyle = l; g.fillRect(-this.ox / this.k, floor - 260, this.w / this.k, 260); }
    // washing between two poles: hangs, flutters, stands straight out in a gust
    for (const [x0, n] of [[s.W * 0.13, 3], [s.W * 0.64, 4]]) {
      const x1 = x0 + n * 25 + 12;
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, floor); g.lineTo(x0, floor - 48); g.moveTo(x1, floor); g.lineTo(x1, floor - 48); g.stroke();
      g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0, floor - 46); g.quadraticCurveTo((x0 + x1) / 2, floor - 38, x1, floor - 46); g.stroke();
      for (let i = 0; i < n; i++) {
        const x = x0 + 9 + i * 25, sw = (this.calm ? 0 : Math.sin(T * (windy ? 9 : 2.2) + i) * (windy ? 3 : 2)) + windy * 13 + this.fear * 5;
        g.beginPath(); g.moveTo(x, floor - 43); g.lineTo(x + 17, floor - 42); g.lineTo(x + 17 + sw, floor - 21 - Math.abs(windy) * 6); g.lineTo(x + sw, floor - 20 - Math.abs(windy) * 6); g.closePath();
        g.fillStyle = ['#fff6e0', '#d98a7a', '#9db7a4', '#f1cf83'][i % 4]; g.fill(); g.lineWidth = 2; g.stroke();
      }
    }
    // neighbours at the windows: they come out for a cut and duck from thunder
    for (const w of this.backdrop(this.sky).windows) {
      const out = this.joy > w.seed * 0.75 && this.fear < 0.35, lit = out || this.flash > 0.15 || w.seed > 0.6, y = floor + 13;
      g.fillStyle = lit ? '#ffd58a' : '#4a3350'; g.fillRect(w.x - 14, y, 28, 30); g.lineWidth = 2.6; g.strokeStyle = INK; g.strokeRect(w.x - 14, y, 28, 30);
      if (out) {
        const b = this.calm ? 0 : Math.sin(T * 12 + w.seed * 9) * 3;
        g.lineWidth = 4; g.beginPath(); g.moveTo(w.x - 6, y + 24); g.lineTo(w.x - 13, y + 6 + b); g.moveTo(w.x + 6, y + 24); g.lineTo(w.x + 13, y + 6 - b); g.stroke();
        g.beginPath(); g.arc(w.x, y + 16, 7.500, 0, TAU); g.fillStyle = SKINS[Math.floor(w.seed * 40) % 4]; g.fill(); g.lineWidth = 2.2; g.stroke();
        g.fillStyle = INK; g.beginPath(); g.arc(w.x - 2.6, y + 14.500, 1.2, 0, TAU); g.arc(w.x + 2.6, y + 14.500, 1.2, 0, TAU); g.arc(w.x, y + 18.500, 2, 0, TAU); g.fill();
      } else { g.lineWidth = 2; g.beginPath(); g.moveTo(w.x, y); g.lineTo(w.x, y + 30); g.stroke(); }
    }
    this.cat(s.W * 0.92, floor, T, p);
  }
  /** The roof cat follows your kite with its eyes and hates thunder. */
  cat(x, y, T, p) {
    const g = this.g, f = this.fear, jump = this.calm ? 0 : Math.sin(Math.min(1, f) * Math.PI) * 16;
    g.save(); g.translate(x, y - jump); g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round';
    g.lineWidth = f > 0.1 ? 7 : 4.5; g.beginPath(); g.moveTo(11, -5); f > 0.1 ? g.lineTo(15, -32) : g.quadraticCurveTo(24, -4, 21 + (this.calm ? 0 : Math.sin(T * 1.7) * 3), -19); g.stroke();
    g.beginPath(); g.ellipse(2, -10, 11, f > 0.1 ? 13 : 10, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(-7, -21, 8.500, 0, TAU); g.moveTo(-15, -23); g.lineTo(-14, -34); g.lineTo(-7, -28); g.lineTo(0, -34); g.lineTo(1, -23); g.fill();
    const a = Math.atan2(p.y - y + 21, p.x - x), r = f > 0.1 ? 3.6 : 2.8;
    for (const q of [-10.500, -3.500]) { g.beginPath(); g.arc(q, -21, r, 0, TAU); g.fillStyle = '#ffd95e'; g.fill(); g.beginPath(); g.arc(q + Math.cos(a) * 1.3, -21 + Math.sin(a) * 1.3, 1.3, 0, TAU); g.fillStyle = INK; g.fill(); }
    g.restore();
  }
  fallenFolk(s, dt, T) {
    const g = this.g, y = s.floor + 14;
    for (const f of this.folk) {
      f.t += dt;
      const down = Math.min(1, f.t / 0.28), leave = !f.mine && f.t > 1.5, col = f.mine ? COLORS[f.id] : SHIRTS[f.id % 5];
      if (leave) { const x = f.x + f.dir * (f.t - 1.5) * 190; g.globalAlpha = clamp((f.life - f.t) * 3, 0, 1); this.person(x, y, col, { T, id: f.id, run: 1, tx: x + f.dir * 90, ty: y - 34 }); g.globalAlpha = 1; continue; }
      this.person(f.x, y + down * 5, col, { T, id: f.id, sit: 1, tilt: -0.5 * Math.sin(down * Math.PI) - 0.12, sooty: f.sooty });
      if (down >= 1) for (let i = 0; i < 3; i++) { const a = (this.calm ? 0 : T * 5) + (i / 3) * TAU; g.beginPath(); for (let q = 0; q < 8; q++) { const b = (q / 8) * TAU, r = q % 2 ? 2.2 : 5; g.lineTo(f.x + Math.cos(a) * 17 + Math.cos(b) * r, y - 54 + Math.sin(a) * 5 + Math.sin(b) * r); } g.closePath(); g.fillStyle = '#ffdf6b'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
    }
    this.folk = this.folk.filter((f) => f.t < f.life);
  }

  // ---------- frame ----------
  draw(s, dt, ui) {
    this.size(s.W, s.H);
    this.time += dt;
    const g = this.g, T = this.time;
    if (this.sky !== s.front.sky) { this.oldSky = this.sky; this.sky = s.front.sky; this.skyT = this.oldSky < 0 ? 1 : 0; }
    this.skyT = Math.min(1, this.skyT + dt / 1.6);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    if (this.skyT < 1) { g.drawImage(this.backdrop(this.oldSky), 0, 0); g.globalAlpha = this.skyT; }
    g.drawImage(this.backdrop(this.sky), 0, 0); g.globalAlpha = 1;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.punch = Math.max(0, this.punch - dt * 5);
    const sh = this.shake * this.shake * 13;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.setTransform(this.d * this.k, 0, 0, this.d * this.k, this.d * this.ox, this.d * this.oy);
    this.town(s, dt, T);
    // a big cut pulls the whole sky a little towards the crossing
    const z = 1 + this.punch * this.punch * 0.045, kz = this.k * z;
    g.setTransform(this.d * kz, 0, 0, this.d * kz, this.d * (this.ox + Math.sin(T * 61) * sh - this.px * (kz - this.k)), this.d * (this.oy + Math.cos(T * 53) * sh - this.py * (kz - this.k)));

    this.weather(s, T);
    for (const c of s.clouds) this.drawCloud(c, T, s);
    for (const b of s.bolts) this.boltColumn(b, s, T);
    for (const r of s.rings) this.ring(r, s);
    for (const d of s.debris) this.fallen(d, T, s);
    for (const r of s.rivals) this.rivalLine(s, r, T);
    for (const p of s.players) if (p.dead <= 0) this.playerLine(s, p, T);
    for (const r of s.rivals) this.rival(s, r, T);
    for (const p of s.players) if (p.dead <= 0) this.player(s, p, T, ui);
    this.fallenFolk(s, dt, T);
    this.effects(dt, T);
  }

  weather(s, T) {
    const g = this.g;
    for (const r of s.rains) {
      g.fillStyle = 'rgba(62,84,120,.17)'; g.fillRect(r.x, -this.oy, r.w, s.floor + 14 + this.oy);
      g.strokeStyle = 'rgba(238,246,250,.5)'; g.lineWidth = 2; g.beginPath();
      const n = Math.floor(r.w / 9);
      for (let i = 0; i < n; i++) {
        const x = r.x + ((i * 47.3) % r.w), y = ((i * 131 + T * (this.calm ? 220 : 620)) % (s.floor + 60)) - 40;
        g.moveTo(x, y); g.lineTo(x - 3, y + 24);
      }
      g.stroke();
    }
    for (const w of s.gusts) {
      const on = w.t > w.warn, a = on ? Math.min(1, (w.warn + w.life - w.t) * 1.5) : 0.35 * Math.min(1, w.t * 2);
      g.fillStyle = `rgba(255,250,235,${0.13 * a})`; g.fillRect(-this.ox / this.k, w.y, s.W + (2 * this.ox) / this.k, w.h);
      g.strokeStyle = `rgba(255,250,235,${0.75 * a})`; g.lineWidth = 3;
      const L = s.W + 300;
      for (let i = 0; i < 9; i++) {
        const y = w.y + ((i * 0.37 + 0.08) % 1) * w.h;
        let x = (i * 227 + w.t * (on ? 380 : 70)) % L - 150; if (w.dir < 0) x = s.W - x;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - w.dir * 40, y - 7, x - w.dir * 90, y);
        if (on) { g.moveTo(x, y); g.lineTo(x - w.dir * 9, y - 7); g.moveTo(x, y); g.lineTo(x - w.dir * 9, y + 7); }
        g.stroke();
      }
    }
  }

  drawCloud(c, T, s) {
    const g = this.g, q = this.cloud(c), f = c.grown < 1 ? 1 - (1 - c.grown) ** 3 : 1, full = clamp(c.juice / c.full, 0, 1);
    const a = c.fade ? Math.max(0, 1 - c.fade / 0.9) : 1;
    const w = q.w * f, h = q.h * f, y = c.y + Math.sin(T * 0.8 + c.id) * 4;
    g.globalAlpha = a * (full > 0.95 ? 0 : 1); if (g.globalAlpha) g.drawImage(q.pale, c.x - w / 2, y - h / 2, w, h);
    g.globalAlpha = a * (0.1 + 0.9 * full); g.drawImage(q.dark, c.x - w / 2, y - h / 2, w, h);
    g.globalAlpha = 1;
    // One small bolt for each three charges still inside.
    const n = Math.ceil(c.juice / 3);
    for (let i = 0; i < n && f > 0.7; i++) {
      const x = c.x + (i - (n - 1) / 2) * 27, k = 1 + 0.08 * Math.sin(T * 4 + i);
      this.glyph(x, y + 2, 11 * k, s.players.some((p) => p.inCloud === c && p.hold) ? '#fff6c8' : '#f4cd55');
    }
  }
  glyph(x, y, r, col) {
    const g = this.g; g.beginPath();
    [[.25, -1], [-.6, .15], [-.05, .15], [-.3, 1], [.6, -.2], [.05, -.2]].forEach(([a, b], i) => (i ? g.lineTo(x + a * r, y + b * r) : g.moveTo(x + a * r, y + b * r)));
    g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
  }

  boltColumn(b, s, T) {
    const g = this.g, k = Math.min(1, b.t / b.warn);
    if (b.done) return;
    g.fillStyle = `rgba(255,232,140,${0.12 + 0.2 * k})`; g.fillRect(b.x - b.w / 2, -this.oy / this.k, b.w, s.floor + 14 + this.oy / this.k);
    // curtain closing in on the middle
    g.fillStyle = 'rgba(255,241,168,.5)';
    const e = (b.w / 2) * (1 - k);
    g.fillRect(b.x - b.w / 2, 0, b.w / 2 - e, 9); g.fillRect(b.x + e, 0, b.w / 2 - e, 9);
    g.strokeStyle = INK; g.lineWidth = 2.5; g.setLineDash([12, 10]); g.lineDashOffset = this.calm ? 0 : -T * 60;
    g.beginPath(); g.moveTo(b.x - b.w / 2, 0); g.lineTo(b.x - b.w / 2, s.floor + 14); g.moveTo(b.x + b.w / 2, 0); g.lineTo(b.x + b.w / 2, s.floor + 14); g.stroke();
    g.setLineDash([]);
    this.glyph(b.x, 62, 20, BOLT); this.text('+5', b.x, 100, 24, '#fffaf0');
  }

  ring(r, s) {
    const g = this.g;
    g.lineWidth = 13; g.strokeStyle = 'rgba(43,33,64,.35)'; g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke();
    g.lineWidth = 6; g.strokeStyle = '#ffdca0'; g.stroke();
    g.setLineDash([4, 22]); g.lineWidth = 16; g.strokeStyle = 'rgba(140,47,69,.8)'; g.stroke(); g.setLineDash([]);
  }

  fallen(d, T, s) {
    const g = this.g;
    g.beginPath(); g.moveTo(d.x, d.y);
    for (let i = 1; i <= 7; i++) g.lineTo(d.x - d.vx * i * 0.03 + Math.sin(d.t * 6 - i * 0.9) * i * 2.2, d.y + i * 13 * Math.min(1, d.t * 3));
    g.lineWidth = 5; g.strokeStyle = 'rgba(255,250,235,.7)'; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
    g.save(); g.translate(d.x, d.y);
    if (!d.dead) {
      // a loose end that asks to be caught
      g.strokeStyle = '#fffaf0'; g.lineWidth = 3; g.setLineDash([7, 8]); g.lineDashOffset = -T * 20;
      g.beginPath(); g.arc(0, 0, s.has('net') ? 96 : 42, 0, TAU); g.stroke(); g.setLineDash([]);
    }
    g.rotate(d.a);
    if (d.dead) { g.globalAlpha = 0.85; drawPlayer(g, s.players[d.i].kite, d.i, T * 3, 0.95); } else { g.scale(0.8, 0.8); drawRival(g, { ...d, charge: 0, dizzy: 1, mode: '' }, T * 5); }
    g.restore();
  }

  trace(line, amp, T, seed) {
    const g = this.g; g.beginPath(); g.moveTo(line[0].x, line[0].y);
    if (amp <= 0) { for (let i = 1; i <= SEGS; i++) g.lineTo(line[i].x, line[i].y); return; }
    for (let i = 0; i < SEGS; i++) {
      const a = line[i], b = line[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      for (let j = 1; j <= 4; j++) {
        const t = j / 4, e = j === 4 && i === SEGS - 1 ? 0 : (hash((i * 4 + j) * 7 + seed * 31 + Math.floor(T * (this.calm ? 2 : 13)) * 57) - 0.5) * 2.6 * amp;
        g.lineTo(a.x + dx * t - (dy / l) * e, a.y + dy * t + (dx / l) * e);
      }
    }
  }

  rivalLine(s, r, T) {
    const g = this.g, rel = this.relation(s, r);
    const ghost = r.launch > 0 || r.hurt > 0 || r.leaving;
    g.globalAlpha = ghost ? 0.4 : 1;
    if (ghost) g.setLineDash([6, 12]);
    this.trace(r.line, 0, T, r.id);
    if (rel > 0 && !ghost) {
      g.lineWidth = 7; g.strokeStyle = 'rgba(255,244,220,.75)'; g.stroke();
      g.lineWidth = 3.6; g.strokeStyle = '#b8231d'; g.stroke();
      // barbs: the line would burn yours
      g.beginPath();
      for (let i = 1; i < SEGS; i++) { const q = r.line[i]; g.moveTo(q.x - 7, q.y - 6); g.lineTo(q.x + 7, q.y + 6); g.moveTo(q.x + 7, q.y - 6); g.lineTo(q.x - 7, q.y + 6); }
      g.lineWidth = 2.6; g.stroke();
    } else {
      g.lineWidth = rel < 0 ? 4.4 : 5; g.strokeStyle = 'rgba(255,250,235,.6)'; g.stroke();
      g.lineWidth = rel < 0 ? 1.8 : 2.6; g.strokeStyle = rel < 0 ? '#31614a' : INK; g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
    this.runner(r, s, SHIRTS[r.id % 5], T, r.id, { n: level(r) });
    if (r.kind === 'twin' && r.lead) {
      const o = s.rivals.find((q) => q.pair === r.pair && q !== r);
      if (o) { g.setLineDash([3, 9]); g.lineWidth = 3; g.strokeStyle = '#6a4aa0'; g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(o.x, o.y); g.stroke(); g.setLineDash([]); }
    }
  }

  playerLine(s, p, T) {
    const g = this.g, n = level(p), hot = n > 0 && p.hold, col = COLORS[p.i];
    g.globalAlpha = p.launch > 0 || p.grace > 0 ? 0.6 : 1;
    if (hot) {
      this.trace(p.line, 1.5 + n * 0.9, T, p.i * 9);
      g.lineWidth = 7 + n * 0.7; g.strokeStyle = INK; g.stroke();
      g.lineWidth = 3.4 + n * 0.55; g.strokeStyle = n >= this.capOf(s, p) ? '#fffbe6' : '#ffdf6b'; g.stroke();
    } else {
      this.trace(p.line, 0, T, 0);
      g.lineWidth = 5.5; g.strokeStyle = 'rgba(255,250,235,.8)'; g.stroke();
      g.lineWidth = 3; g.strokeStyle = col; g.stroke();
      if (n > 0) { // charge sits in the slack line as beads
        g.fillStyle = '#ffdf6b'; g.strokeStyle = INK; g.lineWidth = 1.6;
        for (let i = 0; i < n; i++) { const q = this.along(p.line, (i + 0.7) / (n + 0.6)); g.beginPath(); g.arc(q.x, q.y, 4.6, 0, TAU); g.fill(); g.stroke(); }
      }
    }
    g.globalAlpha = 1;
    this.runner(p, s, col, T, `p${p.i}`, { n, joy: this.happy[p.i] });
  }
  along(line, t) { const f = clamp(t, 0, 0.999) * SEGS, i = Math.floor(f), u = f - i; return { x: line[i].x + (line[i + 1].x - line[i].x) * u, y: line[i].y + (line[i + 1].y - line[i].y) * u }; }
  capOf(s, p) { return s.cap(p); }

  runner(k, s, col, T, key, o) {
    const x = k.ax, last = this.runX[key] ?? x, run = Math.abs(x - last) > 0.05 ? 1 : 0; this.runX[key] = x;
    this.person(x, s.floor + 14, col, { T, id: k.isPlayer ? k.i : k.id, run, tx: k.x, ty: k.y, hand: k.line[1], fear: this.fear * 0.8, ...o });
  }

  /** -1 weaker than the nearest player, 0 even, 1 stronger. */
  relation(s, r) {
    let best = null, bd = Infinity;
    for (const p of s.players) { if (p.dead > 0) continue; const d = Math.hypot(p.x - r.x, p.y - r.y); if (d < bd) { bd = d; best = p; } }
    if (!best) return 0;
    const a = level(best), b = level(r);
    return a > b || (a === b && (best.def.ties || s.has('glass'))) ? -1 : a === b ? 0 : 1;
  }

  /** The number that decides. Round: you win. Square: even. Star: it wins. */
  badge(x, y, n, rel, R = 17) {
    R *= this.big; const g = this.g; g.beginPath();
    if (rel > 0) { for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, q = i % 2 ? R * 0.98 : R * 1.38; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); } else if (rel === 0) g.rect(x - R * 0.9, y - R * 0.9, R * 1.8, R * 1.8); else g.arc(x, y, R, 0, TAU);
    g.fillStyle = rel > 0 ? '#b8231d' : rel === 0 ? '#fffaf0' : '#d9efc9'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
    g.fillStyle = rel > 0 ? '#fffaf0' : INK; g.font = `900 ${R * 1.4}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, y + 1.5);
  }
  text(t, x, y, size, col, align = 'center') {
    const g = this.g; size *= this.big; g.font = `900 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
    if (t.length > 2) { const half = g.measureText(t).width / 2 + 8, lo = -this.ox / this.k + half, hi = this.W + this.ox / this.k - half; x = lo > hi ? this.W / 2 : clamp(x, lo, hi); }
    g.lineWidth = size * 0.24; g.strokeStyle = INK; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y);
  }

  rival(s, r, T) {
    const g = this.g;
    if (r.trail && r.launch <= 0) {
      for (let i = Math.min(9, Math.floor(r.trail.length / 16)); i > 0; i--) {
        const q = r.trail[i * 16 - 1]; if (!q) continue;
        g.beginPath(); g.arc(q.x, q.y, 28 - i * 1.8, 0, TAU); g.fillStyle = i % 2 ? '#e0693a' : '#ffcf5a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.arc(q.x, q.y, 10 - i * 0.6, 0, TAU); g.fillStyle = '#2f8a78'; g.fill();
      }
    }
    if (r.kind === 'hawk' && (r.mode === 'aim' || r.mode === 'dash')) {
      const L = 520, w = r.locked || r.mode === 'dash' ? 20 : 44 - r.mt * 26;
      g.save(); g.translate(r.x, r.y); g.rotate(r.a);
      g.fillStyle = 'rgba(184,35,29,.2)'; g.beginPath(); g.moveTo(30, -4); g.lineTo(L, -w); g.lineTo(L, w); g.lineTo(30, 4); g.fill();
      g.strokeStyle = '#b8231d'; g.lineWidth = r.locked ? 5 : 3; if (!r.locked) g.setLineDash([14, 12]); g.beginPath(); g.moveTo(34, 0); g.lineTo(L, 0); g.stroke(); g.restore(); g.setLineDash([]);
    }
    if (r.steal) {
      const p = s.players.reduce((a, b) => (Math.hypot(a.x - r.x, a.y - r.y) < Math.hypot(b.x - r.x, b.y - r.y) ? a : b));
      for (let i = 0; i < 4; i++) { const t = (T * 1.7 + i / 4) % 1; g.beginPath(); g.arc(p.x + (r.x - p.x) * t, p.y + (r.y - p.y) * t - Math.sin(t * 3.14) * 22, 5, 0, TAU); g.fillStyle = '#ffdf6b'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
    }
    g.save(); g.translate(r.x, r.y);
    g.globalAlpha = r.launch > 0 || r.leaving ? 0.55 : r.hurt > 0 ? 0.55 + 0.25 * Math.sin(T * 9) : 1;
    g.save(); g.translate(5, 9); g.rotate(r.a); g.fillStyle = 'rgba(35,20,60,.18)'; g.beginPath(); g.ellipse(0, 0, r.size, r.size * 0.8, 0, 0, TAU); g.fill(); g.restore();
    g.rotate(r.a); drawRival(g, r, T * 5 + r.id); g.restore(); g.globalAlpha = 1;
    if (r.launch > 0 || r.leaving) return;
    const by = r.y - r.size - 3 - 17 * this.big, rel = this.relation(s, r);
    if (r.hpMax > 1) for (let i = 0; i < r.hpMax; i++) { const x = r.x + (i - (r.hpMax - 1) / 2) * 20; g.beginPath(); g.arc(x, by - 20 - 26 * this.big, 7, 0, TAU); g.fillStyle = i < r.hp ? '#d8402f' : 'rgba(255,250,235,.5)'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); }
    if (!r.hurt) this.badge(r.x, by, level(r), rel, r.hpMax > 1 ? 23 : 17);
    if (r.kind === 'toad' && r.over > 0) { g.beginPath(); g.arc(r.x, r.y, 50, -1.57, -1.57 + TAU * (r.over / 1.8)); g.lineWidth = 5; g.strokeStyle = '#b8231d'; g.stroke(); }
    if (r.hunting) { // it is coming for your line
      this.text('!', r.x + r.size + 16, by + 4 + Math.sin(T * 8) * 3, 38, '#ff8f7a');
    }
    const nm = this.names.get(r.id);
    if (nm && r.age < 9) this.text(nm, r.x, by - (r.hpMax > 1 ? 72 : 34) * this.big, 24, '#ffdf6b');
  }

  player(s, p, T, ui) {
    const g = this.g, n = level(p), col = COLORS[p.i], cap = s.cap(p);
    if (p.launch <= 0) {
      // where the nose points is where the kite will go
      const L = p.hold ? 90 : 205;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a);
      g.fillStyle = '#fffaf0'; g.strokeStyle = INK; g.lineWidth = 1.6;
      for (let d = 72; d < L; d += 24) { g.globalAlpha = 1 - (d / L) * 0.65; g.beginPath(); g.arc(d, 0, 5.2 - d / 95, 0, TAU); g.fill(); g.stroke(); }
      if (!p.hold) { g.globalAlpha = 0.9; g.beginPath(); g.moveTo(L + 12, 0); g.lineTo(L - 6, -9); g.lineTo(L - 6, 9); g.closePath(); g.fill(); g.stroke(); }
      g.restore(); g.globalAlpha = 1;
      // Where the spin changes sides, the coming one is shown while the line is still tight.
      if (s.state !== 'ready' && (!p.hold || s.law.flip)) {
        const dir = p.hold ? -p.dir : p.dir;
        g.globalAlpha = p.hold ? 0.55 : 1; g.lineWidth = 3.4; g.strokeStyle = 'rgba(255,250,235,.85)'; g.beginPath();
        const a0 = p.a + dir * 0.3, a1 = p.a + dir * 0.95; g.arc(p.x, p.y, 62, a0, a1, dir < 0); g.stroke();
        const ex = p.x + Math.cos(a1) * 62, ey = p.y + Math.sin(a1) * 62, q = a1 + dir * 1.57;
        g.beginPath(); g.moveTo(ex + Math.cos(q) * 10, ey + Math.sin(q) * 10); g.lineTo(ex + Math.cos(a1) * 8, ey + Math.sin(a1) * 8); g.lineTo(ex - Math.cos(a1) * 8, ey - Math.sin(a1) * 8); g.closePath(); g.fillStyle = 'rgba(255,250,235,.9)'; g.fill(); g.globalAlpha = 1;
      }
    }
    if (n > 0) { // charge glows as paper halo, not as light
      g.beginPath(); const N = 14; for (let i = 0; i < N * 2; i++) { const a = (i / N) * Math.PI + T * 0.6, q = (i % 2 ? 44 : 52 + n * 2.4); g.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q); }
      g.closePath(); g.fillStyle = `rgba(255,226,122,${0.13 + n * 0.035})`; g.fill();
    }
    g.save(); g.translate(5, 9); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = 'rgba(35,20,60,.2)'; g.beginPath(); g.ellipse(2, 0, 34, 30, 0, 0, TAU); g.fill(); g.restore();
    g.save(); g.translate(p.x, p.y); g.globalAlpha = p.launch > 0 ? 0.7 : 1;
    g.rotate(p.a); const sq = p.hold ? 1.06 : 1; g.scale(sq, 2 - sq); drawPlayer(g, p.kite, p.i, T * 7); g.restore(); g.globalAlpha = 1;
    if (p.grace > 0 || p.launch > 0) { g.setLineDash([9, 9]); g.lineWidth = 3; g.strokeStyle = '#fffaf0'; g.beginPath(); g.arc(p.x, p.y, 58, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (p.launch > 0) return;
    // own number with a gauge around it
    const flip = p.y < 120 ? 1 : -1, bx = p.x, by = p.y + flip * (46 + 24 * this.big), R = 22;
    g.save(); g.translate(bx, by); g.scale(this.big, this.big); g.translate(-bx, -by);
    const part = Math.min(1, p.charge / cap);
    if (p.i) { // player 2 carries a diamond
      const di = (q) => { g.beginPath(); g.moveTo(bx, by - q); g.lineTo(bx + q, by); g.lineTo(bx, by + q); g.lineTo(bx - q, by); g.closePath(); };
      di(R + 13); g.fillStyle = INK; g.fill();
      if (part > 0) { const len = (R + 6) * 5.657; di(R + 6); g.setLineDash([len * part, len]); g.lineDashOffset = 0; g.lineCap = 'butt'; g.lineWidth = 6; g.strokeStyle = '#ffcf3f'; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      di(R + 1); g.fillStyle = col; g.fill();
    } else {
      g.beginPath(); g.arc(bx, by, R + 5, 0, TAU); g.fillStyle = INK; g.fill();
      g.beginPath(); g.arc(bx, by, R + 1, -1.57, -1.57 + TAU * part); g.lineWidth = 6; g.strokeStyle = '#ffcf3f'; g.stroke();
      g.beginPath(); g.arc(bx, by, R - 4, 0, TAU); g.fillStyle = col; g.fill();
    }
    g.fillStyle = '#fffaf0'; g.font = `900 ${p.i ? 25 : 27}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, bx, by + 1.5); g.restore();
    if (p.over > 0) {
      const f = p.over / p.def.over, R2 = 108, clap = s.has('drum') || s.law.clap ? 1 : CLAP_AT / p.def.over;
      g.lineWidth = 15; g.strokeStyle = INK; g.beginPath(); g.arc(p.x, p.y, R2, 0, TAU); g.stroke();
      g.lineWidth = 9; g.strokeStyle = '#7fd0c4'; g.beginPath(); g.arc(p.x, p.y, R2, -1.57, -1.57 + TAU * clap); g.stroke();
      if (f > clap) { g.strokeStyle = '#ff8f3a'; g.beginPath(); g.arc(p.x, p.y, R2, -1.57 + TAU * clap, -1.57 + TAU * f); g.stroke(); }
      const a = -1.57 + TAU * f; g.beginPath(); g.arc(p.x + Math.cos(a) * R2, p.y + Math.sin(a) * R2, 11, 0, TAU); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      const now = f <= clap;
      if (ui) this.text(now ? ui.clapNow : ui.letGo, clamp(p.x, 130, s.W - 130), p.y < s.H * 0.4 ? p.y + 144 : p.y - 142, now ? 36 : 30, now ? '#a8f0e4' : '#ffcf3f');
    }
    if (s.state === 'ready' && p.pulled) this.text('✓', p.x + 62, p.y, 40, '#a8f0e4');
  }

  zigzag(x, y, x2, y2, seed, w, a) {
    const g = this.g, n = Math.max(3, Math.round(Math.hypot(x2 - x, y2 - y) / 34));
    g.beginPath(); g.moveTo(x, y);
    for (let i = 1; i < n; i++) { const t = i / n, e = Math.sin(i * 78.2 + seed) * 15; g.lineTo(x + (x2 - x) * t + e, y + (y2 - y) * t + Math.cos(i * 41 + seed) * 9); }
    g.lineTo(x2, y2); g.globalAlpha = a; g.lineWidth = w + 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = w; g.strokeStyle = BOLT; g.stroke(); g.globalAlpha = 1;
  }

  effects(dt, T) {
    const g = this.g;
    for (const f of this.fx) {
      f.t += dt;
      const a = clamp(1 - f.t / f.life, 0, 1);
      if (f.type === 'burn') { // a line burning away from the crossing in both directions
        const N = 26;
        for (let i = 0; i < N; i++) {
          const t = i / N, q = this.along(f.line, t), d = Math.hypot(q.x - f.x, q.y - f.y) / 520;
          if (d < f.t / f.life) continue;
          const q2 = this.along(f.line, t + 1 / N);
          g.beginPath(); g.moveTo(q.x, q.y + f.t * 60); g.lineTo(q2.x, q2.y + f.t * 60); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = d < f.t / f.life + 0.14 ? '#ff8f3a' : BOLT; g.stroke();
        }
      } else if (f.type === 'snap') { // the lower end whips back to whoever held it
        const e = f.t / f.life, back = 1 - (1 - Math.min(1, e * 1.25)) ** 2;
        let end = 0, bd = Infinity; for (let i = 0; i <= 24; i++) { const q = this.along(f.line, i / 24), d = Math.hypot(q.x - f.x, q.y - f.y); if (d < bd) { bd = d; end = i / 24; } }
        g.beginPath();
        for (let i = 0; i <= 20; i++) { const u = i / 20, q = this.along(f.line, u * end * (1 - back)), wave = this.calm ? 0 : Math.sin(u * 13 - f.t * 38) * 26 * u * (1 - e); i ? g.lineTo(q.x + wave, q.y + wave * 0.3) : g.moveTo(q.x, q.y); }
        g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#fffaf0'; g.stroke();
      } else if (f.type === 'zig') this.zigzag(f.x, f.y, f.x2, f.y2, f.seed || 1, f.w || 7, a);
      else if (f.type === 'ring') { const q = f.r * (1 - (1 - Math.min(1, f.t / f.life)) ** 3); g.globalAlpha = a; g.lineWidth = 16 * a + 3; g.strokeStyle = INK; g.beginPath(); g.arc(f.x, f.y, q, 0, TAU); g.stroke(); g.lineWidth = 10 * a + 1; g.strokeStyle = f.col || '#ffdf6b'; g.stroke(); g.globalAlpha = 1; }
      else if (f.type === 'star') { const q = f.r * (0.4 + 0.8 * Math.min(1, f.t * 9)); g.globalAlpha = a; g.beginPath(); for (let i = 0; i < 22; i++) { const b = (i / 22) * TAU + f.seed, z = i % 2 ? q * 0.55 : q; g.lineTo(f.x + Math.cos(b) * z, f.y + Math.sin(b) * z); } g.closePath(); g.fillStyle = '#fff4c4'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.globalAlpha = 1; }
    }
    this.fx = this.fx.filter((f) => f.t < f.life);
    for (const b of this.bits) {
      b.t += dt; b.vx *= 1 - 2 * dt; b.vy += 320 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r + b.t * 9); g.globalAlpha = clamp(1.4 - b.t / b.life, 0, 1); g.fillStyle = b.col; g.fillRect(-b.s, -b.s / 2, b.s * 2, b.s); g.restore();
    }
    g.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.t < b.life);
    for (const p of this.pops) { p.t += dt; const e = Math.min(1, p.t * 7); g.globalAlpha = clamp((1.15 - p.t) * 3, 0, 1); this.text(p.text, clamp(p.x, 60, this.W - 60), Math.max(30, p.y - 30 - p.t * 46), p.size * (0.6 + 0.4 * e + 0.25 * Math.sin(e * 3.14)), p.col); }
    g.globalAlpha = 1;
    this.pops = this.pops.filter((p) => p.t < 1.15);
  }
}

function mix(a, b, t) {
  const p = (c, i) => parseInt(c.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t)).join(',')})`;
}

function hash(n) { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }

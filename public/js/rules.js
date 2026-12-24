// The whole game without a screen: seeded, fixed time step, no DOM.
// Angles: 0 = right, y grows downwards. All times in seconds, all lengths in world units.
import { KITES, PARTS, FRONTS, TWISTS, TWIST_IDS, RIVALS, STORMS, STORM_IDS, partOpen } from './content.js';
import { think } from './rivals.js';

export const DT = 1 / 120;
export const SEGS = 8;            // every line is a curve of 8 straight pieces, drawn and judged alike
export const LETGO = 0.3;         // slack this long while full: the charge runs off
export const CLAP_AT = 0.7;       // letting go this late turns it into a thunderclap
export const CLAP_R = 300;
export const CATCHES_PER_LIFE = 5;
export const DUEL_TO = 3;
const AREA = 1.0e6;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export const level = (k) => Math.floor(k.charge + 1e-6);

export function worldSize(aspect) {
  const a = clamp(aspect || 1.6, 0.54, 1.95);
  return { W: Math.round(Math.sqrt(AREA * a)), H: Math.round(Math.sqrt(AREA / a)) };
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where two segments meet, or null. */
export function meet(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: ax + t * rx, y: ay + t * ry } : null;
}

export class Storm {
  constructor({ mode = 'storm', seed = 1, kites = ['patang'], aspect = 1.6, done = new Set(), from = 0, storm = 'thunder', beaten = [] } = {}) {
    Object.assign(this, worldSize(aspect));
    this.storm = storm; this.law = STORMS[storm]; this.beaten = new Set(beaten);
    this.mode = mode;
    this.seed = seed >>> 0;
    this.done = mode === 'daily' ? new Set(Object.values(PARTS).map((p) => p.goal).filter(Boolean)) : done;
    this.rand = rng(this.seed);
    this.floor = this.H - 62;
    this.t = 0;
    this.state = 'ready';
    this.events = [];
    this.feats = new Set();
    this.rivals = []; this.clouds = []; this.gusts = []; this.rains = []; this.bolts = [];
    this.rings = []; this.debris = []; this.chains = []; this.later = [];
    this.ids = 1;
    this.score = 0; this.cuts = 0; this.catches = 0; this.scraps = 0; this.bestChain = 0;
    this.parts = [];
    this.points = [0, 0];
    this.loss = null;
    const two = mode === 'duel' || mode === 'together';
    const ids = two ? [kites[0], kites[1] || kites[0]] : [kites[0]];
    this.lives = two && mode === 'duel' ? Infinity : KITES[ids[0]].lives + (mode === 'together' ? 1 : 0);
    this.players = ids.map((id, i) => this.makePlayer(id, i, ids.length));
    this.front = null;
    this.startFront(from);
    if (from === 0) this.opening();
  }

  // ---------- set-up ----------
  makePlayer(id, i, n) {
    const x = n === 1 ? this.W * 0.44 : this.W * (i ? 0.72 : 0.28);
    const p = {
      isPlayer: true, i, kite: id, def: KITES[id], x, y: this.H * 0.56, vx: 0, vy: 0,
      a: n === 1 ? -0.12 : -Math.PI / 2, dir: i ? -1 : 1, hold: false, slackT: 0, sag: 0.6,
      charge: mode2start(KITES[id], n), ax: x, launch: 0, grace: 0, dead: 0, over: 0, knotUsed: false,
      pulled: false, line: [], size: 34, inCloud: null, vulnerable: true,
    };
    p.charge = Math.min(p.charge, this.cap(p) - 1);
    this.shape(p);
    return p;
  }

  has(part) { return this.parts.includes(part); }
  cap(p) { return Math.min(p.def.max, this.law.cap || 99) + (this.has('jar') ? 3 : 0); }

  opening() {
    // The very first pull always goes straight through an easy line.
    const p = this.players[0];
    if (this.mode === 'storm' || this.mode === 'daily') {
      const r = this.addRival('sparrow', { x: Math.min(this.W - 70, p.x + 225), y: this.H * 0.4, charge: 0, launch: 0 });
      r.slow = 4;
      this.clouds = [];
      this.addCloud(this.W * 0.8, this.H * 0.24, 1);
      this.addCloud(this.W * 0.22, this.H * 0.3, 1);
    }
  }

  frontAt(i) {
    if (i < FRONTS.length) return { ...FRONTS[i] };
    const n = i - FRONTS.length;
    const r = rng(this.seed ^ Math.imul(i + 1, 0x9E3779B1));
    if (n % 4 === 3) {
      const b = FRONTS[n % 8 === 3 ? 3 : 7];
      return { ...b, id: b.id, again: true, base: [2, 6], bolts: 2, rain: 1, sky: i % 8 };
    }
    // No twist repeats before all have been seen.
    const order = [...TWIST_IDS];
    const o = rng(this.seed ^ 0x51ab);
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(o() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    const id = order[(n - Math.floor(n / 4)) % order.length];
    const w = TWISTS[id];
    const up = Math.floor(n / 4);
    return { ...w, id, need: Math.min(18, 11 + up * 2), base: [w.base[0] + up, w.base[1] + up], sky: Math.floor(r() * 8) };
  }

  startFront(i) {
    const f = this.mode === 'duel'
      ? { id: 'duel', need: Infinity, alive: 3, mix: ['sparrow'], base: [0, 1], clouds: 3, sky: 2 }
      : this.frontAt(i);
    if (this.law.clouds) f.clouds = this.law.clouds;
    if (this.law.more) f.base = f.base.map((n) => n + this.law.more);
    if (this.law.gusts) f.gusts = Math.max(f.gusts || 0, this.law.gusts);
    f.flockIn = 9;
    f.i = i; f.t = 0; f.cuts = 0; f.pressure = 0; f.spawnIn = 0.3; f.introDone = !f.intro; f.spawned = 0; f.lost = false;
    f.gustIn = 6; f.rainIn = 1.5; f.boltIn = 7; f.rand = rng(this.seed ^ Math.imul(i + 7, 0x85EBCA6B));
    this.front = f;
    for (const p of this.players) p.knotUsed = false;
    while (this.clouds.length < f.clouds) this.addCloud(undefined, undefined, this.state === 'ready' ? 1 : 0);
    if (this.state !== 'ready') this.state = 'play';
    this.emit('front', { id: f.id, i, boss: !!f.boss });
  }

  addCloud(x, y, grown = 0) {
    const r = 82 + this.rand() * 40;
    if (x === undefined) {
      // Try a few places and take the one furthest from the other clouds.
      let best = -1;
      for (let k = 0; k < 6; k++) {
        const cx = 90 + this.rand() * (this.W - 180), cy = this.H * (0.17 + this.rand() * 0.34);
        const d = Math.min(9999, ...this.clouds.map((c) => Math.hypot(c.x - cx, (c.y - cy) * 1.4)));
        if (d > best) { best = d; x = cx; y = cy; }
      }
    }
    const c = { id: this.ids++, x, y, r, vx: (this.rand() < 0.5 ? -1 : 1) * (10 + this.rand() * 16), juice: 6 + r / 22, grown, seed: this.rand() };
    c.full = c.juice;
    this.clouds.push(c);
    return c;
  }

  addRival(kind, o = {}) {
    const d = RIVALS[kind];
    const x = o.x ?? this.spawnX();
    const y = o.y ?? this.H * (0.22 + this.rand() * 0.34);
    const r = {
      id: this.ids++, kind, def: d, x, y: o.launch === 0 ? y : this.floor - 20, ty: y, vx: 0, vy: 0,
      a: -Math.PI / 2, hold: false, slackT: 0, sag: 0.5, charge: o.charge ?? 0, ax: x, launch: o.launch ?? 1.5,
      size: d.size, points: d.points, hp: d.hp || 1, hpMax: d.hp || 1, over: 0, dizzy: 0, hurt: 0,
      mode: 'start', mt: 0, wx: x, wy: y, skip: [false, false], tie: [0, 0], line: [], age: 0, slow: 0, look: this.rand(),
    };
    if (kind === 'dragon') r.trail = [];
    if (o.launch === 0) r.a = 0.6;
    this.shape(r);
    this.rivals.push(r);
    this.emit('rise', { kind, id: r.id, x });
    return r;
  }

  spawnX() {
    let best = 0, bx = this.W / 2;
    for (let k = 0; k < 6; k++) {
      const x = 60 + this.rand() * (this.W - 120);
      let d = 9999;
      for (const p of this.players) d = Math.min(d, Math.abs(p.x - x), Math.abs(p.ax - x));
      for (const r of this.rivals) d = Math.min(d, Math.abs(r.ax - x) * 1.5);
      if (d > best) { best = d; bx = x; }
    }
    return bx;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  // ---------- one tick ----------
  step(inputs) {
    if (this.state === 'offer' || this.state === 'over' || this.state === 'won') return;
    if (this.state === 'ready') {
      for (const p of this.players) if (inputs[p.i]) p.pulled = true;
      if (!this.players.every((p) => p.pulled)) return;
      this.state = 'play';
      this.emit('go');
    }
    const dt = DT;
    this.t += dt;
    const f = this.front;
    f.t += dt;
    if (this.state === 'clear') { f.clearT -= dt; if (f.clearT <= 0) { this.endFront(); return; } }

    this.weather(dt);
    for (const p of this.players) this.movePlayer(p, !!inputs[p.i], dt);
    for (const r of this.rivals) this.moveRival(r, dt);
    this.moveDebris(dt);
    this.moveRings(dt);
    this.runChains(dt);
    if (this.state === 'play') { this.crossings(dt); }
    this.rivals = this.rivals.filter((r) => !r.gone);
    if (this.state === 'play') this.director(dt);
  }

  // ---------- flying ----------
  movePlayer(p, hold, dt) {
    if (p.dead > 0) {
      p.dead -= dt;
      if (p.dead <= 0) this.relaunch(p);
      return;
    }
    const d = p.def;
    if (hold !== p.hold) {
      p.hold = hold;
      if (hold) {
        // A crisp tug: the kite answers in the same instant.
        const v = d.speed * 0.45;
        p.vx = p.vx * 0.35 + Math.cos(p.a) * v; p.vy = p.vy * 0.35 + Math.sin(p.a) * v;
        this.emit('pull', { i: p.i });
      } else {
        if (this.law.flip) p.dir = -p.dir;
        if (this.has('vane')) p.dir = this.shortWay(p);
        this.emit('slack', { i: p.i });
      }
    }
    if (p.launch > 0) {
      p.launch -= dt;
      p.y += (this.H * 0.55 - p.y) * Math.min(1, 5 * dt);
      if (p.launch <= 0) { p.launch = 0; p.grace = 1.0; }
    }
    if (p.grace > 0) p.grace = Math.max(0, p.grace - dt);
    if (hold) {
      p.slackT = 0;
      p.sag += (0 - p.sag) * Math.min(1, 16 * dt);
      const sp = d.speed * (this.has('reel') ? 1.2 : 1), k = Math.min(1, 7.5 * dt);
      p.vx += (Math.cos(p.a) * sp - p.vx) * k;
      p.vy += (Math.sin(p.a) * sp - p.vy) * k;
    } else {
      p.slackT += dt;
      p.sag += (1 - p.sag) * Math.min(1, 6 * dt);
      // The spin winds up softly, so short taps are fine corrections and long ones whole turns.
      const sp = d.spin * (this.has('feather') ? 1.25 : 1);
      p.a = wrap(p.a + p.dir * sp * (0.5 + 0.5 * Math.min(1, p.slackT / 0.18)) * dt);
      const drag = Math.exp(-(this.has('feather') ? 3.2 : 2.0) * dt);
      p.vx *= drag; p.vy = p.vy * drag + 30 * dt;
      // A loose kite never sinks onto the roofs by itself; only pulling into them earths it.
      const over = this.floor - 95 - p.y;
      if (over < 60) p.vy -= (60 - over) * 5 * dt;
    }
    this.carry(p, dt);
    // charge
    const cap = this.cap(p);
    p.inCloud = null;
    if (this.state === 'play') {
      const c = this.cloudAt(p.x, p.y);
      if (c) {
        p.inCloud = c;
        if (hold && p.launch <= 0) {
          const g = Math.min(4.2 * (this.has('sponge') ? 1.6 : 1) * dt, c.juice);
          c.juice -= g; this.addCharge(p, g);
        }
      } else if (!hold && p.slackT > 1.0 && !p.over && !this.has('rubber')) {
        p.charge = Math.max(0, p.charge - 1.6 * dt);
      }
      if (this.has('rain') && hold && this.inRain(p.x)) this.addCharge(p, 1.5 * dt);
      if (p.over > 0) {
        p.over -= dt;
        if (p.charge < cap - 0.001) p.over = 0;
        else if (p.slackT > LETGO) this.discharge(p);
        else if (p.over <= 0) this.strike(p);
      }
    }
    this.shape(p);
  }

  /** Which way round the nose reaches the nearest weaker line, or a cloud, first. */
  shortWay(p) {
    let best = null, bd = Infinity;
    const see = (x, y, w) => { const d = Math.hypot(x - p.x, y - p.y) + w; if (d < bd) { bd = d; best = Math.atan2(y - p.y, x - p.x); } };
    for (const r of this.rivals) if (r.launch <= 0 && !r.hurt && !r.leaving && level(r) < level(p)) see(r.line[5].x, r.line[5].y, 0);
    for (const c of this.clouds) if (c.juice > 1) see(c.x, c.y, 200);
    return best === null ? p.dir : Math.sign(wrap(best - p.a)) || 1;
  }

  /** What a cut does to the winner's number: normally it costs what the loser held. */
  pay(p, n) {
    if (this.law.eat) { this.addCharge(p, Math.max(1, n)); return; }
    p.charge = Math.max(0, p.charge - Math.max(this.has('bounty') ? 0 : 1, n - (this.has('bounty') ? 1 : 0)));
  }

  addCharge(p, g) {
    const cap = p.isPlayer ? this.cap(p) : 9;
    const before = level(p);
    p.charge = Math.min(cap, p.charge + g);
    if (p.isPlayer && level(p) > before) this.emit('charge', { i: p.i, n: level(p) });
    if (p.isPlayer && p.charge >= cap - 1e-6 && !p.over && this.state === 'play') {
      p.over = p.def.over;
      this.emit('full', { i: p.i });
    }
  }

  carry(k, dt) {
    let wx = 0;
    for (const g of this.gusts) if (g.t > g.warn && k.y > g.y && k.y < g.y + g.h) wx += g.dir * g.force;
    k.x += (k.vx + wx) * dt; k.y += k.vy * dt;
    const m = 34, bounce = k.isPlayer;
    if (k.x < m || k.x > this.W - m) {
      const left = k.x < m;
      k.x = left ? m : this.W - m;
      if (left ? k.vx < 0 : k.vx > 0) k.vx *= -0.7;
      if (bounce && (left ? Math.cos(k.a) < 0 : Math.cos(k.a) > 0) && k.hold) { k.a = wrap(Math.PI - k.a); this.emit('edge', { i: k.i, x: k.x, y: k.y }); }
    }
    if (k.y < 78) {
      k.y = 78; if (k.vy < 0) k.vy *= -0.7;
      if (bounce && Math.sin(k.a) < 0 && k.hold) { k.a = wrap(-k.a); this.emit('edge', { i: k.i, x: k.x, y: k.y }); }
    }
    const low = this.floor - 34;
    const pulledDown = k.isPlayer && (k.hold || k.vy > 150);
    if (k.y > low) {
      k.y = low;
      if (k.vy > 0) k.vy *= -0.6;
      if (bounce) {
        if (k.hold && Math.sin(k.a) > 0) k.a = wrap(-k.a);
        if (pulledDown) {
          if (level(k) > 0) this.emit('earth', { i: k.i, x: k.x, y: k.y, n: level(k) });
          k.charge = 0; k.over = 0;
        }
      }
    }
    // Whoever holds the line runs along the roofs below the kite.
    const dx = k.x - k.ax, reach = 70;
    if (Math.abs(dx) > reach) k.ax += Math.sign(dx) * Math.min(Math.abs(dx) - reach, 125 * dt);
  }

  shape(k) {
    const x0 = k.ax, y0 = this.floor + 14, x1 = k.x, y1 = k.y;
    const mx = (x0 + x1) / 2 + (x0 - x1) * 0.12 * k.sag, my = (y0 + y1) / 2 + k.sag * Math.min(70, (y0 - y1) * 0.22);
    for (let i = 0; i <= SEGS; i++) {
      const t = i / SEGS, u = 1 - t;
      const q = k.line[i] || (k.line[i] = { x: 0, y: 0 });
      q.x = u * u * x0 + 2 * u * t * mx + t * t * x1;
      q.y = u * u * y0 + 2 * u * t * my + t * t * y1;
    }
  }

  cloudAt(x, y) {
    for (const c of this.clouds) {
      if (c.juice > 0 && c.grown > 0.6 && ((x - c.x) / c.r) ** 2 + ((y - c.y) / (c.r * 0.72)) ** 2 < 1) return c;
    }
    return null;
  }
  inRain(x) { return this.rains.some((r) => x > r.x && x < r.x + r.w); }

  // ---------- charge that has nowhere to go ----------
  discharge(p) {
    const clap = p.over <= CLAP_AT || this.has('drum') || !!this.law.clap;
    const n = level(p), reach = CLAP_R * (this.has('horn') ? 1.5 : 1);
    p.charge = 0; p.over = 0;
    this.emit('discharge', { i: p.i, x: p.x, y: p.y, clap });
    if (!clap) return;
    this.feats.add('clap');
    this.emit('clap', { x: p.x, y: p.y, r: reach, i: p.i });
    let k = 0;
    const near = this.rivals.filter((r) => r.launch <= 0 && !r.hurt && Math.hypot(r.x - p.x, r.y - p.y) < reach)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    for (const r of near) {
      if (level(r) <= 4) this.cutRival(p, r, k++, r.x, r.y, n, 'clap');
      else { r.charge = Math.max(0, r.charge - 4); r.over = 0; }
    }
    if (this.mode === 'duel') {
      const q = this.players[1 - p.i];
      if (q.dead <= 0 && Math.hypot(q.x - p.x, q.y - p.y) < CLAP_R) { q.charge = Math.max(0, q.charge - 4); q.over = 0; }
    }
  }

  strike(p) {
    this.emit('strike', { i: p.i, x: p.x, y: p.y, ax: p.ax });
    this.losePlayer(p, { type: 'strike', mine: level(p) });
  }

  losePlayer(p, cause) {
    if (p.dead > 0) return;
    this.debris.push({ x: p.x, y: p.y, vx: p.vx * 0.3, vy: -40, a: p.a, kind: 'player', i: p.i, t: 0, dead: true });
    this.emit('lost', { i: p.i, x: p.x, y: p.y, cause });
    this.loss = cause;
    this.front.lost = true;
    p.charge = 0; p.over = 0; p.dead = 1.1; p.hold = false;
    if (this.mode === 'duel') {
      const w = 1 - p.i;
      this.points[w]++;
      this.emit('point', { i: w });
      if (this.points[w] >= DUEL_TO) this.finish();
      return;
    }
    this.lives--;
    if (this.lives <= 0) this.finish();
  }

  finish() {
    this.state = 'over';
    this.emit('over');
  }

  relaunch(p) {
    const n = this.players.length;
    let x = n === 1 ? this.W / 2 : this.W * (p.i ? 0.72 : 0.28), best = -1;
    for (let k = 1; k < 8; k++) {
      const cx = (this.W * k) / 8;
      const d = Math.min(400, ...this.rivals.map((r) => Math.min(Math.abs(r.x - cx), Math.abs(r.ax - cx)))) - Math.abs(cx - x) * 0.15;
      if (d > best) { best = d; p.x = cx; }
    }
    p.ax = p.x; p.y = this.floor - 40; p.vx = p.vy = 0; p.a = -Math.PI / 2; p.dead = 0;
    p.charge = Math.min(n === 1 ? p.def.start : 2, this.cap(p) - 1); p.launch = 0.8; p.slackT = 0; p.over = 0; p.sag = 0.4;
    this.shape(p);
    this.emit('relaunch', { i: p.i });
  }

  // ---------- rivals ----------
  moveRival(r, dt) {
    r.age += dt; r.mt += dt;
    if (r.slow > 0) r.slow -= dt;
    if (r.hurt > 0) r.hurt = Math.max(0, r.hurt - dt);
    if (r.leaving) {
      r.y += 420 * dt; r.hold = false; r.sag = Math.min(1.4, r.sag + dt);
      if (r.y > this.floor - 20) r.gone = true;
      this.shape(r);
      return;
    }
    if (r.launch > 0) {
      r.launch -= dt;
      r.y += (r.ty - r.y) * Math.min(1, 3.2 * dt);
      r.a = -Math.PI / 2 + Math.sin(r.age * 9) * 0.25;
      if (r.launch <= 0) r.launch = 0;
      this.shape(r);
      return;
    }
    const want = think(this, r, dt);
    r.hold = want.pull;
    if (want.pull) {
      r.slackT = 0;
      r.sag += (0 - r.sag) * Math.min(1, 12 * dt);
      const sp = want.speed * (r.slow > 0 ? 0.25 : 1), k = Math.min(1, 5 * dt);
      r.vx += (Math.cos(r.a) * sp - r.vx) * k; r.vy += (Math.sin(r.a) * sp - r.vy) * k;
    } else {
      r.slackT += dt;
      r.sag += (1 - r.sag) * Math.min(1, 5 * dt);
      const g = Math.exp(-1.8 * dt);
      r.vx *= g; r.vy = r.vy * g + (r.dizzy > 0 ? 40 : 12) * dt;
    }
    if (r.trail) { r.trail.unshift({ x: r.x, y: r.y }); if (r.trail.length > 150) r.trail.pop(); }
    this.carry(r, dt);
    this.shape(r);
  }

  crossings(dt) {
    const alive = this.players.filter((p) => p.dead <= 0);
    if (this.mode === 'duel' && alive.length === 2) this.duelCross(alive[0], alive[1], dt);
    for (const p of alive) {
      for (const r of this.rivals) {
        if (p.dead > 0 || r.gone || this.state !== 'play') continue;
        if (r.tie[p.i] > 0) r.tie[p.i] -= dt;
        const at = this.crossAt(p, r);
        if (!at) { r.skip[p.i] = false; continue; }
        // Lines that already touch when somebody comes up do not count until they part.
        if (p.launch > 0 || r.launch > 0 || r.hurt > 0 || r.leaving) { r.skip[p.i] = true; continue; }
        const a = level(p), b = level(r);
        if (a > b || (a === b && (p.def.ties || this.has('glass')))) {
          r.skip[p.i] = false;
          this.win(p, r, at);
        } else if (r.skip[p.i] || p.grace > 0) {
          r.skip[p.i] = true;
        } else if (a === b) {
          if (r.tie[p.i] <= 0) { r.tie[p.i] = 0.5; this.emit('tie', { x: at.x, y: at.y, n: a, i: p.i }); }
        } else if (this.has('knot') && !p.knotUsed) {
          p.knotUsed = true; p.charge = 0; p.over = 0; p.grace = 1.4; r.skip[p.i] = true;
          r.charge = Math.max(0, r.charge - Math.max(1, a));
          this.emit('knot', { x: at.x, y: at.y, i: p.i });
        } else {
          this.emit('burnt', { x: at.x, y: at.y, i: p.i, line: copy(p.line), kind: r.kind });
          r.charge = Math.max(0, r.charge - Math.max(1, a));
          this.losePlayer(p, { type: 'cross', kind: r.kind, mine: a, theirs: b });
        }
      }
    }
  }

  duelCross(p, q, dt) {
    if (this.dtie > 0) this.dtie -= dt;
    const at = this.crossAt(p, q);
    if (!at) { this.dskip = false; return; }
    if (p.launch > 0 || q.launch > 0 || p.grace > 0 || q.grace > 0) { this.dskip = true; return; }
    const a = level(p), b = level(q);
    if (a === b) {
      if (!(this.dtie > 0)) { this.dtie = 0.5; this.emit('tie', { x: at.x, y: at.y, n: a, i: 0 }); }
      return;
    }
    if (this.dskip) return;
    const w = a > b ? p : q, l = a > b ? q : p;
    const lost = level(l);
    this.emit('burnt', { x: at.x, y: at.y, i: l.i, line: copy(l.line), by: w.i });
    w.charge = Math.max(0, w.charge - Math.max(1, lost)); w.over = 0;
    this.losePlayer(l, { type: 'rival', mine: lost, theirs: Math.max(a, b) });
  }

  crossAt(p, r) {
    const A = p.line, B = r.line;
    if (Math.min(p.x, p.ax) - 20 > Math.max(r.x, r.ax) + 20 || Math.max(p.x, p.ax) + 20 < Math.min(r.x, r.ax) - 20) return null;
    for (let i = 0; i < SEGS; i++) for (let j = 0; j < SEGS; j++) {
      const m = meet(A[i].x, A[i].y, A[i + 1].x, A[i + 1].y, B[j].x, B[j].y, B[j + 1].x, B[j + 1].y);
      if (m) return m;
    }
    return null;
  }

  // ---------- lightning ----------
  win(p, r, at) {
    const n = level(p);
    if (n >= 9) this.feats.add('full');
    if (level(r) >= 7) this.feats.add('giant');
    this.emit('zap', { x: at.x, y: at.y, i: p.i, from: copy(p.line), to: copy(r.line) });
    this.pay(p, level(r));
    this.cutRival(p, r, 0, at.x, at.y, n, 'cross');
    this.chains.push({ p, x: at.x, y: at.y, k: 1, t: 0.12, n });
  }

  /** How far lightning can jump from here with this much charge left. */
  jump(p, x) {
    return (150 + 17 * level(p)) * p.def.range * (this.has('coil') ? 1.6 : 1) * (this.inRain(x) ? 1.7 : 1);
  }

  runChains(dt) {
    for (const c of this.chains) {
      c.t -= dt;
      if (c.t > 0 || c.end) continue;
      const left = level(c.p), reach = this.jump(c.p, c.x);
      let best = null, bd = reach, bx = 0, by = 0;
      if (left > 0 && c.p.dead <= 0) {
        for (const r of this.rivals) {
          if (r.gone || r.launch > 0 || r.hurt > 0 || r.leaving || level(r) >= left) continue;
          for (const q of r.line) {
            const d = Math.hypot(q.x - c.x, q.y - c.y);
            if (d < bd) { bd = d; best = r; bx = q.x; by = q.y; }
          }
        }
      }
      if (!best) { c.end = true; continue; }
      this.emit('hop', { x: c.x, y: c.y, x2: bx, y2: by, k: c.k, to: copy(best.line), i: c.p.i });
      this.pay(c.p, level(best));
      this.cutRival(c.p, best, c.k, bx, by, c.n, 'chain');
      c.x = bx; c.y = by; c.k++; c.t = 0.12;
    }
    this.chains = this.chains.filter((c) => !c.end);
  }

  cutRival(p, r, k, x, y, n, how) {
    if (r.gone) return;
    const gain = r.points * Math.max(1, n) * (k + 1);
    this.score += gain;
    this.bestChain = Math.max(this.bestChain, k + 1);
    if (k >= 2) this.feats.add('chain3');
    if (k >= 4) this.feats.add('chain5');
    if (r.kind === 'hawk' && r.mode === 'tired') this.feats.add('hawk');
    r.hp--;
    this.emit('cut', { x, y, kx: r.x, ky: r.y, kind: r.kind, gain, k, n, how, i: p.i, line: copy(r.line), hp: r.hp, id: r.id });
    if (r.hp > 0) { r.hurt = 1.6; r.charge = 0; r.mode = 'start'; r.mt = 0; r.dizzy = 0; r.vx = (r.x < this.W / 2 ? 1 : -1) * 200; return; }
    r.gone = true;
    this.cuts++;
    this.debris.push({ x: r.x, y: r.y, vx: r.vx * 0.3, vy: -30, a: r.a, kind: r.kind, t: 0, look: r.look });
    const f = this.front;
    if (r.kind === f.intro) f.introDone = true;
    if (r.kind === 'twin') {
      const other = this.rivals.find((q) => !q.gone && q.pair === r.pair && q !== r);
      if (other) { other.charge = Math.min(8, other.charge + level(r) + 1); other.mode = 'angry'; other.mt = 0; this.emit('angry', { x: other.x, y: other.y }); }
    }
    if (f.boss) {
      if (r.kind === f.boss) { 
        this.feats.add(f.boss);
        if (f.boss === 'drum' && this.storm !== 'thunder') this.feats.add(this.storm);
        if (f.boss === 'dragon') { this.beaten.add(this.storm); if (STORM_IDS.every((id) => this.beaten.has(id))) this.feats.add('crown'); }
        this.clearFront();
      }
    } else if (++f.cuts >= f.need) this.clearFront();
  }

  // ---------- falling kites, rings, weather ----------
  moveDebris(dt) {
    const reach = this.has('net') ? 105 : 50;
    for (const d of this.debris) {
      d.t += dt;
      d.vy += (78 - d.vy) * Math.min(1, 1.6 * dt);
      d.vx *= Math.exp(-1.2 * dt);
      d.x = clamp(d.x + (d.vx + Math.sin(d.t * 2.4) * 46) * dt, 24, this.W - 24);
      d.y += d.vy * dt;
      d.a += Math.cos(d.t * 2.4) * 1.6 * dt;
      if (d.y > this.floor - 6) { d.gone = true; continue; }
      if (d.dead || d.t < 0.35) continue;
      for (const p of this.players) {
        if (p.dead > 0 || p.launch > 0 || Math.hypot(p.x - d.x, p.y - d.y) > reach) continue;
        d.gone = true;
        this.catches++;
        if (this.catches >= 5) this.feats.add('runner');
        const gain = 20 * (this.front.i + 1);
        this.score += gain;
        this.addCharge(p, this.has('net') ? 2 : 1);
        this.emit('catch', { x: d.x, y: d.y, i: p.i, gain });
        if (this.mode !== 'duel' && this.lives < 5 && ++this.scraps >= CATCHES_PER_LIFE) {
          this.scraps = 0; this.lives++; this.emit('life', { x: d.x, y: d.y });
        }
        break;
      }
    }
    this.debris = this.debris.filter((d) => !d.gone);
  }

  moveRings(dt) {
    for (const g of this.rings) {
      g.r += g.v * dt;
      for (const p of this.players) {
        if (p.dead > 0 || p.launch > 0 || g.hit[p.i]) continue;
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < g.r && d > g.r - 30) {
          g.hit[p.i] = true;
          if (p.hold) {
            const n = Math.min(3, p.charge);
            p.charge -= n; p.over = 0;
            p.vx += ((p.x - g.x) / d) * 260; p.vy += ((p.y - g.y) / d) * 260;
            this.emit('shaken', { x: p.x, y: p.y, i: p.i, n: Math.round(n) });
          } else this.emit('slipped', { x: p.x, y: p.y, i: p.i });
        }
      }
    }
    this.rings = this.rings.filter((g) => g.r < g.max);
  }

  addBolt(x, warn = 1.7) {
    const b = { x: clamp(x, 60, this.W - 60), w: 104, t: 0, warn };
    this.bolts.push(b);
    this.emit('warn', { x: b.x });
    return b;
  }

  weather(dt) {
    const f = this.front, play = this.state === 'play';
    for (const c of this.clouds) {
      c.grown = Math.min(1, c.grown + dt / 1.6);
      c.x += c.vx * dt;
      if (this.has('magnet')) {
        const p = this.players[0], d = Math.hypot(p.x - c.x, p.y - c.y) || 1;
        c.x += ((p.x - c.x) / d) * 34 * dt; c.y = clamp(c.y + ((p.y - c.y) / d) * 26 * dt, this.H * 0.14, this.H * 0.6);
      }
      if (c.x < c.r * 0.7) c.vx = Math.abs(c.vx); else if (c.x > this.W - c.r * 0.7) c.vx = -Math.abs(c.vx);
      if (c.juice <= 0.05) { c.juice = 0; c.fade = (c.fade || 0) + dt; }
    }
    this.clouds = this.clouds.filter((c) => !(c.fade > 0.9));
    if (this.clouds.filter((c) => !c.fade).length < f.clouds && play) {
      f.cloudIn = (f.cloudIn ?? 1.4) - dt;
      if (f.cloudIn <= 0) { this.addCloud(); f.cloudIn = 1.4; }
    }
    for (const g of this.gusts) g.t += dt;
    this.gusts = this.gusts.filter((g) => g.t < g.warn + g.life);
    for (const r of this.rains) r.x += r.vx * dt;
    this.rains = this.rains.filter((r) => (r.vx > 0 ? r.x < this.W : r.x + r.w > 0) && !r.stop);
    for (const b of this.bolts) {
      b.t += dt;
      if (b.t < b.warn || b.done) continue;
      b.done = true;
      this.emit('bolt', { x: b.x });
      if (!play) continue;
      for (const k of [...this.players, ...this.rivals]) {
        if (k.dead > 0 || k.launch > 0 || !k.hold || Math.abs(k.x - b.x) > b.w / 2) continue;
        this.addCharge(k, 5);
        this.emit('struck', { x: k.x, y: k.y, i: k.isPlayer ? k.i : -1 });
      }
    }
    this.bolts = this.bolts.filter((b) => b.t < b.warn + 0.5);
    if (!play) return;
    if (this.mode === 'duel') { f.gusts = f.t > 40 ? 1 : 0; f.bolts = f.t > 75 ? 2 : 0; f.rain = f.t > 20 ? 1 : 0; if (f.t > 45) f.mix = ['sparrow', 'sparrow', 'crane', 'toad']; }
    if (f.gusts && (f.gustIn -= dt) <= 0) {
      f.gustIn = 11 / f.gusts;
      const h = this.H * 0.2;
      this.gusts.push({ y: this.H * (0.1 + this.rand() * 0.5), h, dir: this.rand() < 0.5 ? -1 : 1, force: 130, t: 0, warn: 1.4, life: 5 });
      this.emit('gust');
    }
    if (f.rain && this.rains.length < f.rain && (f.rainIn -= dt) <= 0) {
      f.rainIn = 4;
      const w = this.W * (0.24 + this.rand() * 0.1), right = this.rand() < 0.5;
      this.rains.push({ x: right ? -w : this.W, w, vx: (right ? 1 : -1) * (26 + this.rand() * 16) });
      this.emit('rain');
    }
    if (f.bolts && (f.boltIn -= dt) <= 0) {
      f.boltIn = 8 / f.bolts;
      const p = this.players[Math.floor(this.rand() * this.players.length)];
      this.addBolt(this.rand() < 0.5 ? p.x + (this.rand() - 0.5) * 160 : this.rand() * this.W);
    }
    for (const l of this.later) { l.t -= dt; if (l.t <= 0) { l.fn(); l.done = true; } }
    this.later = this.later.filter((l) => !l.done);
  }

  // ---------- who comes when ----------
  director(dt) {
    const f = this.front;
    f.spawnIn -= dt;
    if (f.boss && !f.bossOut && f.t > 1.2) {
      f.bossOut = true;
      const b = this.addRival(f.boss, { x: this.W / 2, y: this.H * 0.26, charge: 3, launch: 2.4 });
      if (f.again) { b.hp = b.hpMax = b.hp + 2; }
      f.spawnIn = 5;
    }
    const live = this.rivals.filter((r) => !r.gone).length;
    const room = f.introDone || f.t > 11 ? f.alive : 2;
    if (live < room && f.spawnIn <= 0) {
      f.spawnIn = 0.9;
      let kind;
      if (f.intro && f.spawned === 0) kind = f.intro;
      else if (!f.introDone && f.t < 11) kind = 'sparrow';
      else kind = f.mix[Math.floor(f.rand() * f.mix.length)];
      const [lo, hi] = f.base;
      let c = lo + Math.floor(f.rand() * (hi - lo + 1));
      if (kind === 'sparrow') c = Math.min(c, lo + (f.i > 4 ? 1 : 0));
      if (kind === 'magpie') c = 0;
      if (kind === 'hawk') c = Math.max(4, c);
      if (f.intro && f.spawned === 0 && kind !== 'hawk') c = Math.min(c, 1);
      c = Math.min(8, c + f.pressure);
      f.spawned++;
      if (kind === 'twin') {
        const id = this.ids++;
        const x = clamp(this.spawnX(), 130, this.W - 130), y = this.H * (0.24 + f.rand() * 0.25);
        const a = this.addRival('twin', { x: x - 62, y, charge: c }), b = this.addRival('twin', { x: x + 62, y: y + 24, charge: Math.max(0, c - 1) });
        a.pair = b.pair = id; a.lead = true;
      } else {
        const r = this.addRival(kind, { charge: c });
        if (f.intro === kind && !f.introShown) { f.introShown = true; this.emit('intro', { kind, id: r.id }); }
      }
      if (f.intro === 'twin' && kind === 'twin' && !f.introShown) { f.introShown = true; this.emit('intro', { kind }); }
    }
    // Now and then a little flock rises side by side: weak, close together, made for a chain.
    if (this.mode !== 'duel' && !f.boss && f.i > 0 && f.introDone && (f.flockIn -= dt) <= 0) {
      f.flockIn = 17;
      const n = 3 + (f.i > 5 ? 1 : 0), gap = 66, half = (n - 1) * gap / 2;
      const x = clamp(this.spawnX(), 60 + half, this.W - 60 - half), y = this.H * (0.24 + f.rand() * 0.2);
      for (let k = 0; k < n; k++) this.addRival('sparrow', { x: x - half + k * gap, y: y + (k % 2) * 34, charge: Math.min(1, f.base[0]), launch: 1.5 + k * 0.12 });
      this.emit('flock', { x });
    }
    // Nobody can sit a storm out: it grows until somebody acts.
    if (this.mode !== 'duel' && f.t > (f.boss ? 75 : 48) + f.pressure * 9) {
      f.pressure++;
      for (const r of this.rivals) if (r.kind !== 'magpie' && r.launch <= 0 && r.hp === 1) r.charge = Math.min(8, r.charge + 1);
      this.emit('pressure', { n: f.pressure });
    }
  }

  clearFront() {
    if (this.state !== 'play') return;
    const f = this.front;
    this.state = 'clear';
    f.clearT = f.boss ? 3.0 : 2.0;
    for (const r of this.rivals) if (!r.gone) r.leaving = true;
    this.bolts = []; this.rings = []; this.later = []; this.chains = [];
    for (const p of this.players) { p.over = 0; if (level(p) >= this.cap(p)) p.charge = this.cap(p) - 1; }
    const bonus = 50 * (f.i + 1);
    this.score += bonus;
    if (f.i >= 4 && !f.lost) this.feats.add('clean');
    if (f.i >= 11) this.feats.add('beyond');
    if ((f.boss || (f.i > 3 && f.i < 8)) && this.lives < 5) { this.lives++; this.emit('life', { x: this.W / 2, y: this.H / 2 }); }
    this.emit('clear', { i: f.i, bonus, boss: f.boss });
  }

  endFront() {
    if (this.front.id === 'dragon' && !this.front.again) { this.state = 'won'; this.emit('won'); return; }
    this.makeOffer();
  }

  makeOffer() {
    const r = rng(this.seed ^ Math.imul(this.front.i + 3, 0xC2B2AE35));
    const pool = Object.keys(PARTS).filter((id) => partOpen(id, this.done) && !this.has(id));
    const out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    for (const extra of ['spare', 'purse']) if (out.length < 3) out.push(extra);
    this.offer = out;
    this.state = 'offer';
    this.emit('offer');
  }

  /** Go on after the ending. */
  flyOn() { if (this.state === 'won') this.makeOffer(); }

  choose(id) {
    if (this.state !== 'offer' || !this.offer.includes(id)) return false;
    if (id === 'spare') this.lives = Math.min(5, this.lives + 1);
    else if (id === 'purse') this.score += 200 * (this.front.i + 1);
    else this.parts.push(id);
    this.offer = null;
    this.state = 'play';
    this.rivals = [];
    for (const p of this.players) if (p.dead > 0) { p.dead = 0; this.relaunch(p); }
    this.startFront(this.front.i + 1);
    return true;
  }
}

const mode2start = (d, n) => (n === 1 ? d.start : 2);
const copy = (line) => line.map((q) => ({ x: q.x, y: q.y }));

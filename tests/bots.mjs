// Simple players of different skill. A bot is called every tick and says whether the button is down.
import { Storm, DT, level, wrap, rng } from '../public/js/rules.js';

/** opts: react = seconds between decisions, aim = how exactly it steers, wise = 0..1 how well it judges danger */
export function pilot({ react = 0.2, aim = 0.35, wise = 0.5, seed = 1 } = {}) {
  const rand = rng(seed * 7919 + 13);
  const mem = [{}, {}];
  return (s, i) => {
    const m = mem[i], p = s.players[i];
    if (s.state === 'ready') return true;
    if (p.dead > 0) return false;
    m.t = (m.t ?? 0) - DT;
    if (m.t <= 0) {
      m.t = react * (0.6 + 0.8 * rand());
      m.goal = pick(s, p, wise, rand);
      m.err = (rand() - 0.5) * aim;
      // Somebody who has not learnt the rule yet does not let go when full.
      m.saw = p.over > 0 && rand() < 0.25 + wise * 0.7;
    }
    if (m.saw && p.over > 0 && !m.goal.kill) return !(p.over < (wise > 0.8 ? 0.65 : 1.6));
    const want = m.goal.a + m.err;
    const diff = Math.abs(wrap(want - p.a));
    return p.hold ? diff < 0.5 + aim * 0.6 : diff < 0.1 + aim * 0.45;
  };
}

function pathRisk(s, p, a, wise) {
  // Fly the heading in the head and see whose line would be touched.
  let bad = 0, good = 0;
  const x2 = p.x + Math.cos(a) * 230, y2 = p.y + Math.sin(a) * 230;
  const near = (r) => r.line.some((q) => dseg(q.x, q.y, p.x, p.y, x2, y2) < 34) || r.line.some((q) => dseg(q.x, q.y, p.ax, s.floor, x2, y2) < 26);
  for (const r of s.rivals) {
    if (r.launch > 0 || r.hurt > 0 || !near(r)) continue;
    if (level(r) >= level(p)) bad++; else good++;
    if (r.mode === 'dash' || r.mode === 'aim') bad += 0.5;
  }
  if (y2 > s.floor - 60) bad += 0.6;
  return good * 0.6 - bad * 3 * wise;
}
function dseg(x, y, a, b, c, d) {
  const l = (c - a) ** 2 + (d - b) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l));
  return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
}

function pick(s, p, wise, rand) {
  let best = null, bv = -Infinity;
  const mine = level(p);
  const targets = [];
  for (const r of s.rivals) {
    if (r.launch > 0 || r.hurt > 0) continue;
    if (mine > level(r) || rand() > 0.35 + wise * 0.65) {
      const q = r.line[5], side = Math.sign(q.x - p.x) || 1;
      targets.push({ x: q.x + side * 60, y: q.y, v: 2 + (r.hp > 1 ? 2 : 0) + (r.dizzy > 0 ? 1 : 0), kill: mine > level(r) });
    }
  }
  if (mine < s.cap(p) - 1) for (const c of s.clouds) if (c.juice > 1 && c.grown > 0.6) targets.push({ x: c.x, y: c.y, v: mine < 4 ? 2.6 : 1.2 });
  for (const d of s.debris) if (!d.dead) targets.push({ x: d.x, y: d.y, v: 1.7 });
  for (const t of targets) {
    const a = Math.atan2(t.y - p.y, t.x - p.x), d = Math.hypot(t.x - p.x, t.y - p.y);
    const v = t.v - d / 400 + pathRisk(s, p, a, wise);
    if (v > bv) { bv = v; best = { a, kill: t.kill }; }
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, v = -0.4 + pathRisk(s, p, a, wise) + (Math.sin(a) > 0 && p.y > s.H * 0.6 ? -1 : 0);
    if (v > bv) { bv = v; best = { a }; }
  }
  return best;
}

export const BOTS = {
  beginner: (seed) => pilot({ react: 0.42, aim: 0.85, wise: 0.15, seed }),
  casual: (seed) => pilot({ react: 0.26, aim: 0.45, wise: 0.6, seed }),
  strong: (seed) => pilot({ react: 0.1, aim: 0.18, wise: 1, seed }),
  // dull strategies that must not work
  idle: () => (s) => s.state === 'ready',
  holder: () => () => true,
  tapper: () => (s) => Math.floor(s.t * 3) % 2 === 0,
  turtle: () => (s, i) => { const p = s.players[i]; return s.state === 'ready' || (p.y > s.H * 0.6 && Math.sin(p.a) < -0.8); },
};

export function play(name, seed, { mode = 'storm', max = 900, aspect = 1.6, done = new Set(), kites, from = 0, storm = 'thunder' } = {}) {
  const s = new Storm({ mode, seed, aspect, done, kites, from, storm });
  const bot = BOTS[name](seed);
  const other = mode === 'duel' || mode === 'together' ? BOTS[name](seed + 999) : null;
  const causes = {}, fronts = [];
  let t0 = 0;
  while (s.t < max) {
    if (s.state === 'over') break;
    if (s.state === 'offer') { s.choose(s.offer[0]); }
    if (s.state === 'won') { s.wonAt = s.t; s.flyOn(); }
    s.step([bot(s, 0), other ? other(s, 1) : false]);
    for (const e of s.drain()) {
      if (e.type === 'lost') { const k = e.cause.kind || e.cause.type; causes[k] = (causes[k] || 0) + 1; }
      if (e.type === 'clear') { fronts.push(Math.round(s.t - t0)); t0 = s.t; }
    }
  }
  return { t: s.t, score: s.score, front: s.front.i + 1, cuts: s.cuts, catches: s.catches, chain: s.bestChain, won: s.wonAt, causes, fronts, feats: [...s.feats], points: s.points, state: s.state };
}

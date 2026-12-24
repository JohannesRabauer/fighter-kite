// How every rival decides. They fly by the player's rules: turn on a slack line, shoot on a tight one.
import { level, wrap, clamp } from './rules.js';

const REST = { pull: false, speed: 0 };

function nearest(s, r) {
  let best = null, bd = Infinity;
  for (const p of s.players) {
    if (p.dead > 0) continue;
    const d = Math.hypot(p.x - r.x, p.y - r.y);
    if (d < bd) { bd = d; best = p; }
  }
  return { p: best, d: bd };
}

/** Turn towards a point on the slack line, then pull. */
function fly(r, x, y, dt, speed = r.def.speed, turn = r.def.turn) {
  const diff = wrap(Math.atan2(y - r.y, x - r.x) - r.a);
  const tol = r.hold ? 0.55 : 0.12;
  if (Math.abs(diff) > tol) {
    r.a = wrap(r.a + Math.sign(diff) * Math.min(Math.abs(diff), turn * dt));
    return REST;
  }
  r.a = wrap(r.a + clamp(diff, -0.5 * dt, 0.5 * dt));
  return { pull: true, speed };
}

const near = (r, d = 46) => Math.hypot(r.wx - r.x, r.wy - r.y) < d;
function roam(s, r, dt, speed) {
  if (near(r) || r.mt > 5) {
    r.wx = 70 + s.rand() * (s.W - 140); r.wy = s.H * (0.16 + s.rand() * 0.42); r.mt = 0;
  }
  return fly(r, r.wx, r.wy, dt, speed);
}
function go(r, mode) { r.mode = mode; r.mt = 0; }

function drink(s, r, rate, dt) {
  const c = s.cloudAt(r.x, r.y);
  if (c && r.charge < 9) { const g = Math.min(rate * dt, c.juice); c.juice -= g; s.addCharge(r, g); }
  return c;
}
function bestCloud(s, r) {
  let best = null, bv = -1;
  for (const c of s.clouds) {
    if (c.juice < 1 || c.grown < 0.6) continue;
    const v = c.juice / (200 + Math.hypot(c.x - r.x, c.y - r.y));
    if (v > bv) { bv = v; best = c; }
  }
  return best;
}
/** Fly through the middle of a player's line and out the other side. */
function attack(r, p, dt, speed) {
  r.hunting = true;
  const m = p.line[5], side = Math.sign(m.x - r.x) || 1;
  return fly(r, m.x + side * 90, m.y, dt, speed);
}

const MINDS = {
  sparrow(s, r, dt) { return roam(s, r, dt); },

  // Careful: keeps away from a higher number, but only watches your kite, not your line.
  crane(s, r, dt) {
    const { p, d } = nearest(s, r);
    if (r.charge < 5) drink(s, r, 0.9, dt);
    if (p && level(p) > level(r) && d < 250) {
      r.scared = 0.4;
      const away = Math.atan2(r.y - p.y, r.x - p.x);
      let x = r.x + Math.cos(away) * 200, y = r.y + Math.sin(away) * 160;
      if (x < 60 || x > s.W - 60) y = r.y + (r.y > p.y ? 200 : -200);
      return fly(r, clamp(x, 50, s.W - 50), clamp(y, 70, s.H * 0.7), dt);
    }
    r.scared = Math.max(0, (r.scared || 0) - dt);
    const c = r.charge < 5 ? bestCloud(s, r) : null;
    return c && Math.hypot(c.x - r.x, c.y - r.y) > 30 ? fly(r, c.x, c.y, dt, r.def.speed * 0.75) : roam(s, r, dt, r.def.speed * 0.7);
  },

  // Greedy: never leaves a cloud before it is much too full, then hangs there empty and dizzy.
  toad(s, r, dt) {
    if (r.dizzy > 0) {
      r.dizzy -= dt; r.a = wrap(r.a + 5.5 * dt);
      return REST;
    }
    if (r.over > 0) {
      r.over -= dt;
      if (r.over <= 0) { r.over = 0; r.charge = 0; r.dizzy = 3.4; s.emit('gulp', { x: r.x, y: r.y }); return REST; }
    }
    const c = drink(s, r, 2.3, dt);
    if (r.charge >= 9 && r.over <= 0) { r.over = 1.8; s.emit('glut', { x: r.x, y: r.y }); }
    if (c) {
      if (near(r, 24) || r.mt > 1.6) { const a = s.rand() * 6.28; r.wx = c.x + Math.cos(a) * c.r * 0.6; r.wy = c.y + Math.sin(a) * c.r * 0.4; r.mt = 0; }
      return fly(r, r.wx, r.wy, dt, r.def.speed * 0.6);
    }
    const b = bestCloud(s, r);
    return b ? fly(r, b.x, b.y, dt) : roam(s, r, dt);
  },

  // Hunter: aims for a second, then shoots dead straight and is spent.
  hawk(s, r, dt) {
    const { p, d } = nearest(s, r);
    if (r.mode === 'start') go(r, 'stalk');
    if (r.mode === 'tired') {
      r.a = wrap(r.a + 4.5 * dt);
      if (r.mt > 2.4) { go(r, 'feed'); }
      return REST;
    }
    if (r.mode === 'feed') {
      r.charge = Math.min(4 + Math.min(4, s.front.i >> 2), r.charge + 0.75 * dt);
      drink(s, r, 1.6, dt);
      if (r.charge >= 4 && r.mt > 3) go(r, 'stalk');
      const keep = r.mt, w = roam(s, r, dt); r.mt = keep + (r.mt === 0 ? 0 : 0);
      if (near(r)) { r.wx = 70 + s.rand() * (s.W - 140); r.wy = s.H * (0.16 + s.rand() * 0.42); }
      return w;
    }
    if (r.mode === 'dash') {
      r.charge = Math.max(1, r.charge - 0.6 * dt);
      const out = r.x < 40 || r.x > s.W - 40 || r.y < 82 || r.y > s.floor - 60;
      if (r.mt > 0.8 || out) { go(r, 'tired'); r.charge = 0; s.emit('tired', { x: r.x, y: r.y }); return REST; }
      return { pull: true, speed: 640 };
    }
    if (r.mode === 'aim') {
      if (!p) { go(r, 'stalk'); return REST; }
      if (r.mt < 0.85) {
        const diff = wrap(Math.atan2(p.y - r.y, p.x - r.x) - r.a);
        r.a = wrap(r.a + Math.sign(diff) * Math.min(Math.abs(diff), 7 * dt));
      } else if (!r.locked) { r.locked = true; s.emit('lock', { x: r.x, y: r.y }); }
      if (r.mt > 1.25) { r.locked = false; go(r, 'dash'); s.emit('dash', { x: r.x, y: r.y }); }
      return REST;
    }
    // stalk: take up a place beside the player
    if (!p) return roam(s, r, dt);
    if (r.mt > 2.2 && d < 460 && p.launch <= 0 && p.grace <= 0) { go(r, 'aim'); s.emit('aim', { x: r.x, y: r.y }); return REST; }
    const side = r.x < p.x ? -1 : 1;
    let tx = p.x + side * 270;
    if (tx < 60 || tx > s.W - 60) tx = clamp(p.x + side * 170, 60, s.W - 60);
    return fly(r, tx, clamp(p.y - 40, 135, s.H * 0.62), dt);
  },

  // Twins stay close together; the one left over takes the charge of the other and turns angry.
  twin(s, r, dt) {
    drink(s, r, 0.7, dt);
    if (r.mode === 'angry') {
      const { p } = nearest(s, r);
      if (r.mt > 9) go(r, 'start');
      if (p && level(r) > level(p) && p.launch <= 0 && p.grace <= 0 && r.mt > 2) return attack(r, p, dt, r.def.speed * 0.95);
      const keep = r.mt, w = roam(s, r, dt); r.mt = Math.max(keep, r.mt);
      if (near(r)) { r.wx = 70 + s.rand() * (s.W - 140); r.wy = s.H * (0.16 + s.rand() * 0.42); }
      return w;
    }
    if (!r.lead) {
      const a = s.rivals.find((q) => q.pair === r.pair && q !== r && !q.gone);
      if (a) return fly(r, a.x + 96, a.y + 34, dt, clamp(Math.hypot(a.x + 96 - r.x, a.y + 34 - r.y) * 2.2, 40, 230));
    }
    return roam(s, r, dt, r.def.speed * 0.8);
  },

  // Thief: drinks from your kite while you carry more, runs off once it has more, bursts at five.
  magpie(s, r, dt) {
    const { p, d } = nearest(s, r);
    r.steal = false;
    if (r.charge >= 5) {
      s.feats.add('burst');
      s.emit('burst', { x: r.x, y: r.y });
      s.cutRival(p || s.players[0], r, 0, r.x, r.y, 5, 'burst');
      return REST;
    }
    if (!p) return roam(s, r, dt);
    if (level(p) > level(r)) {
      if (d < 165 && p.launch <= 0) {
        const g = Math.min(1.5 * dt, p.charge);
        p.charge -= g; r.charge += g; r.steal = true;
        if (p.over && p.charge < s.cap(p)) p.over = 0;
      }
      const a = s.t * 1.3 + r.id;
      return fly(r, clamp(p.x + Math.cos(a) * 100, 50, s.W - 50), clamp(p.y - 70 + Math.sin(a) * 40, 70, s.H * 0.7), dt);
    }
    if (level(r) > 0 && d < 330) {
      const x = r.x + (r.x < p.x ? -200 : 200);
      return fly(r, x < 50 || x > s.W - 50 ? s.W - clamp(x, 80, s.W - 80) : x, r.y > s.H * 0.35 ? s.H * 0.15 : s.H * 0.5, dt);
    }
    return roam(s, r, dt);
  },

  // Boss 1: loads up, beats three rings, then hangs there empty.
  drum(s, r, dt) {
    if (r.mode === 'start') go(r, 'load');
    const fast = r.hp < r.hpMax;
    if (r.mode === 'load') {
      r.charge = Math.min(7, r.charge + 1.3 * dt);
      if (r.mt > 5.2) { go(r, 'wind'); s.emit('wind', { x: r.x, y: r.y }); return REST; }
      const x = s.W / 2 + Math.sin(s.t * 0.7) * s.W * 0.3, y = s.H * (0.26 + 0.07 * Math.sin(s.t * 1.3));
      return fly(r, x, y, dt, fast ? 165 : 130);
    }
    if (r.mode === 'wind') { if (r.mt > 1.1) { go(r, 'beat'); r.beats = 0; } return REST; }
    if (r.mode === 'beat') {
      const n = r.hp === 1 ? 4 : 3;
      if (r.mt > r.beats * 0.75) {
        r.beats++; r.charge = Math.max(0, r.charge - 7 / n - 0.1);
        s.rings.push({ x: r.x, y: r.y, r: 40, v: 330, max: Math.hypot(s.W, s.H), hit: [false, false] });
        s.emit('beat', { x: r.x, y: r.y });
      }
      if (r.beats >= n) { go(r, 'spent'); r.charge = 0; }
      return REST;
    }
    r.a = wrap(r.a + 2.4 * dt); r.dizzy = 0.1;
    if (r.mt > 4) { r.dizzy = 0; go(r, 'load'); }
    return REST;
  },

  // Boss 2: hunts with a full line, calls lightning down, then has to breathe.
  dragon(s, r, dt) {
    const { p } = nearest(s, r);
    if (r.mode === 'start') go(r, 'hunt');
    if (r.mode === 'hunt') {
      r.charge = Math.min(8, r.charge + 2.4 * dt);
      if (r.mt > 6) { go(r, 'roar'); s.emit('roar', { x: r.x, y: r.y }); return REST; }
      if (!p) return roam(s, r, dt);
      // Wide loops around the player rather than straight at the line.
      const a = s.t * 0.9;
      const w = fly(r, clamp(p.x + Math.cos(a) * 250, 70, s.W - 70), clamp(p.y - 90 + Math.sin(a) * 150, 90, s.H * 0.6), dt, r.def.speed + (r.hpMax - r.hp) * 12);
      return w;
    }
    if (r.mode === 'roar') {
      if (r.mt > 0.9) {
        go(r, 'call');
        const n = 3 + Math.min(2, r.hpMax - r.hp);
        for (let k = 0; k < n; k++) {
          s.later.push({ t: k * 0.45, fn: () => { const q = nearest(s, r).p; s.addBolt(k % 2 === 0 && q ? q.x : s.rand() * s.W, 1.5); } });
        }
      }
      return REST;
    }
    if (r.mode === 'call') {
      r.charge = Math.max(0, r.charge - 4.5 * dt);
      if (r.mt > 1.8) go(r, 'spent');
      return REST;
    }
    r.charge = 0; r.dizzy = 0.1;
    r.a = wrap(r.a + 1.8 * dt);
    if (r.mt > 4.2) { r.dizzy = 0; go(r, 'hunt'); }
    return REST;
  },
};

export function think(s, r, dt) {
  r.hunting = false;
  if (r.hurt > 0) { r.a = wrap(r.a + 7 * dt); return REST; }
  // When the storm runs out of patience everybody stronger than you comes for your line.
  if (s.front.pressure > 0 && r.hp === 1 && !r.dizzy && r.kind !== 'magpie' && r.kind !== 'hawk' && !r.over) {
    const { p } = nearest(s, r);
    if (p && level(r) > level(p) && p.launch <= 0 && p.grace <= 0) return attack(r, p, dt, r.def.speed);
  }
  return MINDS[r.kind](s, r, dt);
}

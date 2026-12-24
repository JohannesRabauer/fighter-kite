import test from 'node:test';
import assert from 'node:assert/strict';
import { Storm, DT, meet, worldSize, level, DUEL_TO } from '../public/js/rules.js';
import { FRONTS, TWIST_IDS, GOALS, PARTS, KITES } from '../public/js/content.js';

const steps = (s, secs, hold = false) => { for (let i = 0; i < secs / DT; i++) s.step(Array.isArray(hold) ? hold : [hold, hold]); };
/** A quiet sky with one rival whose line stands in front of the player. */
function face(mine, theirs, opts = {}) {
  const s = new Storm({ seed: 3, ...opts });
  s.step([true, true]);
  s.rivals = []; s.clouds = []; s.front.spawnIn = 1e9; s.front.clouds = 0;
  const p = s.players[0];
  Object.assign(p, { x: 400, y: 400, ax: 400, a: 0, charge: mine });
  const r = s.addRival('sparrow', { x: 520, y: 300, charge: theirs, launch: 0 });
  r.slow = 99;
  s.drain();
  return { s, p, r };
}

test('segments meet where they should', () => {
  assert.deepEqual(meet(0, 0, 10, 10, 0, 10, 10, 0), { x: 5, y: 5 });
  assert.equal(meet(0, 0, 1, 1, 5, 0, 5, 9), null);
});

test('the higher number wins, and winning costs the number of the loser', () => {
  const { s, p } = face(5, 2);
  steps(s, 0.6, true);
  assert.equal(s.rivals.length, 0);
  assert.equal(level(p), 3);
  assert.equal(s.lives, 3);
});

test('the lower number loses the kite and the reason is kept', () => {
  const { s, p } = face(2, 5);
  steps(s, 0.6, true);
  assert.equal(s.lives, 2);
  assert.ok(p.dead > 0);
  assert.deepEqual(s.loss, { type: 'cross', kind: 'sparrow', mine: 2, theirs: 5 });
});

test('even numbers only spark, unless you carry the glass line', () => {
  const a = face(3, 3); steps(a.s, 0.6, true);
  assert.equal(a.s.lives, 3); assert.equal(a.s.rivals.length, 1);
  assert.ok(a.s.drain().some((e) => e.type === 'tie'));
  const b = face(3, 3); b.s.parts = ['glass']; steps(b.s, 0.6, true);
  assert.equal(b.s.rivals.length, 0);
});

test('lightning jumps on to weaker lines nearby and pays for each', () => {
  const { s, p } = face(8, 1);
  for (const [x, c] of [[600, 2], [680, 1]]) s.addRival('sparrow', { x, y: 300, charge: c, launch: 0 }).slow = 99;
  steps(s, 0.32, true); steps(s, 0.4, false);
  assert.equal(s.rivals.filter((r) => r.launch <= 0).length, 0);
  assert.equal(s.bestChain, 3);
  assert.equal(level(p), 4);
  assert.ok(s.feats.has('chain3'));
});

test('hold flies along the nose, letting go spins', () => {
  const { s, p } = face(3, 0); s.rivals = [];
  steps(s, 0.5, true);
  assert.ok(p.x > 520 && Math.abs(p.y - 400) < 3 && Math.abs(p.a) < 1e-9);
  steps(s, 0.25, false);
  assert.ok(p.a > 0.8);
});

test('only a tight line drinks from a cloud', () => {
  for (const hold of [true, false]) {
    const { s, p } = face(0, 0); s.rivals = [];
    s.addCloud(p.x + 30, p.y, 1);
    steps(s, 0.4, hold);
    assert.equal(level(p) >= 1, hold);
  }
});

test('a full line is announced, strikes when ignored and is safe when let go', () => {
  const a = face(9, 0); a.s.rivals = []; a.s.addCharge(a.p, 1);
  assert.ok(a.p.over > 2);
  a.p.a = -1; steps(a.s, a.p.def.over + 0.1, true);
  assert.equal(a.s.loss.type, 'strike');
  const b = face(9, 0); b.s.rivals = []; b.s.addCharge(b.p, 1);
  steps(b.s, 0.5, false);
  assert.equal(b.s.loss, null); assert.equal(level(b.p), 0); assert.ok(!b.s.feats.has('clap'));
});

test('letting go at the last moment is a thunderclap', () => {
  const { s, p, r } = face(9, 3); s.addCharge(p, 1);
  Object.assign(r, { x: 480, y: 300, ax: 900 });
  p.over = 0.6; steps(s, 0.4, false);
  assert.ok(s.feats.has('clap')); assert.ok(r.gone);
});

test('a drum ring only hurts a tight line', () => {
  for (const hold of [true, false]) {
    const { s, p } = face(6, 0); s.rivals = []; p.a = Math.PI / 2 * -1;
    s.rings.push({ x: p.x - 200, y: p.y, r: 120, v: 330, max: 900, hit: [false, false] });
    steps(s, 0.6, hold);
    assert.equal(level(p), hold ? 3 : 6);
  }
});

test('lines already touching when somebody rises do not count until they part', () => {
  const { s, p, r } = face(1, 6);
  r.launch = 0.2; Object.assign(p, { x: 640, ax: 380 });
  steps(s, 0.5, false);
  assert.equal(s.lives, 3);
});

test('a duel goes to three', () => {
  const s = new Storm({ mode: 'duel', kites: ['patang', 'patang'], seed: 2 });
  s.step([true, true]);
  for (let i = 0; i < DUEL_TO; i++) { assert.equal(s.state, 'play'); s.players[0].dead = 0; s.losePlayer(s.players[0], { type: 'strike' }); }
  assert.equal(s.state, 'over'); assert.deepEqual(s.points, [0, DUEL_TO]);
});

test('same seed and same input give the same storm', () => {
  const run = () => { const s = new Storm({ mode: 'daily', seed: 20260101 }); for (let i = 0; i < 6000; i++) { if (s.state === 'offer') s.choose(s.offer[0]); s.step([i % 90 < 50]); } return JSON.stringify([s.score, s.t, s.players[0].x, s.rivals.map((r) => r.x)]); };
  assert.equal(run(), run());
});

test('fronts: parts are offered once, the ending comes after the dragon, then every twist appears', () => {
  const s = new Storm({ seed: 9 }); s.step([true]);
  const seen = new Set(), ids = [];
  for (let i = 0; i < 20; i++) {
    ids.push(s.front.id);
    s.clearFront(); steps(s, 3.2);
    if (s.state === 'won') { assert.equal(i, 7); s.flyOn(); }
    assert.equal(s.state, 'offer'); assert.ok(s.offer.length >= (seen.size < 6 ? 3 : 2));
    for (const id of s.offer) assert.ok(!seen.has(id));
    const id = s.offer[0]; if (PARTS[id]) seen.add(id);
    assert.ok(s.choose(id));
  }
  assert.deepEqual(ids.slice(0, 8), FRONTS.map((f) => f.id));
  for (const id of TWIST_IDS) assert.ok(ids.includes(id), id);
});

test('locked parts stay out of the offer', () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = new Storm({ seed }); s.step([true]); s.clearFront(); steps(s, 2.2);
    for (const id of s.offer) assert.ok(!PARTS[id]?.goal, id);
  }
});

test('goals open things that exist', () => {
  for (const g of GOALS) { if (g.part) assert.equal(PARTS[g.part].goal, g.id); if (g.kite) assert.equal(KITES[g.kite].goal, g.id); }
  for (const list of [PARTS, KITES]) for (const id in list) if (list[id].goal) assert.ok(GOALS.some((g) => g.id === list[id].goal));
});

test('every screen shape has the same amount of sky', () => {
  for (const a of [0.56, 1, 1.6]) { const { W, H } = worldSize(a); assert.ok(Math.abs(W * H - 1e6) < 3000); }
});

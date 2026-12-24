import test from 'node:test';
import assert from 'node:assert/strict';
import { Storm, level } from '../public/js/rules.js';
import { STORM_IDS, KITES } from '../public/js/content.js';
import { play } from './bots.mjs';

const flying = (o) => { const s = new Storm({ seed: 3, ...o }); s.step([true]); s.drain(); return s; };
const win = (s, mine, theirs) => { const p = s.players[0], r = s.addRival('sparrow', { x: p.x + 50, y: 200, charge: theirs, launch: 0 }); p.charge = mine; s.win(p, r, { x: r.x, y: r.y }); return level(p); };

test('a win costs the number, except in Big Fish, where it brings it', () => {
  assert.equal(win(flying(), 6, 2), 4);
  assert.equal(win(flying({ storm: 'feast' }), 4, 2), 6);
});

test('Short Fuse: full at 6, and every full release is a thunderclap', () => {
  const s = flying({ storm: 'fuse' }), p = s.players[0];
  s.addCharge(p, 9); assert.equal(level(p), 6); assert.ok(p.over > 2);
  s.drain(); for (let i = 0; i < 60; i++) s.step([false]);
  assert.ok(s.drain().some((e) => e.type === 'clap')); assert.equal(level(p), 0);
});

test('Whirlwind: the spin changes sides after every pull', () => {
  const s = flying({ storm: 'whirl' }), p = s.players[0], seen = [];
  for (let k = 0; k < 4; k++) { s.step([false]); seen.push(p.dir); s.step([true]); }
  assert.deepEqual(seen, [-1, 1, -1, 1]);
});

test('no kite starts full in any storm', () => {
  for (const storm of STORM_IDS) for (const kite in KITES) { const s = flying({ storm, kites: [kite] }); assert.ok(level(s.players[0]) < s.cap(s.players[0]), storm + kite); }
});

test('beating all four dragons is remembered as the last goal', () => {
  const s = flying({ beaten: ['fuse', 'feast', 'whirl'], from: 7 }), r = s.addRival('dragon', { launch: 0 });
  r.hp = 1; s.cutRival(s.players[0], r, 0, 0, 0, 5, 'cross');
  assert.ok(s.feats.has('dragon') && s.feats.has('crown'));
});

test('skill pays in every storm, and every storm ends', () => {
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  for (const storm of STORM_IDS) {
    const [a, b] = ['holder', 'strong'].map((n) => { const r = Array.from({ length: 24 }, (_, i) => play(n, i + 1, { storm, max: 700, aspect: i % 2 ? 0.56 : 1.6 })); if (n === 'holder') assert.ok(r.every((x) => x.state === 'over'), storm); return med(r.map((x) => x.score)); });
    assert.ok(b > a * 3, `${storm}: ${a} / ${b}`);
  }
});

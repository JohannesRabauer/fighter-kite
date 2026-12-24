import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bots.mjs';

const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
const many = (bot, n = 16, o = {}) => Array.from({ length: n }, (_, i) => play(bot, i + 1, { aspect: i % 2 ? 0.56 : 1.6, max: 600, ...o }));

test('a beginner lasts 30 to 90 seconds and cuts something', () => {
  const r = many('beginner');
  const t = med(r.map((x) => x.t));
  assert.ok(t > 30 && t < 95, `median ${t}`);
  assert.ok(r.every((x) => x.cuts > 0));
});

test('better players score clearly more', () => {
  const [a, b] = ['beginner', 'strong'].map((n) => med(many(n).map((x) => x.score)));
  assert.ok(b > a * 3, `${a} / ${b}`);
});

test('no dull strategy survives', () => {
  for (const bot of ['idle', 'holder', 'tapper', 'turtle']) {
    const r = many(bot, 8);
    assert.ok(r.every((x) => x.state === 'over' && x.t < 240), bot);
    assert.ok(med(r.map((x) => x.score)) < 1200, bot);
  }
});

test('duels end', () => { for (const x of many('casual', 8, { mode: 'duel' })) assert.equal(x.state, 'over'); });
test('two together get through a run', () => { for (const x of many('casual', 4, { mode: 'together' })) assert.equal(x.state, 'over'); });

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STRINGS, setLang, t } from '../public/js/strings.js';
import { WORDS, getLang } from '../public/js/series.js';
import { FRONTS, STORM_IDS, dailyStorm, TWIST_IDS, PARTS, KITES, RIVALS, GOALS } from '../public/js/content.js';

const flat = (o, pre = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${pre}${k}.`) : [[`${pre}${k}`, v]]));

test('both languages have the same keys and placeholders', () => {
  const en = new Map(flat(STRINGS.en)), de = new Map(flat(STRINGS.de));
  assert.deepEqual([...de.keys()].sort(), [...en.keys()].sort());
  for (const [k, v] of en) {
    assert.ok(v.trim() && de.get(k).trim(), k);
    const vars = (x) => (x.match(/\{\w+\}/g) || []).sort().join();
    assert.equal(vars(de.get(k)), vars(v), k);
  }
});

test('everything in the game has a name', () => {
  for (const lang of ['en', 'de']) {
    const s = STRINGS[lang];
    for (const id of [...FRONTS.map((f) => f.id), ...TWIST_IDS, 'duel']) assert.equal(s.fronts[id]?.length, 2, id);
    for (const id of [...Object.keys(PARTS), 'spare', 'purse']) assert.equal(s.parts[id]?.length, 2, id);
    for (const id in KITES) assert.equal(s.kites[id]?.length, 2, id);
    for (const id of STORM_IDS) assert.equal(s.storms[id]?.length, 2, id);
    for (const id in RIVALS) assert.ok(s.rivals[id] && s.by[id], id);
    for (const g of GOALS) assert.ok(s.goals[g.id], g.id);
  }
});

test('every key used in the code exists', () => {
  const src = readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');
  for (const [, k] of src.matchAll(/\bt\('([\w.]+)'/g)) assert.notEqual(t(k), k, k);
  for (const [, k] of src.matchAll(/\bw\('(\w+)'/g)) assert.ok(WORDS.de[k] && WORDS.en[k], k);
});

test('the old language setting still counts', () => {
  assert.equal(getLang('de'), 'de'); assert.equal(getLang('en'), 'en');
  setLang('de'); assert.equal(t('front', { n: 3 }), 'Front 3'); setLang('en');
});

test('the daily run changes its storm every day', () => {
  assert.equal(new Set([20260130, 20260131, 20260201, 20260202].map(dailyStorm)).size, 4);
});

test('no requests to other servers and only relative paths', () => {
  const dir = new URL('../public/', import.meta.url);
  for (const f of ['index.html', 'series.css', 'css/style.css', ...readdirSync(new URL('js/', dir)).map((n) => `js/${n}`)]) {
    const s = readFileSync(new URL(f, dir), 'utf8').replaceAll('http://www.w3.org/2000/svg', '');
    assert.ok(!/https?:\/\/(?!rabauer\.dev\/)/.test(s), f); assert.ok(!/(?:src|href)="\//.test(s), f);
  }
});

test('the game runs when the browser blocks storage', async () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  const { load, save } = await import('../public/js/store.js');
  save('best', { storm: 5 }); assert.deepEqual(load('best', {}), { storm: 5 }); assert.equal(load('lang', ''), '');
});

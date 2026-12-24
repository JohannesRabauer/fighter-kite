// node tools/balance.mjs [runs] [mode] [storm] [all] - how do the bots fare?
import { GOALS } from '../public/js/content.js';
import { BOTS, play } from '../tests/bots.mjs';
const n = Number(process.argv[2] || 12), mode = process.argv[3] || 'storm', storm = process.argv[4] || 'thunder';
const done = new Set(process.argv[5] ? GOALS.map((g) => g.id) : []);
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const name of Object.keys(BOTS)) {
  const all = [];
  for (let i = 0; i < n; i++) all.push(play(name, i + 1, { mode, storm, done, max: 700, aspect: i % 2 ? 0.56 : 1.7 }));
  const c = {};
  for (const r of all) for (const k in r.causes) c[k] = (c[k] || 0) + r.causes[k];
  const f = []; for (const r of all) r.fronts.forEach((t, i) => (f[i] ||= []).push(t));
  console.log(name.padEnd(9), 'time', med(all.map((r) => Math.round(r.t))), 'max', Math.max(...all.map((r) => Math.round(r.t))),
    'score', med(all.map((r) => r.score)), 'front', med(all.map((r) => r.front)), 'cuts', med(all.map((r) => r.cuts)),
    'catch', med(all.map((r) => r.catches)), 'chain', med(all.map((r) => r.chain)), 'won', all.filter((r) => r.won).length, JSON.stringify(c), 'goals', JSON.stringify(all.flatMap((r) => r.feats).reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), {})), 'fronts', f.map((x) => med(x)).join(' '));
}

// Only for the local server: await import('/dev/tools/harness.js') in the browser console.
// go(front, mode) jumps to a front, run(seconds, until) lets a bot play it through real pointer events.
import { BOTS } from '../tests/bots.mjs';
const cv = document.querySelector('#sky');
const L = (k) => Math.floor(k.charge + 1e-6);
window.P = (on, x = 300, id = 1) => (on ? cv : window).dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: id, clientX: x, clientY: innerHeight / 2, bubbles: true, pointerType: 'touch', cancelable: true }));
window.adv = (s) => { for (let i = 0; i < s * 60; i++) kite.tick(1 / 60); };
window.who = (name, seed = 1) => { window.bots = [BOTS[name](seed), BOTS[name](seed + 50)]; };
who('strong');
window.st = () => { const s = kite.sim; return JSON.stringify({ scene: kite.scene, state: s.state, t: +s.t.toFixed(1), front: s.front.i + 1, id: s.front.id, cuts: s.front.cuts, score: s.score, lives: s.lives, pl: s.players.map((p) => [Math.round(p.x), Math.round(p.y), L(p), +p.over.toFixed(1), p.dead > 0 ? 'dead' : '']), riv: s.rivals.map((r) => [r.kind, L(r), r.mode, r.hp, Math.round(r.x), Math.round(r.y)]), loss: s.loss, pt: s.points, parts: s.parts }); };
window.run = (secs, cond) => { let ms = 0, n = 0; for (let i = 0; i < secs * 60; i++) { const s = kite.sim; if (kite.scene !== 'play') break; s.players.forEach((p, k) => P(bots[k](s, k), k ? innerWidth - 60 : 60, k + 1)); const a = performance.now(); kite.tick(1 / 60); ms += performance.now() - a; n++; if (cond && cond(kite.sim)) break; } return st() + ' ms/frame ' + (ms / n).toFixed(2); };
window.go = (front, mode = 'storm') => { kite.start(mode); kite.still = true; const s = kite.sim; P(true, 60, 1); P(true, innerWidth - 60, 2); kite.tick(1 / 60); P(false, 0, 1); P(false, 0, 2); if (front) { s.lives = 5; s.rivals = []; s.startFront(front); } };
// a person's way to steer: let go until the nose is about right, then hold
window.fly = (deg, s, i = 0) => { const p = kite.sim.players[i], e = (Math.random() - 0.5) * 10, x = i ? innerWidth - 60 : 60; const d = () => Math.abs(((((deg + e) / 57.3 - p.a) % 6.2832) + 9.4248) % 6.2832 - 3.1416); let n = 0; P(false, x, i + 1); if (d() > 0.12) while (d() > 0.09 && n++ < 150 && kite.scene === 'play') kite.tick(1 / 60); P(true, x, i + 1); adv(s); return st(); };

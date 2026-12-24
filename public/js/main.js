import { Storm, DT, level, CATCHES_PER_LIFE, CLAP_AT, LETGO } from './rules.js';
import { KITES, PARTS, GOALS, kiteOpen } from './content.js';
import { Renderer, COLORS } from './render.js';
import { drawPlayer } from './kites.js';
import { Sound } from './audio.js';
import { icon } from './icons.js';
import { t, setLang, getLang, pickLang } from './strings.js';
import { load, save } from './store.js';

const $ = (id) => document.getElementById(id);
const screen = $('screen'), hud = $('hud'), banner = $('banner'), hint = $('hint');
const view = new Renderer($('sky')), sound = new Sound();
const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
view.calm = calmQ.matches; calmQ.addEventListener('change', () => { view.calm = calmQ.matches; });

setLang(load('lang', '') || pickLang(navigator.language));
sound.on = load('sound', true);
const done = new Set(load('done', []));
let kite = load('kite', 'patang'); if (!KITES[kite] || !kiteOpen(kite, done)) kite = 'patang';

let sim, scene = 'home', mode = 'storm', paused = false, slow = 0, freeze = 0, acc = 0, last = 0;
let fresh = [], learnt = load('learnt', {}), startedAt = 0, shown = {}, sceneAt = 0, choice = -1, overIn = 0, turned = 0;
const down = new Map();        // pointer or key -> player
const inputs = [false, false];
const tapped = [false, false]; // presses too short to be seen by a frame still count

// ---------- helpers ----------
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dateText = () => new Date().toLocaleDateString(getLang() === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const num = (n) => n.toLocaleString(getLang() === 'de' ? 'de-DE' : 'en-GB');
const aspect = () => innerWidth / innerHeight;
const two = () => mode === 'duel' || mode === 'together';
const best = () => (mode === 'daily' ? (load('daily', {}).day === today() ? load('daily', {}).score : 0) : load('best', {})[mode] || 0);
const fxText = () => ({ letGo: t('letGo'), clapNow: t('clapNow') });

function el(html) { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; }
function show(name, node, dim = false) {
  scene = name; sceneAt = performance.now(); choice = -1;
  screen.replaceChildren(...(node ? [node] : [])); screen.scrollTop = 0; screen.classList.toggle('dim', dim);
  hud.hidden = name === 'home' || name === 'two' || name === 'log';
  if (name !== 'play') hint.classList.remove('show');
  if (name === 'home' || name === 'two' || name === 'log') banner.classList.remove('show');
}
const on = (root, sel, fn) => root.querySelector(sel)?.addEventListener('click', () => { sound.start(); sound.click(); fn(); });

function applyLang() {
  document.documentElement.lang = getLang(); document.title = t('pageTitle');
  $('sky').setAttribute('aria-label', t('canvas')); $('btn-pause').setAttribute('aria-label', t('pause'));
}

// ---------- screens ----------
function tiles(text) {
  const c = [['#d3216b', '#fff4dc'], ['#ffb21a', '#2b2140'], ['#0b8a8c', '#fff4dc'], ['#fff4dc', '#2b2140'], ['#474a72', '#ffe27a']];
  let i = 0;
  return `<h1 class="tiles span ${text.length > 11 ? 'long' : ''}" aria-label="${text}">${text.split(' ').map((w) => `<span class="w" aria-hidden="true">${[...w].map((ch) => { const [b, f] = c[i++ % 5]; return `<span style="--c:${b};--f:${f};--r:${[-4, 3, -2, 5, -3][i % 5]}deg;--y:${[0, 3, -2, 2][i % 4]}px">${ch.toUpperCase()}</span>`; }).join('')}</span>`).join('')}</h1>`;
}
const tools = () => `<div class="top span"><button class="round" id="b-lang" type="button" aria-label="${t('langLabel')}" lang="${getLang() === 'de' ? 'en' : 'de'}">${getLang() === 'de' ? 'EN' : 'DE'}</button>
  <button class="round" id="b-sound" type="button" aria-label="${sound.on ? t('soundOn') : t('soundOff')}" aria-pressed="${sound.on}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/>${sound.on ? '<path d="M17 8c2 2 2 6 0 8"/>' : '<path d="M16 9l5 6M21 9l-5 6"/>'}</svg></button></div>`;
function wireTools(n, again) {
  on(n, '#b-lang', () => { setLang(getLang() === 'de' ? 'en' : 'de'); save('lang', getLang()); applyLang(); again(); });
  on(n, '#b-sound', () => { sound.start(); sound.set(!sound.on); save('sound', sound.on); again(); });
}

let look = kite;
function kitePicker() {
  const open = kiteOpen(look, done), [name, text] = t(`kites.${look}`), goal = KITES[look].goal;
  return `<div class="kite ${open ? '' : 'locked'}"><button class="round" id="k-prev" type="button" aria-label="${t('prevKite')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <div class="mid"><canvas width="148" height="148" aria-hidden="true"></canvas><p aria-live="polite"><strong>${name}</strong>${open ? text : `${t('locked')}: ${t(`goals.${goal}`)}`}</p></div>
    <button class="round" id="k-next" type="button" aria-label="${t('nextKite')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>`;
}
function wirePicker(n, redraw) {
  const c = n.querySelector('.kite canvas').getContext('2d');
  c.translate(76, 74); c.rotate(-0.7); c.scale(1.3, 1.3); drawPlayer(c, look, 0, 1);
  const ids = Object.keys(KITES), move = (d) => { look = ids[(ids.indexOf(look) + d + ids.length) % ids.length]; if (kiteOpen(look, done)) { kite = look; save('kite', kite); } redraw(); };
  on(n, '#k-prev', () => move(-1)); on(n, '#k-next', () => move(1));
}

function home() {
  paused = false; mode = 'storm';
  if (!sim || scene !== 'home') { sim = new Storm({ seed: 5, kites: [kite], aspect: aspect() }); view.reset(); }
  sim.players[0].kite = kite;
  const b = load('best', {}).storm || 0, d = load('daily', {}).day === today() ? load('daily', {}).score : 0;
  const n = el(`<div class="sheet home">${tools()}${tiles(t('title'))}
    <div class="stack"><p class="card lead">${t('tagline')}</p>
      <button class="btn main" id="b-fly" type="button">${t('fly')}${b ? `<small>${t('best', { n: num(b) })}</small>` : ''}</button>
      <button class="btn go2" id="b-daily" type="button">${t('daily')}${d ? `<small>${t('bestToday', { n: num(d) })}</small>` : ''}</button>
      <div class="row"><button class="btn" id="b-two" type="button">${t('two')}</button><button class="btn" id="b-log" type="button">${t('log')}<small>${done.size}/${GOALS.length}</small></button></div></div>
    <div class="card">${done.size || load('runs', 0) > 2 ? kitePicker() : `<ul class="rules"><li><b style="background:#474a72;color:#ffe27a">+</b>${t('rule1')}</li><li><b style="background:#d9efc9">3</b>${t('rule2')}</li><li><b style="background:#ffb21a">9</b>${t('rule3')}</li></ul>`}</div></div>`);
  show('home', n);
  wireTools(n, home);
  if (n.querySelector('.kite')) wirePicker(n, home);
  on(n, '#b-fly', () => start('storm')); on(n, '#b-daily', () => start('daily')); on(n, '#b-two', twoScreen); on(n, '#b-log', logScreen);
  if (!kiteOpen(look, done)) n.querySelector('#b-fly').firstChild.textContent = `${t('fly')}: ${t(`kites.${kite}`)[0]}`;
}

function twoScreen() {
  const n = el(`<div class="sheet home">${tools()}<div class="card stack"><h2>${t('two')}</h2>
      <div class="seats"><div class="seat s1"><strong>${t('p1')}</strong>${t('p1keys')}</div><div class="seat s2"><strong>${t('p2')}</strong>${t('p2keys')}</div></div>
      <p class="stats">${t('rule2')}.</p></div>
    <div class="stack"><button class="btn main" id="b-duel" type="button"><span>${t('duel')}<small>${t('duelText')}</small></span></button>
      <button class="btn go2" id="b-tog" type="button"><span>${t('together')}<small>${t('togetherText')}</small></span></button>
      <button class="btn" id="b-back" type="button">${t('back')}</button></div></div>`);
  show('two', n); wireTools(n, twoScreen);
  on(n, '#b-duel', () => start('duel')); on(n, '#b-tog', () => start('together')); on(n, '#b-back', home);
}

const opens = (g) => (g.kite ? t(`kites.${g.kite}`)[0] : g.part ? t(`parts.${g.part}`)[0] : '');
function logScreen() {
  const n = el(`<div class="sheet"><div class="card stack"><h2>${t('log')}</h2><p class="stats">${t('logIntro')}</p>
    <ul class="goals">${GOALS.map((g) => `<li class="${done.has(g.id) ? 'done' : ''}"><span class="box" role="img" aria-label="${done.has(g.id) ? t('goalDone') : ''}"></span><span>${t(`goals.${g.id}`)}${opens(g) ? `<small>${t('opens', { what: opens(g) })}</small>` : ''}</span></li>`).join('')}</ul></div>
    <button class="btn" id="b-back" type="button">${t('back')}</button></div>`);
  show('log', n); on(n, '#b-back', home);
}

function start(m) {
  mode = m; sound.start(); fresh = []; paused = false; slow = freeze = acc = overIn = turned = 0; shown = {}; down.clear(); inputs.fill(false); tapped.fill(false);
  const seed = m === 'daily' ? today() : (Math.random() * 2 ** 32) >>> 0;
  sim = new Storm({ mode: m, seed, kites: m === 'daily' ? ['patang'] : m === 'duel' ? ['patang', 'patang'] : [kite, kite], aspect: aspect(), done });
  view.reset(); $('toasts').replaceChildren(); startedAt = performance.now();
  save('runs', load('runs', 0) + 1);
  show('play'); hud.classList.toggle('duel', m === 'duel'); hudState = ''; updateHud(); bannerOff();
}

function pause() {
  if (scene !== 'play' || paused) return;
  paused = true; down.clear(); inputs.fill(false);
  const n = el(`<div class="sheet">${tools()}<div class="card stack"><h2>${t('pause')}</h2><button class="btn main" id="b-on" type="button">${t('resume')}</button><button class="btn" id="b-re" type="button">${t('restart')}</button><button class="btn" id="b-menu" type="button">${t('menu')}</button></div>${partsWorn()}</div>`);
  show('pause', n, true); hud.hidden = false;
  wireTools(n, () => { paused = false; scene = 'play'; pause(); hudState = ''; updateHud(); });
  on(n, '#b-on', () => { paused = false; show('play'); }); on(n, '#b-re', () => start(mode)); on(n, '#b-menu', home);
}
const partsWorn = () => (sim.parts.length ? `<div class="card rules">${sim.parts.map((id) => `<div class="stats"><strong>${t(`parts.${id}`)[0]}:</strong> ${t(`parts.${id}`)[1]}</div>`).join('')}</div>` : '');

function offer() {
  const n = el(`<div class="sheet"><div class="pickhead"><h2>${t('pick')}</h2><p>${t('pickSub')}</p></div><div class="parts">${sim.offer.map((id) => { const [a, b] = t(`parts.${id}`); return `<button class="part" type="button" data-id="${id}">${icon(id)}<span><strong>${a}</strong>${b}</span></button>`; }).join('')}</div></div>`);
  show('offer', n, true);
  n.querySelectorAll('.part').forEach((b, i) => b.addEventListener('click', () => take(i)));
}
function take(i) {
  if (scene !== 'offer' || performance.now() - sceneAt < 450 || !sim.offer[i]) return;
  sim.choose(sim.offer[i]); sound.life(); down.clear(); inputs.fill(false); view.fx = []; view.bits = [];
  show('play');
}

function won() {
  const n = el(`<div class="sheet"><div class="card stack"><h2>${t('won')}</h2><p class="why">${t('wonText')}</p><div class="big">${num(sim.score)}</div>
    <button class="btn main" id="b-on" type="button">${t('flyOn')}</button><button class="btn" id="b-land" type="button">${t('land')}</button></div></div>`);
  show('won', n, true);
  on(n, '#b-on', () => { sim.flyOn(); sim.drain(); offer(); }); on(n, '#b-land', () => end(true));
}

function why() {
  const c = sim.loss; if (!c) return '';
  if (c.type === 'cross') return t(c.mine ? 'why.cross' : 'why.zero', { who: t(`by.${c.kind}`), a: c.mine, b: c.theirs });
  if (c.type === 'rival') return t('why.rival', { a: c.mine, b: c.theirs });
  return t('why.strike');
}

function end(landed = false) {
  const old = best(), s = sim.score, f = sim.front, duel = mode === 'duel', record = !duel && s > old;
  if (record) { if (mode === 'daily') save('daily', { day: today(), score: s }); else save('best', { ...load('best', {}), [mode]: s }); }
  let near = [];
  if (!duel && !landed) {
    if (f.boss) { const b = sim.rivals.find((r) => r.kind === f.boss); if (b) near.push(b.hp === 1 ? t('bossHits1') : t('bossHits', { n: b.hp })); }
    else near.push(f.need - f.cuts === 1 ? t('toFront1') : t('toFront', { n: f.need - f.cuts }));
    if (!record && old) near.push(t('toBest', { n: num(old - s) }));
  }
  const news = fresh.map((id) => { const g = GOALS.find((q) => q.id === id); return `<strong>${t(`goals.${id}`)}</strong>${opens(g) ? `<br>${t('unlocked', { what: opens(g) })}` : ''}`; });
  const title = duel ? t('duelWin', { n: sim.points[0] > sim.points[1] ? 1 : 2 }) : landed ? t('won') : t('over');
  const n = el(`<div class="sheet end"><div class="card stack"><h2>${title}</h2>
      ${landed ? '' : `<p class="why">${why()}</p>`}
      ${duel ? `<div class="big">${sim.points[0]} : ${sim.points[1]}</div>` : `<div class="big">${num(s)}</div>${record ? `<div class="near">${t('newBest')}</div>` : ''}${near.length ? `<div class="near">${near.join('<br>')}</div>` : ''}
      <p class="stats">${t('stats', { front: t('front', { n: f.i + 1 }), cuts: sim.cuts, chain: sim.bestChain, catches: sim.catches })}</p>`}
      ${news.length ? `<div class="new">${news.join('<br>')}</div>` : ''}</div>
    <div class="stack"><button class="btn main" id="b-again" type="button">${t('again')}</button>
      <div class="${duel ? 'stack' : 'row'}">${duel ? '' : `<button class="btn" id="b-copy" type="button">${t('copy')}</button>`}<button class="btn" id="b-menu" type="button">${t('menu')}</button></div></div></div>`);
  show('over', n, true); hud.hidden = true;
  on(n, '#b-again', () => { if (performance.now() - sceneAt > 350) start(mode); }); on(n, '#b-menu', home);
  on(n, '#b-copy', async () => {
    const txt = `${t('share', { mode: mode === 'daily' ? t('shareDaily', { date: dateText() }) : mode === 'together' ? t('shareTogether') : t('shareStorm'), score: num(s), front: f.i + 1, chain: sim.bestChain })}\n${location.href.split(/[?#]/)[0]}`;
    let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch { /* no permission */ }
    const b = n.querySelector('#b-copy'); if (b) b.textContent = ok ? t('copied') : t('copyFail');
  });
}

// ---------- HUD ----------
let hudState = '', bannerT = 0;
function updateHud() {
  const f = sim.front, duel = mode === 'duel';
  const key = [sim.score, sim.lives, sim.scraps, f.i, f.cuts, sim.points.join(), getLang(), sim.state].join('|');
  if (key === hudState) return; hudState = key;
  $('score').textContent = duel ? `${sim.points[0]} : ${sim.points[1]}` : num(sim.score);
  if (duel) $('score').setAttribute('aria-label', t('points', { a: sim.points[0], b: sim.points[1] }));
  else $('score').setAttribute('aria-label', `${t('score')}: ${num(sim.score)}`);
  const L = $('lives'); L.hidden = duel;
  if (!duel) {
    L.setAttribute('aria-label', `${t('lives', { n: Math.max(0, sim.lives) })}. ${t('scraps', { n: sim.scraps })}`);
    L.innerHTML = '<i></i>'.repeat(Math.max(0, sim.lives)) + Array.from({ length: CATCHES_PER_LIFE }, (_, i) => `<b class="${i < sim.scraps ? 'on' : ''}"></b>`).join('');
  }
  const left = f.need - f.cuts;
  $('goal').textContent = duel ? t('duel') : f.boss ? t(`fronts.${f.id}`)[0] : left <= 0 ? t('clear') : left === 1 ? t('cutsLeft1') : t('cutsLeft', { n: left });
  $('pips').innerHTML = duel || f.boss ? '' : Array.from({ length: f.need }, (_, i) => `<i class="${i < f.cuts ? 'on' : ''}"></i>`).join('');
}
function showBanner(head, text, secs = 4, boss = false) { banner.innerHTML = `<strong></strong><span></span>`; banner.children[0].textContent = head; banner.children[1].textContent = text; banner.className = `show${boss ? ' boss' : ''}`; bannerT = secs; }
function bannerOff() { banner.classList.remove('show'); bannerT = 0; }
function toast(head, text) { const n = el('<div class="toast"><b></b><span></span></div>'); n.firstChild.textContent = head; n.lastChild.textContent = text; $('toasts').append(n); setTimeout(() => n.remove(), 4200); }

/** One sentence at a time, only while it is needed. */
function updateHint() {
  let h = '', sub = '';
  const p = sim.players[0];
  const learn = (k) => { if (!learnt[k]) { learnt[k] = 1; save('learnt', learnt); } };
  if (sim.state === 'ready') { h = two() ? t('ready2') : t('ready1'); sub = two() ? '' : t('ready1sub'); }
  else if (sim.state === 'play' && p.dead <= 0) {
    if (!p.hold) turned += 1 / 60;
    const reds = sim.rivals.some((r) => r.launch <= 0 && !r.hurt && level(r) > level(p));
    const prey = sim.rivals.some((r) => r.launch <= 0 && !r.hurt && level(r) < level(p));
    if (sim.t < 1 && !learnt.spin) h = t('hintHold');
    else if (!learnt.spin) { h = t('hintSpin'); if (turned > 1.6 && sim.t > 5) learn('spin'); }
    else if (!learnt.cloud && level(p) < 2) { h = t('hintCloud'); shown.cloud = 1; }
    else if (!learnt.cross && prey && sim.cuts < 3) h = t('hintCross');
    else if (!learnt.star && reds) { h = t('hintStar'); shown.star = (shown.star || 0) + 1 / 60; if (shown.star > 5) learn('star'); }
    else if (!learnt.catch && sim.debris.some((d) => !d.dead)) { h = t('hintCatch'); shown.catch = (shown.catch || 0) + 1 / 60; if (shown.catch > 6) learn('catch'); }
    if (shown.cloud && level(p) >= 3) learn('cloud');
    if (sim.cuts >= 3) learn('cross');
    if (sim.catches >= 1) learn('catch');
  }
  if (bannerT > 0 && sim.state !== 'ready' && sim.t > 3) h = '';
  const key = h + sub;
  if (hint.dataset.k !== key) { hint.dataset.k = key; if (h) { hint.textContent = h; if (sub) { const s = document.createElement('small'); s.textContent = sub; hint.append(s); } } hint.classList.toggle('show', !!h); }
}

// ---------- what happens in the storm, for eye and ear ----------
const RED = '#ff9b86', GOLD = '#ffdf6b';
function handle(e) {
  const v = view;
  switch (e.type) {
    case 'pull': { sound.pull(); const p = sim.players[e.i]; v.spark(p.x - Math.cos(p.a) * 26, p.y - Math.sin(p.a) * 26, 5, '#fffaf0', 110); break; }
    case 'slack': sound.slack(); break;
    case 'charge': { sound.charge(e.n); const p = sim.players[e.i]; v.spark(p.x, p.y, 6, GOLD, 170); break; }
    case 'full': sound.full(); v.bump(0.3); break;
    case 'front': { v.names.clear(); const [a, b] = t(`fronts.${e.id}`); if (mode !== 'duel' && e.i > 0) showBanner(`${e.i + 1} · ${a}`, b, 6, e.boss); break; }
    case 'intro': if (e.id) v.names.set(e.id, t(`rivals.${e.kind}`)); break;
    case 'rise': if (e.kind === 'drum' || e.kind === 'dragon') { v.names.set(e.id, t(`rivals.${e.kind}`)); sound.thunder(0.5); } break;
    case 'zap': v.add({ type: 'burn', line: e.to, x: e.x, y: e.y, life: 0.5 }); v.add({ type: 'star', x: e.x, y: e.y, r: 44, life: 0.26, seed: e.x }); break;
    case 'hop': v.add({ type: 'zig', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 0.42, seed: e.x2, w: 9 }); v.add({ type: 'burn', line: e.to, x: e.x2, y: e.y2, life: 0.5 }); v.add({ type: 'star', x: e.x2, y: e.y2, r: 38, life: 0.24, seed: e.y }); break;
    case 'cut': {
      const big = e.kind === 'drum' || e.kind === 'dragon';
      sound.cut(e.k, e.n); if (big || e.n >= 6) sound.thunder(0.3);
      v.spark(e.x, e.y, 10 + e.n * 2, GOLD, 280); v.spark(e.kx, e.ky, 9, '#fffaf0', 200);
      if (e.how === 'clap') v.add({ type: 'burn', line: e.line, x: e.x, y: e.y, life: 0.5 });
      v.bump(0.28 + e.n * 0.035 + (big ? 0.4 : 0)); freeze = Math.max(freeze, big ? 0.17 : 0.05 + e.n * 0.004);
      v.pop(e.x, e.y, `+${num(e.gain)}`, 24 + Math.min(20, e.n * 1.6 + e.k * 4), '#fffaf0');
      if (e.k > 0 && e.how === 'chain') v.pop(e.x, e.y + 44, t('chain', { n: e.k + 1 }), 26 + e.k * 4, GOLD);
      if (e.how === 'burst') v.pop(e.x, e.y + 40, t('burst'), 28, GOLD);
      break;
    }
    case 'tie': sound.tie(); v.spark(e.x, e.y, 9, '#fffaf0', 200); v.pop(e.x, e.y, `${t('tie')} ${e.n}:${e.n}`, 20); break;
    case 'burnt': v.add({ type: 'burn', line: e.line, x: e.x, y: e.y, life: 0.7 }); v.add({ type: 'star', x: e.x, y: e.y, r: 60, life: 0.4, seed: 1 }); break;
    case 'strike': v.add({ type: 'zig', x: e.x + 40, y: -40, x2: e.x, y2: e.y, life: 0.6, w: 14, seed: 3 }); v.add({ type: 'zig', x: e.x, y: e.y, x2: e.ax, y2: sim.floor, life: 0.6, w: 11, seed: 5 }); sound.thunder(0.9); break;
    case 'lost': { sound.lost(); v.bump(0.85); v.spark(e.x, e.y, 24, COLORS[e.i], 330); freeze = 0.13; slow = 0.55; if (e.cause.type !== 'strike') v.pop(e.x, e.y - 20, `${e.cause.mine} < ${e.cause.theirs}`, 38, RED); break; }
    case 'knot': sound.tie(); sound.life(); v.pop(e.x, e.y, t('knot'), 26, '#a8f0e4'); v.bump(0.4); break;
    case 'discharge': if (!e.clap) { sound.fizz(); const p = sim.players[e.i]; v.add({ type: 'zig', x: p.x, y: p.y, x2: p.ax, y2: sim.floor, life: 0.4, w: 5, seed: 2 }); } break;
    case 'clap': sound.clap(); v.add({ type: 'ring', x: e.x, y: e.y, r: e.r, life: 0.55 }); v.pop(e.x, e.y - 30, t('clap'), 40, '#a8f0e4'); v.bump(0.8); freeze = 0.12; break;
    case 'earth': sound.fizz(); v.spark(e.x, e.y + 20, 12, GOLD, 200); v.pop(e.x, e.y - 20, t('earthed'), 22, RED); break;
    case 'edge': v.spark(e.x, e.y, 4, '#fffaf0', 120); break;
    case 'catch': sound.catch(); v.pop(e.x, e.y, `${t('caught')} +${e.gain}`, 21, '#fffaf0'); v.spark(e.x, e.y, 10, '#ffb21a', 200); break;
    case 'life': sound.life(); v.pop(e.x, e.y - 40, t('life'), 34, '#a8f0e4'); break;
    case 'warn': sound.warn(); break;
    case 'bolt': v.add({ type: 'zig', x: e.x + 20, y: -40, x2: e.x, y2: sim.floor + 14, life: 0.45, w: 13, seed: e.x }); sound.thunder(0.45); v.bump(0.3); break;
    case 'struck': if (e.i >= 0) { v.pop(e.x, e.y - 20, '+5', 32, GOLD); v.spark(e.x, e.y, 16, GOLD, 260); } break;
    case 'aim': sound.aim(); break;
    case 'dash': sound.dash(); break;
    case 'tired': v.pop(e.x, e.y, t('tired'), 22, '#a8f0e4'); break;
    case 'gulp': sound.fizz(); v.pop(e.x, e.y, t('gulp'), 22, '#a8f0e4'); v.spark(e.x, e.y, 10, GOLD, 180); break;
    case 'angry': v.pop(e.x, e.y, '!', 34, RED); break;
    case 'wind': case 'roar': sound.aim(); break;
    case 'beat': sound.beat(); v.bump(0.35); break;
    case 'shaken': sound.fizz(); v.pop(e.x, e.y, t('shaken', { n: e.n }), 28, RED); v.bump(0.4); break;
    case 'slipped': v.pop(e.x, e.y, t('slipped'), 20, '#a8f0e4'); break;
    case 'pressure': if (e.n === 1) showBanner(t('pressure'), '', 3); break;
    case 'point': { const w = sim.players[e.i]; v.pop(w.x, w.y - 40, '+1', 40, GOLD); break; }
    case 'clear': sound.clear(); if (e.boss) sound.thunder(0.6); showBanner(e.boss ? t('bossDown') : t('clear'), `+${num(e.bonus)}`, 1.9); break;
    case 'offer': offer(); break;
    case 'won': won(); break;
    case 'over': overIn = 1.0; slow = 1.0; sound.over(); break;
  }
}
function newFeats() {
  if (mode === 'duel') return;
  for (const id of sim.feats) if (!done.has(id) && GOALS.some((g) => g.id === id)) {
    done.add(id); fresh.push(id); save('done', [...done]);
    const g = GOALS.find((q) => q.id === id); toast(t(`goals.${id}`), opens(g) ? t('unlocked', { what: opens(g) }) : t('goalDone')); sound.life();
  }
}

// ---------- loop ----------
let tickT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!window.kite.still) tick(dt);
}
function tick(dt) {
  const live = scene === 'play' && !paused;
  if (live) {
    let step = dt;
    if (freeze > 0) { freeze -= dt; step = 0; } else if (slow > 0) { slow -= dt; step = dt * 0.35; }
    acc += step;
    inputs[0] = inputs[1] = false;
    for (const i of down.values()) inputs[i] = true;
    if (step > 0) for (const i of [0, 1]) { inputs[i] ||= tapped[i]; tapped[i] = false; }
    while (acc >= DT) {
      acc -= DT; sim.step(inputs);
      const ev = sim.drain(); if (ev.length) { ev.forEach(handle); newFeats(); }
      if (scene !== 'play' || freeze > 0) { acc = 0; break; }
    }
    if (overIn > 0 && (overIn -= dt) <= 0) { end(); }
    if (bannerT > 0 && (bannerT -= dt) <= 0) bannerOff();
    if (scene === 'play') { updateHud(); updateHint(); }
    const o = sim.players.find((p) => p.over > 0 && p.dead <= 0);
    if (o) { tickT -= dt; if (tickT <= 0) { const hot = o.over <= CLAP_AT; sound.tick(hot); tickT = hot ? 0.09 : 0.1 + (o.over / o.def.over) * 0.28; } } else tickT = 0;
  } else sim.drain();
  sound.update(sim, live);
  view.draw(sim, dt, scene === 'play' ? fxText() : null);
}

// ---------- input ----------
const side = (x) => (two() ? (x < innerWidth / 2 ? 0 : 1) : 0);
addEventListener('pointerdown', (e) => {
  sound.start();
  if (scene !== 'play' || e.target.closest('button') || (e.pointerType === 'mouse' && e.button > 0)) return;
  e.preventDefault(); const i = side(e.clientX); down.set(e.pointerId, i); tapped[i] = true;
}, { passive: false });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => down.delete(e.pointerId));
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('touchmove', (e) => { if (scene === 'play') e.preventDefault(); }, { passive: false });
addEventListener('gesturestart', (e) => e.preventDefault());

const RIGHT = new Set(['KeyL', 'KeyK', 'KeyJ', 'KeyI', 'KeyO', 'KeyP', 'Enter', 'NumpadEnter', 'Numpad0', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftRight', 'ControlRight', 'Semicolon']);
addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || (e.ctrlKey && e.code !== 'ControlRight') || /^F\d+$/.test(e.key) || e.key === 'Tab') return;
  sound.start();
  if (e.key === 'Escape' || (e.code === 'KeyP' && !two())) {
    if (scene === 'play') pause(); else if (scene === 'pause') { paused = false; show('play'); } else if (scene === 'two' || scene === 'log') home();
    return;
  }
  if (e.code === 'KeyM' && !two()) { sound.set(!sound.on); save('sound', sound.on); return; }
  const press = e.code === 'Space' || e.code === 'Enter', onButton = document.activeElement?.closest?.('#screen button');
  if (scene === 'play') { e.preventDefault(); if (!e.repeat) { const i = two() && RIGHT.has(e.code) ? 1 : 0; down.set(e.code, i); tapped[i] = true; } return; }
  if (scene === 'offer') {
    const n = sim.offer.length, k = Number(e.key);
    if (k >= 1 && k <= n && !e.repeat) take(k - 1);
    else if (/^Arrow/.test(e.key)) { e.preventDefault(); choice = (choice + (/Right|Down/.test(e.key) ? 1 : n - (choice < 0 ? 0 : 1)) + n) % n; screen.querySelectorAll('.part').forEach((b, i) => b.classList.toggle('on', i === choice)); }
    else if (press && !e.repeat && !onButton) { e.preventDefault(); if (choice >= 0) take(choice); }
    else if (press && e.repeat) e.preventDefault();
    return;
  }
  if (press && e.repeat) { e.preventDefault(); return; }
  if (press && !onButton && performance.now() - sceneAt > 500) { const b = screen.querySelector('.btn.main'); if (b) { e.preventDefault(); b.click(); } }
});
addEventListener('keyup', (e) => { down.delete(e.code); });
addEventListener('blur', () => { down.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { down.clear(); if (sim.state !== 'ready') pause(); } });
$('btn-pause').addEventListener('click', () => { sound.click(); pause(); });

applyLang(); home();
requestAnimationFrame(frame);
// For testing in the console: look at the storm, or play on without waiting for the screen.
window.kite = { still: false, get sim() { return sim; }, down, tick, start, get scene() { return scene; }, take, view };

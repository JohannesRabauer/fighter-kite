import { Storm, DT, level, CATCHES_PER_LIFE, CLAP_AT } from './rules.js';
import { KITES, PARTS, GOALS, STORM_IDS, STORMS, kiteOpen, stormOpen, dailyStorm } from './content.js';
import { Renderer, COLORS } from './render.js';
import { drawPlayer } from './kites.js';
import { Sound } from './audio.js';
import { icon, storm as stormIcon } from './icons.js';
import { t, setLang, getLang } from './strings.js';
import * as series from './series.js';
import { load, save } from './store.js';

const { ICONS } = series;
const $ = (id) => document.getElementById(id);
const screen = $('screen'), hud = $('hud'), banner = $('banner'), hint = $('hint');
const view = new Renderer($('sky')), sound = new Sound();
const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
view.calm = calmQ.matches; calmQ.addEventListener('change', () => { view.calm = calmQ.matches; });

setLang(series.getLang(load('lang', '')));
sound.on = !series.getMuted(!load('sound', true));
const done = new Set(load('done', []));
const wins = new Set(load('wins', done.has('dragon') ? ['thunder'] : []));   // storms whose dragon is beaten
let kite = load('kite', 'patang'); if (!KITES[kite] || !kiteOpen(kite, done)) kite = 'patang';
let weather = load('storm', 'thunder'); if (!STORMS[weather] || !stormOpen(weather, done)) weather = 'thunder';

let sim, scene = 'home', mode = 'storm', paused = false, slow = 0, freeze = 0, acc = 0, last = 0;
let fresh = [], learnt = load('learnt', {}), shown = {}, sceneAt = 0, choice = -1, overIn = 0, turned = 0;
const down = new Map();        // pointer or key -> player
const inputs = [false, false];
const tapped = [false, false]; // presses too short to be seen by a frame still count

// ---------- helpers ----------
const w = (k) => series.WORDS[getLang()][k];
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dateText = () => new Date().toLocaleDateString(getLang() === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const num = (n) => n.toLocaleString(getLang() === 'de' ? 'de-DE' : 'en-GB');
const aspect = () => innerWidth / innerHeight;
const two = () => mode === 'duel' || mode === 'together';
const bestKey = (m, s) => (m === 'storm' && s !== 'thunder' ? `storm-${s}` : m);
const todayBest = () => (load('daily', {}).day === today() ? load('daily', {}).score : 0);
const best = () => (mode === 'daily' ? todayBest() : load('best', {})[bestKey(mode, sim.storm)] || 0);
const fxText = () => ({ letGo: t('letGo'), clapNow: t('clapNow') });

function el(html) { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; }
function show(name, node) {
  const focus = document.activeElement?.id;
  scene = name; sceneAt = performance.now(); choice = -1;
  screen.replaceChildren(...(node ? [node] : [])); screen.scrollTop = 0;
  if (focus && node) node.querySelector(`#${focus}`)?.focus({ preventScroll: true });
  const flying = name === 'play' || name === 'pause' || name === 'offer' || name === 'won';
  hud.hidden = !flying; hud.inert = name !== 'play';
  if (name !== 'play') hint.classList.remove('show');
  if (name !== 'play' && name !== 'pause') { bannerOff(); $('toasts').replaceChildren(); }
}
const on = (root, sel, fn) => root.querySelector(sel)?.addEventListener('click', () => { sound.start(); sound.click(); fn(); });

function applyLang() {
  document.documentElement.lang = getLang(); document.title = t('pageTitle');
  $('sky').setAttribute('aria-label', t('canvas')); $('btn-pause').setAttribute('aria-label', w('pause')); applySound();
}
function applySound() {
  const b = $('btn-sound'); b.innerHTML = sound.on ? ICONS.soundOn : ICONS.soundOff; b.setAttribute('aria-label', sound.on ? w('soundOn') : w('soundOff'));
}
function flipSound() { sound.start(); sound.set(!sound.on); series.setMuted(!sound.on); applySound(); }

// ---------- screens ----------
const btn = (id, text, cls = '', sub = '') => `<button class="gs-btn ${cls}" id="${id}" type="button"><span>${text}${sub ? `<small>${sub}</small>` : ''}</span></button>`;
const foot = (more = true) => `<div class="gs-foot"><div class="gs-lang" role="group" aria-label="${t('language')}">${['de', 'en'].map((l) => `<button type="button" id="l-${l}" lang="${l}" aria-label="${l === 'de' ? 'Deutsch' : 'English'}" aria-pressed="${getLang() === l}">${l.toUpperCase()}</button>`).join('')}</div>
  <button class="gs-btn icon" id="b-sound" type="button" aria-label="${sound.on ? w('soundOn') : w('soundOff')}">${sound.on ? ICONS.soundOn : ICONS.soundOff}</button>${more ? btn('b-more', w('more')) : ''}</div>`;
function wireFoot(n, again) {
  for (const l of ['de', 'en']) on(n, `#l-${l}`, () => { setLang(l); series.setLang(l); applyLang(); again(); });
  n.querySelector('#b-sound')?.addEventListener('click', () => { flipSound(); again(); });
  on(n, '#b-more', () => series.openMoreGames('fighter-kite', getLang()));
}

let look = kite, lookStorm = weather;
const arrow = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
const goalText = (id) => t(`goals.${id}`);
function chooser(id, pic, [name, text], locked, prev, next, extra = '') {
  return `<div class="choose ${locked ? 'locked' : ''}"><button class="gs-btn icon" id="${id}-prev" type="button" aria-label="${prev}">${arrow(-1)}</button>
    <div class="mid">${pic}<p aria-live="polite"><strong>${name}${extra}</strong>${locked ? `${t('locked')}: ${goalText(locked)}` : text}</p></div>
    <button class="gs-btn icon" id="${id}-next" type="button" aria-label="${next}">${arrow(1)}</button></div>`;
}
const stormBest = (id) => load('best', {})[bestKey('storm', id)] || 0;
function choosers() {
  const star = wins.has(lookStorm) ? `<svg class="won" viewBox="0 0 24 24" role="img" aria-label="${t('beaten')}"><path d="M12 2.500l2.800 6.200 6.700.700-5 4.500 1.400 6.600-5.900-3.400-5.900 3.400 1.400-6.600-5-4.500 6.700-.700z"/></svg>` : '';
  return chooser('k', '<canvas width="128" height="128" aria-hidden="true"></canvas>', t(`kites.${look}`), kiteOpen(look, done) ? '' : KITES[look].goal, t('prevKite'), t('nextKite'))
    + chooser('s', stormIcon(lookStorm), t(`storms.${lookStorm}`), stormOpen(lookStorm, done) ? '' : STORMS[lookStorm].goal, t('prevStorm'), t('nextStorm'), star);
}
function wireChoosers(n) {
  const c = n.querySelector('.choose canvas').getContext('2d');
  c.translate(66, 64); c.rotate(-0.7); c.scale(1.12, 1.12); drawPlayer(c, look, 0, 1);
  const step = (ids, id, d) => ids[(ids.indexOf(id) + d + ids.length) % ids.length];
  const moveKite = (d) => { look = step(Object.keys(KITES), look, d); if (kiteOpen(look, done)) { kite = look; save('kite', kite); } home(); };
  const moveStorm = (d) => { lookStorm = step(STORM_IDS, lookStorm, d); if (stormOpen(lookStorm, done)) { weather = lookStorm; save('storm', weather); } home(); };
  on(n, '#k-prev', () => moveKite(-1)); on(n, '#k-next', () => moveKite(1)); on(n, '#s-prev', () => moveStorm(-1)); on(n, '#s-next', () => moveStorm(1));
}

function home() {
  paused = false; mode = 'storm';
  if (!sim || scene !== 'home') { sim = new Storm({ seed: 5, kites: [kite], aspect: aspect() }); view.reset(); }
  sim.players[0].kite = kite;
  const b = stormBest(weather), d = todayBest(), known = done.size > 0 || load('runs', 0) > 2;
  // A locked choice stays on show, but the last open one is flown.
  const other = [look !== kite && t(`kites.${kite}`)[0], lookStorm !== weather && t(`storms.${weather}`)[0]].filter(Boolean).join(' · ');
  const n = el(`<div class="gs-card menu ${known ? 'known' : ''}"><div class="head"><h1 class="gs-title">${t('title')}</h1><p class="gs-tag">${t('tagline')}</p><gs-legal game="fighter-kite"></gs-legal></div>
    ${known ? `<div class="choices">${choosers()}</div>` : ''}
    <div class="go">${btn('b-fly', w('play'), 'main', [other, b && t('bestIs', { n: num(b) })].filter(Boolean).join(' · '))}
      <div class="gs-row">${btn('b-two', w('two'))}${btn('b-daily', w('daily'), '', d ? t('bestToday', { n: num(d) }) : t(`storms.${dailyStorm(today())}`)[0])}</div>
      <div class="gs-row">${btn('b-log', `${w('goals')} ${done.size}/${GOALS.length}`)}${btn('b-help', w('help'))}</div>${foot()}</div></div>`);
  show('home', n);
  wireFoot(n, home); if (known) wireChoosers(n);
  on(n, '#b-fly', () => start('storm')); on(n, '#b-daily', () => start('daily')); on(n, '#b-two', twoScreen); on(n, '#b-log', logScreen); on(n, '#b-help', helpScreen);
}

function twoScreen() {
  const n = el(`<div class="gs-card duo"><h2 class="gs-title">${w('two')}</h2>
    <div class="told"><div class="gs-row seats">${[1, 2].map((i) => `<div class="seat">${ICONS[`player${i}`]}<strong>${w(`player${i}`)}</strong><span>${t(`p${i}keys`)}</span></div>`).join('')}</div>
    <p class="gs-tag">${t('twoRule')}</p></div>
    <div class="then">${btn('b-duel', t('duel'), 'main', t('duelText'))}${btn('b-tog', t('together'), '', t('togetherText'))}${btn('b-back', t('back'))}</div></div>`);
  show('two', n);
  on(n, '#b-duel', () => start('duel')); on(n, '#b-tog', () => start('together')); on(n, '#b-back', home);
}

const PIC = {
  fly: '<path d="M8 40Q18 26 30 24" fill="none" stroke-dasharray=".1 6" stroke-width="4"/><path d="M44 8L38 30L16 32L22 14z" fill="#c8324f"/><path d="M44 8L22 14L33 20z" fill="#f5b13a"/>',
  cloud: '<path d="M9 30a9 9 0 0 1 7-13 11 11 0 0 1 20-1 8 8 0 0 1 5 14z" fill="#565b82"/><path d="M26 18l-6 9h5l-3 8 9-11h-5l3-6z" fill="#f5d04f"/>',
  cross: '<path d="M8 40L42 10" stroke="#c8324f" stroke-width="5"/><path d="M8 10L20 21M29 29L42 40" stroke-dasharray="5 5"/><path d="M25 17l2 5 6-1-4 5 4 5-6-1-2 5-2-5-6 1 4-5-4-5 6 1z" fill="#fff1a8" stroke-width="2"/>',
  badge: '<circle cx="12" cy="13" r="8" fill="#d9efc9"/><path d="M29 6h15v15H29z" fill="#fffaf0"/><path d="M25 25l3 5 6-2v6l6 2-4 4 2 5h-6l-3 3-5-3-6 1 1-6-4-4 5-2 1-6z" fill="#b8231d"/>',
  full: '<circle cx="24" cy="24" r="17" fill="none" stroke-width="9"/><path d="M24 7a17 17 0 0 1 17 17" fill="none" stroke="#7fd0c4" stroke-width="4.500"/><path d="M41 24a17 17 0 1 1-17-17" fill="none" stroke="#ff8f3a" stroke-width="4.500"/><path d="M26 15l-6 9h5l-3 8 9-11h-5l3-6z" fill="#f5d04f" stroke-width="2"/>',
  catch: '<path d="M10 34q14 12 28 0" fill="none" stroke-width="3.500"/><path d="M24 8l11 10-9 12-12-9z" fill="#c98a4b"/><path d="M8 14v6M41 24v6" stroke-width="3"/>',
};
function helpScreen() {
  const n = el(`<div class="gs-card help"><h2 class="gs-title">${w('help')}</h2><ul class="rules">${Object.keys(PIC).map((k) => `<li><svg viewBox="0 0 50 50" stroke="#2b1b33" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${PIC[k]}</svg><span>${t(`help${k[0].toUpperCase()}${k.slice(1)}`)}</span></li>`).join('')}</ul>
    <p class="gs-note">${t('helpKeys')}</p>${btn('b-fly', w('play'), 'main')}${btn('b-back', t('back'))}</div>`);
  show('help', n); on(n, '#b-fly', () => start('storm')); on(n, '#b-back', home);
}

/** Everything a goal unlocks, by name. */
const opens = (g) => [
  ...Object.keys(KITES).filter((k) => KITES[k].goal === g.id).map((k) => t(`kites.${k}`)[0]),
  ...STORM_IDS.filter((k) => STORMS[k].goal === g.id).map((k) => t(`storms.${k}`)[0]),
  ...Object.keys(PARTS).filter((k) => PARTS[k].goal === g.id).map((k) => t(`parts.${k}`)[0]),
].join(', ');
function logScreen() {
  const n = el(`<div class="gs-card log"><h2 class="gs-title">${w('goals')}</h2><p class="gs-note">${t('logIntro')}</p>
    <ul class="gs-goals">${GOALS.map((g) => `<li class="${done.has(g.id) ? 'done' : ''}"><span>${goalText(g.id)}${opens(g) ? `<small>${t('opens', { what: opens(g) })}</small>` : ''}</span>${done.has(g.id) ? `<span class="sr">${t('goalDone')}</span>` : ''}</li>`).join('')}</ul>${btn('b-back', t('back'))}</div>`);
  show('log', n); on(n, '#b-back', home);
}

function start(m) {
  mode = m; sound.start(); fresh = []; paused = false; slow = freeze = acc = overIn = turned = 0; shown = {}; down.clear(); inputs.fill(false); tapped.fill(false);
  const seed = m === 'daily' ? today() : (Math.random() * 2 ** 32) >>> 0;
  sim = new Storm({ mode: m, seed, kites: m === 'daily' ? ['patang'] : m === 'duel' ? ['patang', 'patang'] : [kite, kite], aspect: aspect(), done, beaten: [...wins],
    storm: m === 'storm' ? weather : m === 'daily' ? dailyStorm(today()) : 'thunder' });
  view.reset(); $('toasts').replaceChildren();
  save('runs', load('runs', 0) + 1);
  show('play'); hud.classList.toggle('duel', m === 'duel'); hudState = ''; updateHud(); bannerOff();
}

function pause() {
  if (scene !== 'play' || paused) return;
  paused = true; down.clear(); inputs.fill(false);
  const lines = [sim.storm !== 'thunder' && t(`storms.${sim.storm}`), ...sim.parts.map((id) => t(`parts.${id}`))].filter(Boolean);
  const n = el(`<div class="gs-card"><h2 class="gs-title">${w('pause')}</h2>${btn('b-on', w('resume'), 'main')}<div class="gs-row">${btn('b-re', t('restart'))}${btn('b-menu', w('menu'))}</div>${foot(false)}
    ${lines.length ? `<ul class="worn">${lines.map(([a, b]) => `<li><strong>${a}:</strong> ${b}</li>`).join('')}</ul>` : ''}</div>`);
  show('pause', n);
  wireFoot(n, () => { paused = false; scene = 'play'; pause(); hudState = ''; updateHud(); });
  on(n, '#b-on', () => { paused = false; show('play'); }); on(n, '#b-re', () => start(mode)); on(n, '#b-menu', home);
}

function offer() {
  const n = el(`<div class="gs-card wide offer"><h2 class="gs-title">${t('pick')}</h2><p class="gs-tag">${t('pickSub')}</p><div class="parts">${sim.offer.map((id) => { const [a, b] = t(`parts.${id}`); return `<button class="gs-btn part" type="button" data-id="${id}">${icon(id)}<span><strong>${a}</strong>${b}</span></button>`; }).join('')}</div></div>`);
  show('offer', n);
  n.querySelectorAll('.part').forEach((b, i) => b.addEventListener('click', () => take(i)));
}
function take(i) {
  if (scene !== 'offer' || performance.now() - sceneAt < 450 || !sim.offer[i]) return;
  sim.choose(sim.offer[i]); sound.life(); down.clear(); inputs.fill(false); view.fx = []; view.bits = [];
  show('play');
}

function won() {
  // The best reason to fly again: a storm with other rules whose dragon is still up there.
  const next = STORM_IDS.find((id) => stormOpen(id, done) && !wins.has(id));
  const n = el(`<div class="gs-card"><h2 class="gs-title">${t('won')}</h2><div class="gs-result">${num(sim.score)}</div><p class="gs-tag">${t('wonText')}</p>
    ${next ? `<p class="near">${t('wonNext', { what: t(`storms.${next}`)[0], text: t(`storms.${next}`)[1] })}</p>` : ''}
    ${btn('b-on', t('flyOn'), 'main')}${btn('b-land', t('land'))}</div>`);
  show('won', n);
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
  if (record) { if (mode === 'daily') save('daily', { day: today(), score: s }); else save('best', { ...load('best', {}), [bestKey(mode, sim.storm)]: s }); }
  const near = [];
  if (!duel && !landed) {
    if (f.boss) { const b = sim.rivals.find((r) => r.kind === f.boss); if (b) near.push(b.hp === 1 ? t('bossHits1') : t('bossHits', { n: b.hp })); }
    else near.push(f.need - f.cuts === 1 ? t('toFront1') : t('toFront', { n: f.need - f.cuts }));
  }
  const news = fresh.map((id) => { const o = opens(GOALS.find((q) => q.id === id)); return `<li class="done"><span>${goalText(id)}${o ? `<small>${t('unlocked', { what: o })}</small>` : ''}</span></li>`; });
  const next = GOALS.find((g) => !done.has(g.id) && (!STORMS[g.id] || stormOpen(g.id, done)));
  if (next && news.length < 3) news.push(`<li><span>${t('nextGoal')}: ${goalText(next.id)}${opens(next) ? `<small>${t('opens', { what: opens(next) })}</small>` : ''}</span></li>`);
  const lead = sim.points[0] > sim.points[1] ? 1 : 2;
  const n = el(`<div class="gs-card end"><div class="told"><h2 class="gs-title">${duel ? `${ICONS[`player${lead}`]}${t('duelWin', { n: lead })}` : landed ? t('won') : t('over')}</h2>
      ${landed ? '' : `<p class="gs-tag">${why()}</p>`}
      <div class="gs-result">${duel ? `${sim.points[0]} : ${sim.points[1]}` : num(s)}</div>
      ${record ? `<span class="gs-new">${w('newBest')}</span>` : !duel && old ? `<p class="gs-tag">${old > s ? t('toBest', { n: num(old - s) }) : t('bestIs', { n: num(old) })}</p>` : ''}
      ${near.length ? `<p class="near">${near.join('<br>')}</p>` : ''}
      ${duel ? '' : `<p class="gs-note">${t('stats', { front: t('front', { n: f.i + 1 }), cuts: sim.cuts, chain: sim.bestChain, catches: sim.catches })}</p>`}</div>
    <div class="then">${duel ? '' : `<p class="count">${w('goals')} ${done.size}/${GOALS.length}</p><ul class="gs-goals">${news.join('')}</ul>`}
      ${btn('b-again', w('again'), 'main')}<div class="gs-row">${btn('b-menu', w('menu'))}${duel ? '' : btn('b-copy', w('copy'))}</div></div></div>`);
  show('over', n);
  on(n, '#b-again', () => { if (performance.now() - sceneAt > 350) start(mode); }); on(n, '#b-menu', home);
  on(n, '#b-copy', async () => {
    const storm = t(`storms.${sim.storm}`)[0];
    const txt = `${t('share', { mode: mode === 'daily' ? t('shareDaily', { date: dateText(), storm }) : mode === 'together' ? t('shareTogether') : storm, score: num(s), front: f.i + 1, chain: sim.bestChain })}\n${location.href.split(/[?#]/)[0]}`;
    let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch { /* no permission */ }
    const b = n.querySelector('#b-copy span'); if (b) b.textContent = ok ? w('copied') : t('copyFail');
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
  else $('score').setAttribute('aria-label', `${w('score')}: ${num(sim.score)}`);
  const L = $('lives'); L.hidden = duel;
  if (!duel) {
    L.setAttribute('aria-label', `${t('lives', { n: Math.max(0, sim.lives) })}. ${t('scraps', { n: sim.scraps })}`);
    L.innerHTML = '<i></i>'.repeat(Math.max(0, sim.lives)) + Array.from({ length: CATCHES_PER_LIFE }, (_, i) => `<b class="${i < sim.scraps ? 'on' : ''}"></b>`).join('');
  }
  const left = f.need - f.cuts;
  $('goal').textContent = duel ? t('duel') : f.boss ? t(`fronts.${f.id}`)[0] : left <= 0 ? t('clear') : left === 1 ? t('cutsLeft1') : t('cutsLeft', { n: left });
  $('pips').innerHTML = duel || f.boss ? '' : Array.from({ length: f.need }, (_, i) => `<i class="${i < f.cuts ? 'on' : ''}"></i>`).join('');
}
function showBanner(head, text, secs = 4, boss = false) { banner.innerHTML = `<strong></strong><span></span>`; banner.children[0].textContent = head; banner.children[1].textContent = text; banner.className = `gs-hint show${boss ? ' boss' : ''}`; bannerT = secs; }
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
    else if (mode !== 'duel' && !learnt.catch && sim.debris.some((d) => !d.dead)) { h = t('hintCatch'); shown.catch = (shown.catch || 0) + 1 / 60; if (shown.catch > 6) learn('catch'); }
    if (shown.cloud && level(p) >= 3) learn('cloud');
    if (sim.cuts >= 3) learn('cross');
    if (sim.catches >= 1) learn('catch');
  }
  if (bannerT > 0 && sim.state !== 'ready') h = '';
  const key = h + sub;
  if (hint.dataset.k !== key) { hint.dataset.k = key; if (h) { hint.textContent = h; if (sub) { const s = document.createElement('small'); s.textContent = sub; hint.append(s); } } hint.classList.toggle('show', !!h); }
}

// ---------- what happens in the storm, for eye and ear ----------
const RED = '#ff9b86', GOLD = '#ffdf6b';
function handle(e) {
  const v = view;
  switch (e.type) {
    case 'go': if (sim.storm !== 'thunder') showBanner(...t(`storms.${sim.storm}`), 5); break;
    case 'pull': { sound.pull(); const p = sim.players[e.i]; v.spark(p.x - Math.cos(p.a) * 26, p.y - Math.sin(p.a) * 26, 5, '#fffaf0', 110); break; }
    case 'slack': sound.slack(); break;
    case 'charge': { sound.charge(e.n); const p = sim.players[e.i]; v.spark(p.x, p.y, 6, GOLD, 170); break; }
    case 'full': sound.full(); v.bump(0.3); break;
    case 'front': { v.names.clear(); const [a, b] = t(`fronts.${e.id}`); if (mode !== 'duel' && e.i > 0) showBanner(`${e.i + 1} · ${a}`, b, 6, e.boss); break; }
    case 'intro': if (e.id) v.names.set(e.id, t(`rivals.${e.kind}`)); break;
    case 'rise': if (e.kind === 'drum' || e.kind === 'dragon') { v.names.set(e.id, t(`rivals.${e.kind}`)); sound.thunder(0.5); } break;
    case 'zap': v.add({ type: 'burn', line: e.to, x: e.x, y: e.y, life: 0.32 }); v.add({ type: 'star', x: e.x, y: e.y, r: 56, life: 0.26, seed: e.x }); break;
    case 'hop': v.add({ type: 'zig', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 0.42, seed: e.x2, w: 9 }); v.add({ type: 'burn', line: e.to, x: e.x2, y: e.y2, life: 0.32 }); v.add({ type: 'star', x: e.x2, y: e.y2, r: 38, life: 0.24, seed: e.y }); break;
    case 'cut': {
      const big = e.kind === 'drum' || e.kind === 'dragon';
      sound.cut(e.k, e.n); if (big || e.n >= 6) sound.thunder(0.3);
      v.spark(e.x, e.y, 10 + e.n * 2, GOLD, 280); v.spark(e.kx, e.ky, 9, '#fffaf0', 200);
      if (e.how === 'clap') v.add({ type: 'burn', line: e.line, x: e.x, y: e.y, life: 0.5 });
      v.bump(0.28 + e.n * 0.035 + (big ? 0.4 : 0)); freeze = Math.max(freeze, big ? 0.17 : 0.06 + e.n * 0.004 + e.k * 0.012); v.snap(e);
      v.pop(e.x, e.y, `+${num(e.gain)}`, 24 + Math.min(20, e.n * 1.6 + e.k * 4), '#fffaf0');
      if (e.k > 0 && e.how === 'chain') v.pop(e.x, e.y + 44, t('chain', { n: e.k + 1 }), 26 + e.k * 4, GOLD);
      if (e.how === 'burst') v.pop(e.x, e.y + 40, t('burst'), 28, GOLD);
      break;
    }
    case 'tie': sound.tie(); v.spark(e.x, e.y, 9, '#fffaf0', 200); v.pop(e.x, e.y, `${t('tie')} ${e.n}:${e.n}`, 20); break;
    case 'burnt': v.add({ type: 'burn', line: e.line, x: e.x, y: e.y, life: 0.7 }); v.add({ type: 'star', x: e.x, y: e.y, r: 60, life: 0.4, seed: 1 }); break;
    case 'strike': v.add({ type: 'zig', x: e.x + 40, y: -40, x2: e.x, y2: e.y, life: 0.6, w: 14, seed: 3 }); v.add({ type: 'zig', x: e.x, y: e.y, x2: e.ax, y2: sim.floor, life: 0.6, w: 11, seed: 5 }); sound.thunder(0.9); v.scare(1); break;
    case 'lost': { sound.lost(); v.fall(sim.players[e.i].ax, e.i, e.cause.type === 'strike'); v.bump(0.85); v.spark(e.x, e.y, 24, COLORS[e.i], 330); freeze = 0.13; slow = 0.55; if (e.cause.type !== 'strike') v.pop(e.x, e.y - 20, `${e.cause.mine} < ${e.cause.theirs}`, 38, RED); break; }
    case 'knot': sound.tie(); sound.life(); v.pop(e.x, e.y, t('knot'), 26, '#a8f0e4'); v.bump(0.4); break;
    case 'discharge': if (!e.clap) { sound.fizz(); const p = sim.players[e.i]; v.add({ type: 'zig', x: p.x, y: p.y, x2: p.ax, y2: sim.floor, life: 0.4, w: 5, seed: 2 }); } break;
    case 'clap': sound.clap(); v.add({ type: 'ring', x: e.x, y: e.y, r: e.r, life: 0.55 }); v.pop(e.x, e.y - 30, t('clap'), 40, '#a8f0e4'); v.bump(0.8); v.scare(0.6); freeze = 0.12; break;
    case 'earth': sound.fizz(); v.spark(e.x, e.y + 20, 12, GOLD, 200); v.pop(e.x, e.y - 20, t('earthed'), 22, RED); break;
    case 'edge': v.spark(e.x, e.y, 4, '#fffaf0', 120); break;
    case 'catch': sound.catch(); v.pop(e.x, e.y, `${t('caught')} +${e.gain}`, 21, '#fffaf0'); v.spark(e.x, e.y, 10, '#ffb21a', 200); break;
    case 'life': sound.life(); v.pop(e.x, e.y - 40, t('life'), 34, '#a8f0e4'); v.cheer(0.8); break;
    case 'warn': sound.warn(); break;
    case 'bolt': v.add({ type: 'zig', x: e.x + 20, y: -40, x2: e.x, y2: sim.floor + 14, life: 0.45, w: 13, seed: e.x }); sound.thunder(0.45); v.bump(0.3); v.scare(0.8); break;
    case 'struck': if (e.i >= 0) { v.pop(e.x, e.y - 20, '+5', 32, GOLD); v.spark(e.x, e.y, 16, GOLD, 260); } break;
    case 'aim': sound.aim(); break;
    case 'dash': sound.dash(); break;
    case 'tired': v.pop(e.x, e.y, t('tired'), 22, '#a8f0e4'); break;
    case 'gulp': sound.fizz(); v.pop(e.x, e.y, t('gulp'), 22, '#a8f0e4'); v.spark(e.x, e.y, 10, GOLD, 180); break;
    case 'angry': v.pop(e.x, e.y, '!', 34, RED); break;
    case 'wind': case 'roar': sound.aim(); break;
    case 'beat': sound.beat(); v.bump(0.35); v.scare(0.5); break;
    case 'shaken': sound.fizz(); v.pop(e.x, e.y, t('shaken', { n: e.n }), 28, RED); v.bump(0.4); break;
    case 'slipped': v.pop(e.x, e.y, t('slipped'), 20, '#a8f0e4'); break;
    case 'pressure': if (e.n === 1) showBanner(t('pressure'), '', 3); break;
    case 'point': { const w = sim.players[e.i]; v.pop(w.x, w.y - 40, '+1', 40, GOLD); break; }
    case 'clear': sound.clear(); if (e.boss) sound.thunder(0.6); slow = Math.max(slow, 0.5); v.cheer(1); showBanner(e.boss ? t('bossDown') : t('clear'), `+${num(e.bonus)}`, 1.9); break;
    case 'offer': offer(); break;
    case 'won': won(); break;
    case 'over': overIn = 1.0; slow = 1.0; sound.over(); break;
  }
}
function newFeats() {
  if (mode === 'duel') return;
  if (sim.beaten.size > wins.size) { for (const id of sim.beaten) wins.add(id); save('wins', [...wins]); }
  for (const id of sim.feats) if (!done.has(id) && GOALS.some((g) => g.id === id)) {
    done.add(id); fresh.push(id); save('done', [...done]);
    const g = GOALS.find((q) => q.id === id); toast(goalText(id), opens(g) ? t('unlocked', { what: opens(g) }) : t('goalDone')); sound.life();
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
    if (o) { tickT -= dt; if (tickT <= 0) { const hot = o.over <= CLAP_AT || !!sim.law.clap; sound.tick(hot); tickT = hot ? 0.09 : 0.1 + (o.over / o.def.over) * 0.28; } } else tickT = 0;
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
    if (scene === 'play') pause(); else if (scene === 'pause') { paused = false; show('play'); } else if (scene === 'two' || scene === 'log' || scene === 'help') home();
    return;
  }
  if (e.code === 'KeyM' && !two()) { flipSound(); const b = $('b-sound'); if (b) b.innerHTML = $('btn-sound').innerHTML; return; }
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
  if (press && !onButton && performance.now() - sceneAt > 500) { const b = screen.querySelector('.gs-btn.main'); if (b) { e.preventDefault(); b.click(); } }
});
addEventListener('keyup', (e) => { down.delete(e.code); });
addEventListener('blur', () => { down.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { down.clear(); if (sim.state !== 'ready') pause(); } });
$('btn-pause').innerHTML = ICONS.pause;
$('btn-pause').addEventListener('click', () => { sound.click(); pause(); });
$('btn-sound').addEventListener('click', (e) => { flipSound(); e.currentTarget.blur(); });

applyLang(); home();
requestAnimationFrame(frame);
// For testing in the console: look at the storm, or play on without waiting for the screen.
window.kite = { still: false, get sim() { return sim; }, down, tick, start, get scene() { return scene; }, take, view, end };

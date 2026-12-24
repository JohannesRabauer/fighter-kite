// Small paper pictures for the parts.
const P = '#c8324f', S = '#f5b13a', T = '#1f6f96', C = '#fff6e0', Y = '#ffe27a', D = '#474a72';
const bolt = (x, y, s, f = Y) => `<path d="M${x + 4 * s} ${y}l${-7 * s} ${10 * s}h${5 * s}l${-3 * s} ${9 * s} ${9 * s}${-12 * s}h${-5 * s}l${3 * s}${-7 * s}z" fill="${f}"/>`;
const cloud = (x, y, f = D) => `<path d="M${x} ${y}a9 9 0 0 1 9-9 11 11 0 0 1 20-1 9 9 0 0 1 3 17H${x + 7}a8 8 0 0 1-7-7z" fill="${f}"/>`;
const kite = (f = P) => `<path d="M46 12 40 42 12 46 18 18Z" fill="${f}"/><path d="M46 12 18 18 12 46" fill="none"/>`;
const ART = {
  glass: `<path d="M6 46C20 40 32 30 52 10" fill="none" stroke-width="5"/><path d="M16 34l5 9 4-10zM29 23l6 9 3-11zM41 11l7 8 1-11z" fill="${C}"/>`,
  coil: `<path d="M8 40c0-24 12-24 12 0s12 0 12-14 12-14 12 8" fill="none" stroke="#b5622c" stroke-width="6"/>${bolt(44, 26, 1.1)}`,
  reel: `<circle cx="27" cy="30" r="18" fill="${S}"/><circle cx="27" cy="30" r="7" fill="${C}"/><path d="M27 12h24M45 6l7 6-7 6" fill="none"/>`,
  sponge: `${cloud(12, 24)}<path d="M22 34v9M31 34v13M40 34v7" fill="none" stroke="${T}" stroke-width="4"/>`,
  rubber: `<path d="M8 48C20 46 40 32 50 10" fill="none" stroke-width="15"/><path d="M8 48C20 46 40 32 50 10" fill="none" stroke="${T}" stroke-width="9"/>`,
  knot: `<path d="M4 34h14c14 0 20-18 8-18s-6 18 8 18h20" fill="none" stroke="${INK()}" stroke-width="9"/><path d="M4 34h14c14 0 20-18 8-18s-6 18 8 18h20" fill="none" stroke="${P}" stroke-width="4.5"/>`,
  rain: `${cloud(12, 20, '#9aa4c4')}<path d="M18 32l-4 10M30 32l-4 10M42 32l-4 10" fill="none" stroke="${T}" stroke-width="4"/>${bolt(26, 36, 0.8)}`,
  jar: `<path d="M16 16h26v28a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z" fill="#cfe6df"/><path d="M14 8h30v8H14z" fill="${S}"/>${bolt(28, 21, 1.2)}`,
  drum: `<path d="M8 20v18c0 12 42 12 42 0V20" fill="#8c2f45"/><ellipse cx="29" cy="20" rx="21" ry="10" fill="${C}"/><path d="M10 6l14 12M48 6L34 18" fill="none" stroke-width="4"/>`,
  net: `<path d="M8 12h42L38 44H20z" fill="${C}"/><path d="M12 22h34M16 33h26M20 12l5 32M38 12l-5 32M29 12v32" fill="none" stroke-width="2"/><path d="M6 12h46" stroke-width="5"/>`,
  feather: `<path d="M50 8C24 8 12 24 12 44 34 44 50 32 50 8z" fill="${T}"/><path d="M50 8 8 50M22 36V26M30 28V18M24 40h12" fill="none"/>`,
  magnet: `<path d="M12 10v20a17 17 0 0 0 34 0V10H34v20a5 5 0 0 1-10 0V10z" fill="${P}"/><path d="M12 10h12v9H12zM34 10h12v9H34z" fill="${C}"/>`,
  horn: `<path d="M8 24h10L44 8v42L18 36H8z" fill="${S}"/><path d="M18 24v12M14 36l3 12h7l-3-10" fill="${P}"/><path d="M50 20v18M55 25v8" fill="none"/>`,
  bounty: `<path d="M10 8h38v26L29 50 10 34z" fill="${C}"/><path d="M18 18h22" stroke="${P}" stroke-width="5"/><path d="M22 32h14" stroke-width="4"/>`,
  vane: `<path d="M29 32v20M20 52h18M10 32h38M42 27l6 5-6 5" fill="none"/><path d="M14 24c2-10 8-8 14-6 4-8 8-10 12-10l4 5-5 2c0 10-8 13-16 12z" fill="${P}"/>`,
  spare: kite(),
  purse: `<path d="M20 16c-16 14-16 34 9 34s25-20 9-34z" fill="${S}"/><path d="M18 8h22l-4 9H22z" fill="${P}"/>`,
};
function INK() { return '#2b1b33'; }
export const icon = (id) => `<svg viewBox="0 0 58 58" aria-hidden="true" stroke="#2b1b33" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">${ART[id] || ''}</svg>`;
// One picture for each storm.
const SKY = {
  thunder: ['#8fb7b5', cloud(12, 24) + bolt(27, 27, 1.1)],
  fuse: ['#f2c27a', `<path d="M38 20c4-10 10-2 13-9" fill="none"/><circle cx="27" cy="34" r="15" fill="${D}"/><path d="M50 5l1 4 4 1-4 2-1 4-2-4-4-1 4-2z" fill="${Y}" stroke-width="2"/><path d="M20 28q3-4 7-4" fill="none" stroke="${C}"/>`],
  feast: ['#a9c6cc', `<path d="M7 30C14 14 34 13 43 27l9-8v22l-9-8C34 46 14 46 7 30z" fill="${P}"/><path d="M7 30l11 1" /><path d="M17 23h.1" stroke-width="5"/><path d="M30 21c4 6 4 13 0 18" fill="none"/>`],
  whirl: ['#b9c69c', `<path d="M10 14h38M14 23h32c8 0 6 9 0 8M18 32h20M24 41h12c6 0 4 8-1 7" fill="none" stroke-width="4"/>`],
};
export const storm = (id) => `<svg viewBox="0 0 58 58" aria-hidden="true" stroke="#2b1b33" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"><rect x="2" y="2" width="54" height="54" rx="10" fill="${SKY[id][0]}"/>${SKY[id][1]}</svg>`;

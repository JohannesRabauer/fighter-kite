// Paper kites, drawn in code. Every kite points along +x: the nose is where it will shoot.
export const INK = '#2b1b33';
const TAU = Math.PI * 2;

function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
function paper(g, pts, fill, w = 2.2) { poly(g, pts); g.fillStyle = fill; g.fill(); g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); }
function sticks(g, a, b, w) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.moveTo(w[0][0], w[0][1]); g.quadraticCurveTo(w[1][0], w[1][1], w[2][0], w[2][1]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(43,33,64,.55)'; g.stroke(); }
function eyes(g, x, y, r, mood = 0, blink = false) {
  for (const s of [-1, 1]) {
    g.beginPath(); g.arc(x, y * s, r, 0, TAU); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
    if (blink) { g.beginPath(); g.moveTo(x - r * .6, y * s - r * .6); g.lineTo(x + r * .6, y * s + r * .6); g.moveTo(x - r * .6, y * s + r * .6); g.lineTo(x + r * .6, y * s - r * .6); g.stroke(); continue; }
    g.beginPath(); g.arc(x + r * 0.35, y * s, r * 0.48, 0, TAU); g.fillStyle = INK; g.fill();
    if (mood > 0) { g.beginPath(); g.moveTo(x + r * 1.3, (y - r * .9) * s); g.lineTo(x - r * .4, (y + r * 1.25) * s); g.lineWidth = 2.6; g.stroke(); }
  }
}
function tail(g, x, len, wag, color, n = 4) {
  g.beginPath(); g.moveTo(x, 0);
  for (let i = 1; i <= 10; i++) g.lineTo(x - (len * i) / 10, Math.sin(wag - i * 0.75) * i * 1.1);
  g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
  for (let i = 1; i <= n; i++) {
    const t = (i / n) * 10, px = x - (len * t) / 10, py = Math.sin(wag - t * 0.75) * t * 1.1;
    paper(g, [[px, py], [px - 5, py - 6], [px + 5, py - 6]], color, 1.2);
    paper(g, [[px, py], [px - 5, py + 6], [px + 5, py + 6]], color, 1.2);
  }
}

const SKIN = [['#c8324f', '#f5b13a', '#fff6e0'], ['#1f6f96', '#fff6e0', '#f07a3c']];

export function drawPlayer(g, kite, i, wag, s = 1) {
  const [a, b, c] = SKIN[i];
  g.save(); g.scale(s, s);
  if (kite === 'swallow') {
    tail(g, -14, 34, wag, b, 2);
    paper(g, [[40, 0], [2, -40], [-30, -44], [-10, -10], [-30, 0], [-10, 10], [-30, 44], [2, 40]], a);
    paper(g, [[40, 0], [12, -13], [-8, 0], [12, 13]], b);
  } else if (kite === 'rokkaku') {
    paper(g, [[40, 0], [20, -34], [-22, -34], [-40, 0], [-22, 34], [20, 34]], a);
    paper(g, [[40, 0], [20, -34], [8, -34], [8, 34], [20, 34]], b);
    g.beginPath(); g.arc(-12, 0, 12, 0, TAU); g.fillStyle = c; g.fill(); g.stroke();
  } else if (kite === 'dragon') {
    tail(g, -24, 74, wag, b, 5);
    paper(g, [[42, 0], [8, -36], [-4, -24], [-30, -30], [-22, 0], [-30, 30], [-4, 24], [8, 36]], a);
    paper(g, [[42, 0], [18, -20], [2, 0], [18, 20]], c);
    eyes(g, 6, 13, 5, 1);
  } else {
    tail(g, -30, 40, wag, b, 3);
    paper(g, [[42, 0], [0, -38], [-32, 0], [0, 38]], a);
    paper(g, [[42, 0], [14, -25], [0, 0], [14, 25]], b);
    paper(g, [[-32, 0], [-16, -19], [-10, 0], [-16, 19]], c);
    sticks(g, [40, 0], [-31, 0], [[0, -37], [18, 0], [0, 37]]);
  }
  // The nose is the thing to watch.
  paper(g, [[54, 0], [35, -11], [39, 0], [35, 11]], '#fffaf0', 2.6);
  g.restore();
}

export function drawRival(g, r, wag) {
  const dizzy = r.dizzy > 0 || r.mode === 'tired' || r.mode === 'spent' || r.hurt > 0;
  switch (r.kind) {
    case 'sparrow': {
      const c = ['#c98a4b', '#b8a04e', '#c4745a'][Math.floor((r.look || 0) * 3)];
      tail(g, -20, 24, wag, '#fff4dc', 2);
      paper(g, [[27, 0], [0, -24], [-20, 0], [0, 24]], c);
      paper(g, [[27, 0], [9, -16], [2, 0], [9, 16]], '#fff4dc', 1.6);
      eyes(g, 7, 8, 3.6, 0, dizzy);
      break;
    }
    case 'crane':
      paper(g, [[40, 0], [10, -9], [-6, -40], [-22, -34], [-14, -8], [-36, -7], [-36, 7], [-14, 8], [-22, 34], [-6, 40], [10, 9]], '#fbf6ea');
      paper(g, [[-6, -40], [-22, -34], [-17, -18]], INK, 1); paper(g, [[-6, 40], [-22, 34], [-17, 18]], INK, 1);
      paper(g, [[40, 0], [19, -7], [19, 7]], '#d8402f', 1.6);
      eyes(g, 11, 6.5, r.scared > 0 ? 5.6 : 3.8, 0, dizzy);
      break;
    case 'toad': {
      const f = 1 + (r.charge || 0) * 0.022 + (r.over > 0 ? Math.sin(wag * 5) * 0.05 : 0);
      g.save(); g.scale(f, f);
      paper(g, [[32, -8], [32, 8], [14, 34], [-18, 34], [-32, 12], [-32, -12], [-18, -34], [14, -34]], r.over > 0 ? '#d9b53a' : '#5f9a55');
      paper(g, [[32, -8], [32, 8], [18, 24], [18, -24]], '#e4dc9a', 1.6);
      eyes(g, 12, 19, 8, 0, dizzy);
      g.restore();
      break;
    }
    case 'hawk':
      paper(g, [[42, 0], [14, -12], [-16, -46], [-34, -44], [-12, -12], [-34, -9], [-26, 0], [-34, 9], [-12, 12], [-34, 44], [-16, 46], [14, 12]], '#a63a2c');
      paper(g, [[-16, -46], [-34, -44], [-20, -24]], '#f0b254', 1.4); paper(g, [[-16, 46], [-34, 44], [-20, 24]], '#f0b254', 1.4);
      paper(g, [[42, 0], [22, -8], [22, 8]], '#f0b254', 1.6);
      eyes(g, 14, 7.5, 5, 1, dizzy);
      break;
    case 'twin':
      paper(g, [[30, 0], [4, -26], [-24, -12], [-14, 0], [-24, 12], [4, 26]], r.mode === 'angry' ? '#d8402f' : r.lead ? '#7b5bb0' : '#a88bd4');
      g.beginPath(); g.arc(2, 0, 9, 0, TAU); g.fillStyle = '#fff4dc'; g.fill(); g.lineWidth = 1.6; g.stroke();
      g.beginPath(); g.arc(2, 0, 9, r.lead ? 1.57 : -1.57, r.lead ? 4.71 : 1.57); g.closePath(); g.fillStyle = INK; g.fill();
      if (dizzy) eyes(g, 14, 7, 3, 0, true);
      break;
    case 'magpie':
      paper(g, [[34, 0], [6, -11], [-8, -34], [-24, -28], [-14, -7], [-46, -5], [-46, 5], [-14, 7], [-24, 28], [-8, 34], [6, 11]], '#33415f');
      paper(g, [[-8, -34], [-24, -28], [-17, -13], [0, -18]], '#fffaf0', 1.4); paper(g, [[-8, 34], [-24, 28], [-17, 13], [0, 18]], '#fffaf0', 1.4);
      g.beginPath(); g.arc(-4, 0, 5 + (r.charge || 0) * 2.2, 0, TAU); g.fillStyle = '#ffe27a'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke();
      eyes(g, 14, 5.5, 3.8, 0, dizzy);
      break;
    case 'drum': {
      const k = r.mode === 'wind' ? 1 - Math.min(1, r.mt) * 0.18 : r.mode === 'beat' ? 1.08 : 1;
      g.save(); g.scale(k, k);
      tail(g, -60, 60, wag, '#d8402f', 4);
      paper(g, [[70, 0], [38, -58], [-38, -58], [-66, 0], [-38, 58], [38, 58]], '#8c2f45', 3);
      paper(g, [[70, 0], [38, -58], [24, -58], [24, 58], [38, 58]], '#f0b254', 2);
      g.beginPath(); g.arc(-10, 0, 31, 0, TAU); g.fillStyle = '#fbf0d6'; g.fill(); g.lineWidth = 3; g.stroke();
      g.beginPath(); g.arc(-10, 0, 13, 0, TAU); g.fillStyle = INK; g.fill();
      eyes(g, 36, 22, 9, 1, dizzy);
      g.restore();
      break;
    }
    case 'dragon':
      paper(g, [[62, -10], [62, 10], [30, 26], [26, 48], [2, 34], [-30, 50], [-24, 22], [-50, 14], [-50, -14], [-24, -22], [-30, -50], [2, -34], [26, -48], [30, -26]], '#c2372e', 3);
      paper(g, [[62, -10], [62, 10], [30, 16], [30, -16]], '#ffcf5a', 2);
      paper(g, [[0, -20], [16, 0], [0, 20], [-26, 0]], '#2f8a78', 2);
      eyes(g, 24, 17, 9.5, 1, dizzy);
      break;
  }
}

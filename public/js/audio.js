// All sound is made here: a humming line, thunder, paper, and a drum that follows the storm.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.next = 0; this.pos = 0; this.heat = 0; this.playing = false; }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const c = (this.ctx = new AC());
      this.out = c.createGain(); this.out.gain.value = this.on ? 0.6 : 0;
      const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination);
      const n = c.sampleRate * 2, b = (this.noise = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.hums = [0, 1].map((i) => {
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth'; o.frequency.value = i ? 147 : 110; f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 4; g.gain.value = 0;
        o.connect(f); f.connect(g); g.connect(this.out); o.start(); return { o, f, g };
      });
      const w = c.createBufferSource(); w.buffer = b; w.loop = true;
      this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 420; this.windF.Q.value = 0.8;
      this.windG = c.createGain(); this.windG.gain.value = 0; w.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.out); w.start();
    } catch { this.ctx = null; }
  }

  set(on) { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.6 : 0, this.ctx.currentTime, 0.03); }

  tone(f, t = 0.15, { type = 'triangle', v = 0.2, to = f, at = 0, a = 0.005 } = {}) {
    const c = this.ctx; if (!c || !this.on) return;
    const o = c.createOscillator(), g = c.createGain(), s = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t);
    g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0001, s + t);
    o.connect(g); g.connect(this.out); o.start(s); o.stop(s + t + 0.02);
  }
  hiss(t = 0.2, { f = 2000, to = f, q = 1, v = 0.2, at = 0, type = 'bandpass' } = {}) {
    const c = this.ctx; if (!c || !this.on) return;
    const n = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), s = c.currentTime + at;
    n.buffer = this.noise; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, s); l.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + t);
    g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t);
    n.connect(l); l.connect(g); g.connect(this.out); n.start(s, Math.random()); n.stop(s + t + 0.02);
  }

  /** Called every frame: the tight line hums, higher with more charge. */
  update(s, running) {
    const c = this.ctx; if (!c) return;
    const now = c.currentTime;
    this.hums.forEach((h, i) => {
      const p = s && s.players[i], live = running && p && p.dead <= 0 && s.state !== 'ready';
      const n = live ? p.charge : 0;
      h.g.gain.setTargetAtTime(live ? (p.hold ? 0.03 + n * 0.004 : 0.004) : 0, now, 0.03);
      h.o.frequency.setTargetAtTime((i ? 98 : 73.4) * 2 ** ((n + (p && p.over > 0 ? (1 - p.over / p.def.over) * 9 : 0)) / 9), now, 0.05);
      h.f.frequency.setTargetAtTime(live && p.hold ? 420 + n * 150 : 220, now, 0.05);
    });
    this.windG.gain.setTargetAtTime(running ? 0.035 + (s.gusts.some((g) => g.t > g.warn) ? 0.06 : 0) + (s.rains.length ? 0.025 : 0) : 0.015, now, 0.4);
    if (running && s.state === 'play') this.drums(s, now); else this.next = 0;
  }

  drums(s, now) {
    if (!this.next || this.next < now - 0.3) { this.next = now + 0.05; }
    const f = s.front, hot = Math.min(1, f.i / 9), step = 60 / (92 + Math.min(12, f.i) * 5 + (f.boss ? 10 : 0)) / 4;
    while (this.next < now + 0.12) {
      const b = this.pos++ % 16, at = Math.max(0, this.next - now);
      const low = [0, 7, 10].includes(b) || (f.boss && [3, 6, 13].includes(b)), hi = b % 4 === 2 || (hot > 0.3 && b % 4 === 3) || (hot > 0.6 && b % 2 === 1);
      if (low) this.tone(118, 0.24, { type: 'sine', v: 0.2, to: 56, at });
      if (hi) this.tone(330 + (b % 3) * 44, 0.07, { type: 'sine', v: 0.055, to: 270, at });
      if (b === 4 || b === 12) this.hiss(0.05, { f: 1700, v: 0.05, at, q: 2 });
      // a sparse plucked phrase over the drum
      const tune = [0, null, null, 7, null, 5, null, null, 3, null, 5, null, 7, null, null, 10], bar = Math.floor(this.pos / 16) % 4;
      if (tune[b] !== null && (bar % 2 === 0 || f.boss)) this.tone(146.8 * 2 ** ((tune[b] + [0, 0, -2, 3][bar]) / 12), 0.35, { type: 'triangle', v: 0.05, at });
      this.next += step;
    }
  }

  pull() { this.hiss(0.09, { f: 900, to: 2400, v: 0.12 }); this.tone(170, 0.08, { v: 0.07, to: 260 }); }
  slack() { this.hiss(0.1, { f: 1500, to: 500, v: 0.05 }); }
  charge(n) { this.tone(300 * 2 ** (n / 9), 0.12, { type: 'square', v: 0.045 }); this.hiss(0.05, { f: 5000, v: 0.05 }); }
  full() { [0, 0.12].forEach((at) => this.tone(620, 0.1, { type: 'square', v: 0.08, at })); }
  tick(hot) { this.tone(hot ? 1240 : 830, 0.05, { type: 'square', v: 0.07 }); }
  cut(k, n) { this.hiss(0.24, { f: 5200, to: 500, v: 0.32 }); this.tone(880, 0.12, { type: 'sawtooth', v: 0.11, to: 130 }); const f = 392 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17, 19][Math.min(8, k)] / 12); this.tone(f, 0.32, { v: 0.2, at: 0.03 }); this.tone(f * 1.5, 0.3, { v: 0.1 + n * 0.006, at: 0.08 }); }
  thunder(v = 0.5) { this.hiss(1.5, { f: 480, to: 50, v, type: 'lowpass' }); this.tone(74, 1.0, { type: 'sine', v: v * 0.6, to: 30 }); }
  clap() { this.thunder(0.7); this.hiss(0.3, { f: 3000, to: 300, v: 0.35 }); [0, 4, 7, 12].forEach((n, i) => this.tone(392 * 2 ** (n / 12), 0.3, { v: 0.14, at: i * 0.05 })); }
  lost() { this.hiss(0.5, { f: 3000, to: 160, v: 0.32 }); this.tone(300, 0.7, { type: 'sawtooth', v: 0.13, to: 55 }); }
  tie() { this.hiss(0.08, { f: 6000, v: 0.16 }); this.tone(520, 0.06, { type: 'square', v: 0.07 }); }
  catch() { this.tone(660, 0.09, { v: 0.16 }); this.tone(990, 0.14, { v: 0.16, at: 0.06 }); }
  life() { [0, 4, 7, 12].forEach((n, i) => this.tone(523 * 2 ** (n / 12), 0.2, { v: 0.15, at: i * 0.08 })); }
  warn() { this.tone(210, 0.3, { type: 'square', v: 0.05, to: 330 }); }
  aim() { this.tone(520, 0.4, { type: 'sawtooth', v: 0.05, to: 980 }); }
  dash() { this.hiss(0.4, { f: 700, to: 3500, v: 0.22 }); }
  beat() { this.tone(95, 0.5, { type: 'sine', v: 0.5, to: 38 }); this.hiss(0.1, { f: 400, v: 0.2 }); }
  fizz() { this.hiss(0.5, { f: 3500, to: 300, v: 0.15 }); }
  clear() { [0, 3, 7, 10, 12, 15].forEach((n, i) => this.tone(293.7 * 2 ** (n / 12), 0.35, { v: 0.14, at: i * 0.09 })); }
  click() { this.tone(500, 0.05, { v: 0.1 }); }
  over() { [7, 3, 0, -5].forEach((n, i) => this.tone(293.7 * 2 ** (n / 12), 0.5, { v: 0.14, at: i * 0.16 })); }
}

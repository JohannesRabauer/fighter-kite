// Everything that is data rather than behaviour: kites, parts, fronts, goals.

export const KITES = {
  patang:  { speed: 375, spin: 5.4, max: 9, over: 2.8, start: 3, lives: 3, range: 1 },
  swallow: { speed: 455, spin: 6.8, max: 6, over: 2.8, start: 2, lives: 3, range: 1, goal: 'runner' },
  rokkaku: { speed: 320, spin: 4.7, max: 9, over: 2.8, start: 5, lives: 3, range: 1, ties: true, goal: 'drum' },
  dragon:  { speed: 375, spin: 5.4, max: 9, over: 2.8, start: 3, lives: 2, range: 2, goal: 'dragon' },
};

// The sky a run is flown in. Each one bends a single rule for the whole run and has its own record.
export const STORMS = {
  thunder: {},
  fuse:  { goal: 'drum', cap: 6, clap: true },      // full at 6, and every full release is a thunderclap
  feast: { goal: 'giant', eat: true, clouds: 1, more: 2 },   // a win brings the loser's number instead of costing it
  whirl: { goal: 'clean', flip: true, gusts: 1 },   // the spin turns round after every pull
};
export const STORM_IDS = Object.keys(STORMS);
export const stormOpen = (id, done) => !STORMS[id].goal || done.has(STORMS[id].goal);
/** The daily run flies through a different storm each day. day = 20260131 */
export const dailyStorm = (day) => STORM_IDS[Math.round(Date.UTC(Math.floor(day / 1e4), Math.floor(day / 100) % 100 - 1, day % 100) / 864e5) % STORM_IDS.length];

// Parts are picked one of three after every front. Those with a goal must be unlocked first.
export const PARTS = {
  glass:    {},                    // win ties
  coil:     {},                    // lightning jumps further
  reel:     {},                    // faster pull
  sponge:   {},                    // clouds charge faster
  rubber:   {},                    // slack line leaks nothing
  knot:     {},                    // once per front a lost crossing only costs the charge
  rain:     {},                    // rain charges you
  jar:      { goal: 'full' },      // holds 12 instead of 9
  drum:     { goal: 'clap' },      // every discharge is a thunderclap
  net:      { goal: 'burst' },     // wide catching, catches give more charge
  feather:  { goal: 'chain3' },    // spins faster, steers sharper
  magnet:   { goal: 'hawk' },      // clouds drift towards you
  horn:     { goal: 'fuse' },      // thunderclaps reach much further
  bounty:   { goal: 'feast' },     // every cut costs one charge less
  vane:     { goal: 'whirl' },     // the nose always turns the short way to the next prey
};

// need: cuts to finish; alive: how many rivals at once; mix: who comes, in order of weight
export const FRONTS = [
  { id: 'drops',  need: 5,  alive: 2, mix: ['sparrow'], base: [0, 0], clouds: 2, sky: 0 },
  { id: 'crane',  need: 7,  alive: 4, mix: ['sparrow', 'crane'], intro: 'crane', base: [0, 2], clouds: 3, sky: 1 },
  { id: 'toad',   need: 9,  alive: 4, mix: ['sparrow', 'crane', 'toad', 'toad'], intro: 'toad', base: [1, 3], clouds: 3, gusts: 1, sky: 2 },
  { id: 'drum',   boss: 'drum', alive: 3, mix: ['sparrow'], base: [0, 2], clouds: 3, sky: 3 },
  { id: 'hawk',   need: 9,  alive: 4, mix: ['sparrow', 'crane', 'toad', 'hawk'], intro: 'hawk', base: [1, 4], clouds: 3, gusts: 1, sky: 4 },
  { id: 'twins',  need: 10, alive: 4, mix: ['sparrow', 'twin', 'twin', 'toad', 'hawk'], intro: 'twin', base: [1, 4], clouds: 3, rain: 1, sky: 5 },
  { id: 'magpie', need: 11, alive: 5, mix: ['sparrow', 'crane', 'magpie', 'hawk', 'twin'], intro: 'magpie', base: [2, 5], clouds: 3, bolts: 1, gusts: 1, sky: 6 },
  { id: 'dragon', boss: 'dragon', alive: 3, mix: ['sparrow', 'crane', 'magpie'], base: [1, 4], clouds: 4, bolts: 1, rain: 1, sky: 7 },
];

// After the dragon the storm goes on; each front bends one rule.
export const TWISTS = {
  flock:   { alive: 7, mix: ['sparrow', 'sparrow', 'crane'], base: [1, 5], clouds: 3 },
  hawks:   { alive: 4, mix: ['hawk', 'hawk', 'sparrow'], base: [2, 6], clouds: 4 },
  flood:   { alive: 5, mix: ['twin', 'toad', 'crane', 'sparrow'], base: [2, 6], clouds: 3, rain: 3 },
  bolts:   { alive: 4, mix: ['sparrow', 'hawk', 'crane', 'toad'], base: [2, 6], clouds: 1, bolts: 3 },
  thieves: { alive: 5, mix: ['magpie', 'magpie', 'sparrow', 'crane'], base: [1, 5], clouds: 4 },
  gale:    { alive: 4, mix: ['sparrow', 'crane', 'twin', 'hawk'], base: [2, 6], clouds: 3, gusts: 3 },
};
export const TWIST_IDS = Object.keys(TWISTS);

export const RIVALS = {
  sparrow: { speed: 135, turn: 3.0, size: 26, points: 10 },
  crane:   { speed: 190, turn: 2.6, size: 34, points: 20 },
  toad:    { speed: 150, turn: 2.4, size: 36, points: 25 },
  hawk:    { speed: 165, turn: 3.6, size: 34, points: 40 },
  twin:    { speed: 160, turn: 3.0, size: 27, points: 25 },
  magpie:  { speed: 235, turn: 4.0, size: 28, points: 35 },
  drum:    { speed: 130, turn: 2.0, size: 60, points: 100, hp: 3 },
  dragon:  { speed: 185, turn: 2.2, size: 54, points: 150, hp: 5 },
};

export const GOALS = [
  { id: 'chain3', part: 'feather' },
  { id: 'runner', kite: 'swallow' },
  { id: 'clap',   part: 'drum' },
  { id: 'full',   part: 'jar' },
  { id: 'drum',   kite: 'rokkaku' },
  { id: 'hawk',   part: 'magnet' },
  { id: 'burst',  part: 'net' },
  { id: 'giant' },
  { id: 'clean' },
  { id: 'dragon', kite: 'dragon' },
  { id: 'chain5' },
  { id: 'beyond' },
  { id: 'fuse',   part: 'horn' },
  { id: 'feast',  part: 'bounty' },
  { id: 'whirl',  part: 'vane' },
  { id: 'crown' },
];

export const partOpen = (id, done) => !PARTS[id].goal || done.has(PARTS[id].goal);
export const kiteOpen = (id, done) => !KITES[id].goal || done.has(KITES[id].goal);

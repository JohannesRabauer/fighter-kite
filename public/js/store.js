// Remembers things if the browser lets us, and plays on if not.
const KEY = 'fighter-kite';
let mem = {};
try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { mem = {}; }
if (typeof mem !== 'object' || Array.isArray(mem)) mem = {};
export const load = (k, d) => (k in mem && typeof mem[k] === typeof d ? mem[k] : d);
export function save(k, v) { mem[k] = v; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* blocked: keep it in memory */ } }

// Plate math for the plate calculator and the coach: barbells and an adjustable dumbbell handle.
// Plates load in pairs (one each side). Small odd sets like 5 / 2.5 / 1.5 can't be done biggest-first
// (3 lb a side is 1.5 + 1.5, not 2.5 + nothing), so this finds the best load exactly.

export const BAR_PLATES = [45, 35, 25, 10, 5, 2.5];
export const BARS = [['45', 'Barbell 45'], ['35', 'Light bar 35'], ['55', 'Hex bar 55'], ['60', 'Hex bar 60'], ['25', 'EZ bar 25'], ['15', 'EZ bar 15'], ['db', 'Dumbbell handle']];
// what each bar looks like in the calculator's picture
export const BAR_KIND = { 45: 'straight', 35: 'straight', 55: 'hex', 60: 'hex', 25: 'ez', 15: 'ez', db: 'db' };

// The bar an exercise is normally done with, so the calculator opens on it: dumbbell moves get the dumbbell handle,
// trap/hex bar lifts the hex bar, EZ-bar moves (and skull crushers / preacher curls) the EZ bar, everything else a
// 45 lb barbell. For hex and EZ the last weight you picked for that kind of bar is remembered.
export function barForExercise(id, name, eq, settings = {}) {
  const pick = settings.barPick || {};
  const s = `${id} ${name}`.toLowerCase();
  if (eq === 'dumbbell') return 'db';
  if (/\btrap[- ]?(bar|dl|shrug|carry|jump)|hex/.test(s)) return pick.hex || '55';
  if (/\bez\b|^ez-|skull|preacher/.test(s)) return pick.ez || '25';
  return '45';
}
// The adjustable dumbbell set: handle weight (weighed: 5.5 lb) and the plate sizes it takes.
// coach: the workout coach picks dumbbell weights this set can make. max: heaviest one dumbbell loads to (0 = no limit).
export const DB_DEFAULT = { w: 5.5, plates: [5, 2.5, 1.5], max: 0, coach: false };

export function dbSet(settings) {
  const d = (settings && settings.dbHandle) || {};
  const plates = Array.isArray(d.plates) ? d.plates.map(Number).filter((p) => p > 0 && p < 100) : [];
  return {
    w: Number(d.w) > 0 ? Number(d.w) : DB_DEFAULT.w,
    plates: plates.length ? [...new Set(plates)].sort((a, b) => b - a) : DB_DEFAULT.plates.slice(),
    max: Number(d.max) > 0 ? Number(d.max) : 0,
    coach: !!d.coach,
  };
}

const UNIT = 0.05;   // lb: fine enough for 1.25 lb and kg-converted plates
const toU = (lb) => Math.round(lb / UNIT);

// The plates for ONE side that get as close to `side` lb as possible without going over, using the fewest plates.
// Returns { plates (biggest first), left (lb short on this side) }.
export function loadSide(side, plates = BAR_PLATES) {
  const n = toU(side);
  const ps = [...new Set(plates)].filter((p) => p > 0).sort((a, b) => b - a);
  if (!(n > 0) || !ps.length) return { plates: [], left: Math.max(0, side) };
  const us = ps.map(toU);
  const best = new Int32Array(n + 1).fill(1e9);   // fewest plates to make exactly u units
  const via = new Int32Array(n + 1).fill(-1);
  best[0] = 0;
  for (let u = 1; u <= n; u++) {
    for (let k = 0; k < us.length; k++) {
      const p = us[k];
      if (p <= u && best[u - p] + 1 < best[u]) { best[u] = best[u - p] + 1; via[u] = k; }
    }
  }
  let u = n;
  while (u > 0 && best[u] >= 1e9) u--;
  const out = [];
  for (let x = u; x > 0; x -= us[via[x]]) out.push(ps[via[x]]);
  out.sort((a, b) => b - a);
  return { plates: out, left: Math.round((n - u) * UNIT * 100) / 100 };
}

// Total on the bar -> plates each side, and how much of the total can't be made
export function platesFor(total, bar = 45, plates = BAR_PLATES) {
  const side = (total - bar) / 2;
  if (!(side > 0)) return { plates: [], leftover: 0 };
  const { plates: out, left } = loadSide(side, plates);
  return { plates: out, leftover: Math.round(left * 2 * 100) / 100 };
}

// Every total a bar/handle of `base` lb can be loaded to with these plates (in pairs), lightest first, up to cap
const ladders = new Map();
export function ladder(base, plates, cap) {
  const key = JSON.stringify([base, plates, cap]);
  if (ladders.has(key)) return ladders.get(key);
  const maxSide = Math.max(0, toU((cap - base) / 2));
  const can = new Uint8Array(maxSide + 1);
  can[0] = 1;
  const us = plates.map(toU).filter((p) => p > 0);
  for (let u = 1; u <= maxSide; u++) for (const p of us) if (p <= u && can[u - p]) { can[u] = 1; break; }
  const out = [];
  for (let u = 0; u <= maxSide; u++) if (can[u]) out.push(Math.round((base + 2 * u * UNIT) * 100) / 100);
  if (ladders.size > 50) ladders.clear();
  ladders.set(key, out);
  return out;
}
// Every weight the dumbbell set can make (one dumbbell), up to its max (or 120 lb)
export const dbWeights = (set) => ladder(set.w, set.plates, set.max > 0 ? set.max : 120);
// The closest loadable totals at or under / over a target
export function nearest(total, base, plates, cap = Math.max(total + 60, base + 10)) {
  const lad = ladder(base, plates, cap);
  let below = null; let above = null;
  for (const x of lad) { if (x <= total + 1e-9) below = x; else { above = x; break; } }
  return { below, above };
}

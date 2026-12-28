// Forgiving search shared by the exercise library (and the typo math the food search uses).
// It matches every typed word in any order and copes with:
//   typos and swapped letters ("tricpe", "extention"), doubled or missing letters ("dumbell", "dumbel"),
//   joined or split words ("pushups", "skullcrusher", "dumb bell"), plurals, hyphens,
//   and gym short forms (db, bb, kb, ez, ohp, rdl, sldl, bss, ghr, hspu, tgu ...).
// Words can also match an exercise's other names ("seated dumbbell skull crusher" -> Dumbbell Overhead
// Tricep Extension) and, more weakly, its muscles, equipment and category.

const STOP = new Set(['the', 'a', 'an', 'with', 'on', 'and', 'of', 'for', 'to', 'in', 'my', 'at', 'exercise', 'exercises']);
// short forms -> the words they stand for (applied to both what you type and the exercise names)
const SHORT = {
  db: 'dumbbell', dbs: 'dumbbell', bb: 'barbell', kb: 'kettlebell', kbs: 'kettlebell', bw: 'bodyweight', ez: 'ez',
  ohp: 'overhead press', rdl: 'romanian deadlift', rdls: 'romanian deadlift', sldl: 'stiff leg deadlift', dl: 'deadlift', dls: 'deadlift',
  bss: 'bulgarian split squat', rfess: 'rear foot elevated split squat', ghr: 'glute ham raise', hspu: 'handstand push up',
  tgu: 'turkish get up', cgbp: 'close grip bench press', sl: 'single leg', sa: 'single arm', trx: 'suspension',
  ups: 'up', pec: 'chest', pecs: 'chest', tri: 'tricep', tris: 'tricep', bi: 'bicep', bis: 'bicep', delt: 'shoulder', delts: 'shoulder',
  calves: 'calf', hammy: 'hamstring', hammies: 'hamstring', lats: 'lat', abdominal: 'ab', abdominals: 'ab', abs: 'ab',
  dumbells: 'dumbbell', dumbell: 'dumbbell', barbel: 'barbell', pushup: 'push up', pullup: 'pull up', chinup: 'chin up', situp: 'sit up',
  '1': 'one', '2': 'two', '3': 'three', '4': 'four',
};

export function stem(w) {
  if (w.length <= 3 || w.endsWith('ss') || w.endsWith('us')) return w;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('s')) return w.slice(0, -1);
  return w;
}
// "Push-ups (plyo)" -> ['push', 'up', 'plyo']
export function words(text, { stop = false } = {}) {
  const raw = String(text || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const out = [];
  for (const r of raw) {
    if (stop && STOP.has(r)) continue;
    const s = SHORT[r] || SHORT[stem(r)];
    if (s) out.push(...s.split(' ').map(stem));
    else out.push(stem(r));
  }
  return out;
}
// "dumbbell" -> "dumbel": doubled letters count as one, so "dumbell" and "dumbel" match it exactly
export const collapse = (w) => w.replace(/(.)\1+/g, '$1');

// Edit distance where swapping two neighbouring letters counts as one typo
export function osa(a, b) {
  const m = a.length; const n = b.length;
  if (!m) return n; if (!n) return m;
  let p2 = null; let p1 = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      cur[j] = v;
    }
    p2 = p1; p1 = cur;
  }
  return p1[n];
}
const allowFor = (len) => (len >= 8 ? 2 : len >= 4 ? 1 : 0);

// How far a typed word q is from a word t in the text (0 = exact, Infinity = no match).
// The word only has to match the START of t, so results show up while you're still typing.
export function wordCost(q, t) {
  if (q === t) return 0;
  if (t.startsWith(q)) return q.length >= 2 ? 0.1 : 0.4;
  const cq = collapse(q); const ct = collapse(t);
  if (cq === ct) return 0.15;
  if (cq.length >= 3 && ct.startsWith(cq)) return 0.25;
  const a = allowFor(cq.length);
  if (!a) return Infinity;
  let best = Infinity;
  const d0 = osa(cq, ct);
  if (d0 <= a) best = d0 * 0.9;
  for (let L = Math.max(1, cq.length - 1); L <= cq.length + 1 && L < ct.length; L++) {
    const d = osa(cq, ct.slice(0, L));
    if (d <= a) best = Math.min(best, d + 0.1);
  }
  return best;
}

// Build a searchable entry. name = the main name, alts = other names, keys = weaker keywords
// (muscles, equipment, category). Joined neighbours are added so "pushups" finds "Push-ups".
export function makeDoc(name, alts = [], keys = []) {
  const pack = (text) => { const w = words(text); const joined = []; for (let i = 0; i + 1 < w.length; i++) joined.push(w[i] + w[i + 1]); return [...new Set([...w, ...joined])]; };
  return { name: pack(name), alts: alts.filter(Boolean).map((a) => ({ text: a, w: pack(a) })), keys: [...new Set(keys.flatMap((k) => words(k)))], first: words(name)[0] || '' };
}

// A search prepared once per query: q.match(doc) -> null, or { cost, hits, via }
// hits = how many typed words matched; via = the other name that matched (to show "aka ...")
export function query(text) {
  const qw = words(text, { stop: true });
  const memo = new Map();
  const cost = (w, t) => { const k = w + '|' + t; let v = memo.get(k); if (v === undefined) { v = wordCost(w, t); memo.set(k, v); } return v; };
  const best = (w, list) => { let b = Infinity; for (const t of list) { const c = cost(w, t); if (c < b) { b = c; if (!c) break; } } return b; };
  return {
    words: qw,
    match(doc) {
      if (!qw.length) return { cost: 0, hits: 0, via: null };
      const n = qw.length;
      // per typed word: best cost in the name, in each other name, and in the keywords
      const nameC = qw.map((w) => best(w, doc.name));
      const keyC = qw.map((w) => best(w, doc.keys) + 0.5);
      // a typed word split in two ("dumb bell", "bench press" typed "bench pres") can match one word of the
      // name - only when the joined word matches cleanly (no typos), so it never swallows an unrelated word
      for (let i = 0; i + 1 < n; i++) {
        if (nameC[i] === Infinity || nameC[i + 1] === Infinity) {
          const c = best(qw[i] + qw[i + 1], doc.name);
          if (c <= 0.3) { nameC[i] = c; nameC[i + 1] = 0.05; }
        }
      }
      const score = (alt) => {
        let total = 0; let hits = 0;
        for (let i = 0; i < n; i++) {
          let c = Math.min(nameC[i], keyC[i]);
          if (alt) c = Math.min(c, best(qw[i], alt.w) + 0.15);
          if (c < Infinity) { total += c; hits++; }
        }
        return { cost: total, hits };
      };
      let out = { ...score(null), via: null };
      if (out.hits < n || out.cost > 0.3) {
        for (const a of doc.alts) {
          const s = score(a);
          if (s.hits > out.hits || (s.hits === out.hits && s.cost < out.cost - 1e-9)) out = { ...s, via: a.text };
        }
      }
      // the name starts with the first word you typed: show it first
      if (out.hits === n && doc.first && cost(qw[0], doc.first) <= 0.1) out.cost -= 0.2;
      return out.hits ? out : null;
    },
  };
}

// Rank a list. getDoc(item) -> doc. Returns { list, close } - close = nothing matched every word, so these
// are the best partial matches (at least half the words). bonus(item) -> number subtracted from the cost.
export function rank(items, getDoc, text, { bonus = () => 0, limit = 400 } = {}) {
  const q = query(text);
  if (!q.words.length) return { list: items.map((item) => ({ item, via: null })), close: false, words: [] };
  const n = q.words.length;
  const scored = [];
  for (const item of items) {
    const m = q.match(getDoc(item));
    if (m) scored.push({ item, via: m.via, hits: m.hits, cost: m.cost - bonus(item) });
  }
  let pool = scored.filter((x) => x.hits === n);
  let close = false;
  if (!pool.length && n > 1) {
    close = true;
    const need = Math.ceil(n / 2);
    pool = scored.filter((x) => x.hits >= need);
  }
  pool.sort((a, b) => b.hits - a.hits || a.cost - b.cost);
  return { list: pool.slice(0, limit), close, words: q.words };
}

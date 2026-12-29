// Weekly quests: three goals a week (Monday to Sunday), one each for food, the gym and recovery. Finishing two of
// the three builds the next piece of your city (art: tools/city_pieces.py; drawn in js/sky.js).
import { S, save, totals, targets, workoutOn } from './store.js';
import { dayKey, addDays, parseDay, esc } from './util.js';
import { nightMins } from './sleep.js';

export const NEED = 2;   // quests to finish for this week's piece
export const PIECES = [
  { id: 'wheel', name: 'Ferris wheel', where: 'on the waterfront' },
  { id: 'ferry', name: 'Night ferry', where: 'crossing the bay' },
  { id: 'blimp', name: 'Blimp', where: 'drifting over the city' },
  { id: 'lighthouse', name: 'Lighthouse', where: 'out in the water' },
  { id: 'crane', name: 'Tower crane', where: 'building across the bay' },
  { id: 'fireworks', name: 'Fireworks', where: 'over the skyline after dark' },
];

export const weekOf = (k = dayKey()) => addDays(k, -((parseDay(k).getDay() + 6) % 7));
const food = (k) => (S.days[k] && S.days[k].food) || [];
const liftsPerWeek = () => Math.max(2, Math.min(5, Object.keys((S.lift && S.lift.week) || {}).length || 3));

// top set (most weight, then reps) of each lift in a range of days
function tops(from, to) {
  const out = {};
  for (const w of S.workouts) {
    if (!w.end || w.date < from || w.date > to) continue;
    for (const e of w.ex) for (const s of e.sets) {
      if (!s.done) continue;
      const v = [Number(s.w) || 0, Number(s.r) || 0];
      const o = out[e.ex];
      if (!o || v[0] > o[0] || (v[0] === o[0] && v[1] > o[1])) out[e.ex] = v;
    }
  }
  return out;
}

// n = how many it takes; count(days, wk) = how many done so far this week
const POOL = {
  food: [
    { id: 'protein', n: 5, ico: 'plate', text: (n) => `Hit your protein goal on ${n} days`, count: (days) => days.filter((k) => food(k).length && totals(k).p >= targets(k).p * 0.95).length },
    { id: 'log', n: 7, ico: 'calendar', text: (n) => (n >= 7 ? 'Log food every day this week' : `Log food on ${n} days`), count: (days) => days.filter((k) => food(k).length).length },
    { id: 'cal', n: 5, ico: 'burger', text: (n) => `Eat 90%+ of your calories on ${n} days`, count: (days) => days.filter((k) => food(k).length && totals(k).cal >= targets(k).cal * 0.9).length },
  ],
  gym: [
    { id: 'lift', n: liftsPerWeek, ico: 'dumbbell', text: (n) => `Finish ${n} workouts`, count: (days) => days.reduce((a, k) => a + workoutOn(k).filter((w) => w.ex.some((e) => e.sets.some((s) => s.done))).length, 0) },
    {
      id: 'beat', n: 1, ico: 'trophy', text: () => 'Beat last week on any lift (more weight or more reps)',
      count: (days, wk) => {
        const last = tops(addDays(wk, -7), addDays(wk, -1));
        const now = tops(wk, days[days.length - 1] || wk);
        return Object.keys(now).some((id) => last[id] && (now[id][0] > last[id][0] || (now[id][0] === last[id][0] && now[id][1] > last[id][1]))) ? 1 : 0;
      },
    },
  ],
  rest: [
    { id: 'weigh', n: 4, ico: 'scale', text: (n) => `Weigh in on ${n} mornings`, count: (days) => days.filter((k) => S.weights[k] != null).length },
    { id: 'sleep', n: 4, ico: 'moon', text: (n) => `Sleep 8+ hours on ${n} nights`, count: (days) => days.filter((k) => { const s = S.sleep && S.sleep.log[k]; return s && s.bed && s.wake && nightMins(s) >= 480; }).length },
  ],
};

function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

// This week's three quests with progress. A week that started before quests existed asks for proportionally less.
export function weekQuests(wk = weekOf(), today = dayKey()) {
  const end = addDays(wk, 6);
  const from = S.questFrom && S.questFrom > wk ? S.questFrom : wk;
  const avail = Math.max(1, Math.round((parseDay(end) - parseDay(from)) / 86400000) + 1);
  const days = [];
  for (let k = from; k <= end && k <= today; k = addDays(k, 1)) days.push(k);
  const h = hash(wk);
  return Object.values(POOL).map((list, i) => {
    const q = list[(h >> (i * 3)) % list.length];
    const full = typeof q.n === 'function' ? q.n() : q.n;
    const n = full <= 1 ? 1 : Math.max(1, Math.min(avail, Math.ceil(full * avail / 7)));
    const have = Math.min(n, q.count(days, wk));
    return { id: q.id, ico: q.ico, text: q.text(n), n, have, done: have >= n };
  });
}

export const nextPiece = () => PIECES.find((p) => !S.city.pieces.includes(p.id)) || null;
export const pieceById = (id) => PIECES.find((p) => p.id === id);

// Award pieces earned this week or last week (if the app wasn't opened in time), and report quests finished since the
// last look. Returns { newly: [quest text], built: piece | null }.
export function checkQuests() {
  if (!S.city) S.city = { pieces: [], weeks: {}, seen: {} };
  const C = S.city;
  const wk = weekOf();
  let built = null;
  let changed = false;
  for (const w of [addDays(wk, -7), wk]) {
    if (C.weeks[w] || (S.questFrom && addDays(w, 6) < S.questFrom)) continue;
    const qs = weekQuests(w, w === wk ? dayKey() : addDays(w, 6));
    if (qs.filter((q) => q.done).length >= NEED) {
      const p = nextPiece();
      C.weeks[w] = p ? p.id : 'done';
      if (p) { C.pieces.push(p.id); built = p; }
      changed = true;
    }
  }
  const qs = weekQuests(wk);
  const seen = (C.seen && C.seen[wk]) || [];
  const newly = qs.filter((q) => q.done && !seen.includes(q.id));
  if (newly.length) { C.seen = { [wk]: [...seen, ...newly.map((q) => q.id)] }; changed = true; }
  if (changed) save();
  if (built) import('./sky.js').then((m) => m.applySky()).catch(() => {});   // show it in the city right away
  return { newly: newly.map((q) => q.text), built };
}

export function daysLeftText(today = dayKey()) {
  const left = 7 - ((parseDay(today).getDay() + 6) % 7);
  return left <= 1 ? 'last day' : `${left} days left`;
}
export const pieceImg = (id, size = 2, cls = '') => {
  if (id === 'fireworks') return `<i class="qp-fw ${cls}" style="--s:${size}" aria-hidden="true"></i>`;
  return `<img class="qp-img ${cls}" src="art/city/pc-${esc(id)}-golden.png" alt="" style="--s:${size}" loading="lazy">`;
};

// App state: one JSON blob in localStorage, mirrored to IndexedDB (see vault.js). Everything stays on the phone.
import { dayKey, addDays, uid, parseDay } from './util.js';
import { mirror } from './vault.js';
import { freezeStreak, FREEZE_EVERY, FREEZE_MAX } from './streak.js';
import { DEFAULT_TEMPLATES, EX_BY_ID } from './program.js';
import { FOOD_BY_ID } from './foods.js';
import { calcTargets, microTargets, SODIUM_TRAINING_EXTRA } from './calc.js';

// The app was renamed from Trenches to Macros; the storage key stays so existing data carries over.
const KEY = 'trenches:v1';
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

const LIFT_DAYS = [1, 2, 4, 5];
const LIFT_TIME = '15:45';  // right after school
const REM_TEXT = {
  fuel: 'Snack time: carbs + protein (sandwich, shake, fruit). Lifting today? This is your fuel. Log it.',
  gym: 'Gym right after school, or plan for 6-7 PM. Open today\'s workout.',
  dinner: 'Log dinner (and anything after the gym). Check your protein.',
};

export const DEFAULT_REMINDERS = () => [
  { id: 'weigh', kind: 'weigh', label: 'Weigh-in', msg: 'Step on the scale (after the bathroom, before eating) and log it.', time: '06:30', days: [...ALL_DAYS], on: true, prefer: 'before' },
  ...SLEEP_REMINDERS().slice(0, 1),
  { id: 'bfast', kind: 'meal', label: 'Log breakfast', msg: 'Big breakfast = big day. Log it in Macros.', time: '07:00', days: [...ALL_DAYS], on: true, prefer: 'before' },
  { id: 'lunch', kind: 'meal', label: 'Log lunch', msg: 'Log what you ate for lunch.', time: '12:30', days: [...ALL_DAYS], on: true, prefer: 'after' },
  { id: 'fuel', kind: 'meal', label: 'After-school fuel', msg: REM_TEXT.fuel, time: '15:15', days: [1, 2, 3, 4, 5], on: true, prefer: 'after' },
  // Lands with after-school fuel (one notification); its days follow the lift days in Control Panel
  { id: 'gym', kind: 'gym', label: 'Lift day', msg: REM_TEXT.gym, time: '15:15', days: [...LIFT_DAYS], on: true, prefer: 'after' },
  { id: 'dinner', kind: 'meal', label: 'Log dinner', msg: REM_TEXT.dinner, time: '20:00', days: [...ALL_DAYS], on: true, prefer: 'after' },
  { id: 'night', kind: 'check', label: 'Night check-in', msg: 'How close are you to your macros? Finish protein before bed.', time: '21:00', days: [...ALL_DAYS], on: true, prefer: 'before' },
  { id: 'read', kind: 'read', label: 'Reading time', msg: 'Grab your book - 20-30 minutes of reading before bed. Phone down.', time: '21:45', days: [...ALL_DAYS], on: true, prefer: 'before' },
  ...SLEEP_REMINDERS().slice(1),
  ...FOCUS_REMINDERS(),
];

// Weekend reminders: plan Saturday on Friday night, must-dos first thing, one block after lunch, Sunday check-in
export function FOCUS_REMINDERS() {
  return [
    { id: 'wkplan', kind: 'focus', label: 'Plan your Saturday', msg: 'List your must-dos for tomorrow and when your break starts. Takes a minute.', time: '20:30', days: [5], on: true, prefer: 'before' },
    { id: 'wkam', kind: 'focus', label: 'Must-dos first', msg: 'Knock out your first must-do before the phone. Then the day is yours.', time: '10:00', days: [0, 6], on: true, prefer: 'after' },
    { id: 'wkpm', kind: 'focus', label: 'After-lunch block', msg: 'After lunch is when the day slips. One 25-minute block, then your break.', time: '13:30', days: [0, 6], on: true, prefer: 'after' },
    { id: 'wkcheck', kind: 'focus', label: 'Weekend check-in', msg: 'How did the weekend go? Two quick taps in Macros.', time: '19:30', days: [0], on: true, prefer: 'before' },
  ];
}

// Sleep reminders follow your wake-up time and bedtime (rel + off minutes) instead of a fixed clock time
function SLEEP_REMINDERS() {
  return [
    { id: 'sleeplog', kind: 'sleep', label: 'Log your sleep', msg: 'How did you sleep? Log it in Macros - one tap.', rel: 'wake', off: 30, time: '06:30', days: [...ALL_DAYS], on: true, prefer: 'before' },
    { id: 'winddown', kind: 'sleep', label: 'Wind down', msg: 'Bed in 30 minutes. Screens off, lights low, set out tomorrow\'s stuff. Muscle gets built while you sleep.', rel: 'bed', off: -30, time: '22:00', days: [...ALL_DAYS], on: true, prefer: 'before' },
    { id: 'bedtime', kind: 'sleep', label: 'Bedtime', msg: 'Lights out. Tap "Going to bed" in Macros so it can track your sleep.', rel: 'bed', off: 0, time: '22:30', days: [...ALL_DAYS], on: true, prefer: 'before' },
  ];
}

function defaults() {
  return {
    v: 1,
    setupDone: false,
    created: Date.now(),
    profile: {
      name: '', position: 'DE/DT', sex: 'm', age: 17, heightIn: 74,
      startWeight: 230, goalWeight: 245, rate: 0.5, phase: 'off', startDate: dayKey(),
    },
    targets: { auto: true, cal: 3600, p: 230, c: 430, f: 100 },
    days: {},
    customFoods: [],
    foodCache: {},
    favs: [],
    recent: [],
    savedMeals: [],
    weights: {},
    templates: JSON.parse(JSON.stringify(DEFAULT_TEMPLATES)),
    customEx: [],
    workouts: [],
    activeId: null,
    schedule: {
      wake: '06:00', sleep: '22:30',
      busy: [
        { id: 'school', label: 'School', kind: 'school', days: [1, 2, 3, 4, 5], start: '07:45', end: '15:00' },
      ],
      dates: [], // dated exceptions: { id, label, kind: 'off' | 'early' | 'away', from, to, end? }
    },
    reminders: DEFAULT_REMINDERS(),
    sleep: { goal: 9, log: {}, bedAt: 0 },   // log is keyed by the morning you woke up: { bed, wake, q }
    water: { log: {}, sweat: {}, bottle: 16.9 },
    checkin: {},
    football: { tests: [], cond: [], game: { on: false, dow: 5, time: '19:00', skip: [], extra: [] }, benchW: 185 },   // combine tests, conditioning, game week
    warmups: {},                              // routines finished by day                              // morning check-ins by day: { energy 1-3, sore: [areas], pain, day }   // drinks by day [{ t, oz }], sweat checks by day { pre, post }
    measure: {},                             // body measurements by day: { waist, chest, arm, thigh, neck } in inches
    grocery: [],                             // your own extras: { id, name, qty, aisle, done }
    grocerySmart: null,                      // this week's smart list: { built, items: [{ id, qty, why }], focus, got }
    // focus & weekends: plans by day { tasks: [{ id, text, done }], breakAt }, finished blocks by day, the running
    // block, Sunday check-ins, and a private quit streak { label, start, best, urges, slips }
    focus: { plans: {}, blocks: {}, active: null, checkins: {}, quit: null, len: 25 },
    // lift plan: start time per weekday of a usual week (no entry = rest), changes for specific dates
    // (time, or null = rest that day), and how long before a lift the pre-lift fuel reminder goes off
    lift: { week: Object.fromEntries(LIFT_DAYS.map((d) => [d, LIFT_TIME])), dates: {}, pre: 75, wo: {} },
    notify: { method: 'none', topic: '', windowH: 48, sent: {}, lastSync: 0, until: 0 },
    settings: { theme: 'dusk', themeV: 4, readAdded: true, remV: 2, dayTargets: true, liftDays: [...LIFT_DAYS], sound: true, lastBackup: 0, restAuto: true, haptics: true, sky: { weather: true }, loc: null, sleepRem: true, focusRem: true, coach: true, trainGoal: 'muscle', groceryStore: 'wegmans' },
  };
}

// The saved data exactly as it was when the app opened (before any upgrade steps); used for restore points.
export let rawAtLoad = null;
export let S = load();

function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
  rawAtLoad = raw;
  if (raw) {
    try {
      return migrate(JSON.parse(raw));
    } catch (e) {
      // Never let a read problem turn into data loss: park the raw data under another key
      // (it is also still in the IndexedDB mirror) and start the app without overwriting it.
      console.warn('load failed', e);
      try { localStorage.setItem(`${KEY}:unreadable:${Date.now()}`, raw); } catch (e2) { /* ignore */ }
      rawAtLoad = null;
    }
  }
  return defaults();
}

// Run saved data from any older version through the same upgrade steps (for backups / restore points)
export function normalize(data) {
  return migrate(typeof data === 'string' ? JSON.parse(data) : JSON.parse(JSON.stringify(data)));
}

function migrate(s) {
  const d = defaults();
  // v1.45: on iPhones, checking off a set used to save the swipe-tick switch's value ("on") as its weight and reps.
  // A number box can't show "on", so those sets looked blank. Clear them so they read as empty, not as garbage.
  for (const w of s.workouts || []) for (const e of w.ex || []) for (const st of e.sets || []) {
    if (st.w === 'on') st.w = '';
    if (st.r === 'on') st.r = '';
  }
  // the app doesn't use a name anywhere - forget any that was saved
  if (s.profile && s.profile.name) s.profile.name = '';
  // v1.2: Island became the default scheme. Move anyone still on the old default over once;
  // a scheme picked on purpose (anything else) is left alone.
  if (s.settings && !s.settings.themeV) {
    if (!s.settings.theme || s.settings.theme === 'classic') s.settings.theme = 'island';
    s.settings.themeV = 2;
  }
  // v1.5: Meadow became the default. Anyone still on the previous default (Island) moves over once.
  if (s.settings && s.settings.themeV < 3) {
    if (!s.settings.theme || s.settings.theme === 'island') s.settings.theme = 'meadow';
    s.settings.themeV = 3;
  }
  // v1.9: Dusk City became the default. Anyone still on the previous default (Meadow) moves over once.
  if (s.settings && s.settings.themeV < 4) {
    if (!s.settings.theme || s.settings.theme === 'meadow') s.settings.theme = 'dusk';
    s.settings.themeV = 4;
  }
  // v1.3.1: add the nightly reading reminder once (if it's later deleted, it stays deleted)
  if (s.settings && Array.isArray(s.reminders) && !s.settings.readAdded) {
    if (!s.reminders.some((r) => r.id === 'read')) {
      const read = d.reminders.find((r) => r.id === 'read');
      const night = s.reminders.findIndex((r) => r.id === 'night');
      s.reminders.splice(night >= 0 ? night + 1 : s.reminders.length, 0, read);
    }
    s.settings.readAdded = true;
  }
  // v1.8: no practice - gym is right after school or 6-7 PM. Update reminders still on their old defaults
  // (anything already changed by hand is left alone).
  if (s.settings && Array.isArray(s.reminders) && !(s.settings.remV >= 2)) {
    const rem = (id) => s.reminders.find((r) => r.id === id);
    const fuel = rem('fuel');
    if (fuel && fuel.label === 'Pre-practice fuel') {
      fuel.label = 'After-school fuel';
      if (fuel.msg === 'Eat carbs + protein before practice/lift and log it.') fuel.msg = REM_TEXT.fuel;
    }
    const gym = rem('gym');
    if (gym && !gym.on && gym.time === '16:00' && gym.label === 'Gym time') {
      Object.assign(gym, { on: true, time: '15:15', label: 'Lift day', msg: REM_TEXT.gym, days: [...(s.settings.liftDays || LIFT_DAYS)] });
      // list it right under after-school fuel, since they go off together
      const at = s.reminders.indexOf(fuel);
      if (at >= 0) { s.reminders.splice(s.reminders.indexOf(gym), 1); s.reminders.splice(s.reminders.indexOf(fuel) + 1, 0, gym); }
    }
    const dinner = rem('dinner');
    if (dinner && dinner.time === '19:00') {
      dinner.time = '20:00';
      if (dinner.msg === 'Log dinner and check your protein.') dinner.msg = REM_TEXT.dinner;
    }
    s.settings.remV = 2;
  }
  // v1.14: add the sleep reminders once (log your sleep after waking, wind down + bedtime at night)
  if (s.settings && Array.isArray(s.reminders) && !s.settings.sleepRem) {
    const [log, ...night] = SLEEP_REMINDERS();
    if (!s.reminders.some((r) => r.id === log.id)) {
      const w = s.reminders.findIndex((r) => r.id === 'weigh');
      s.reminders.splice(w >= 0 ? w + 1 : 0, 0, log);
    }
    for (const r of night) if (!s.reminders.some((x) => x.id === r.id)) s.reminders.push(r);
    s.settings.sleepRem = true;
  }
  // v1.20: add the weekend reminders once
  if (s.settings && Array.isArray(s.reminders) && !s.settings.focusRem) {
    for (const r of FOCUS_REMINDERS()) if (!s.reminders.some((x) => x.id === r.id)) s.reminders.push(r);
    s.settings.focusRem = true;
  }
  // v1.26: the lift plan starts from the lift days picked in Control Panel
  if (!s.lift && s.settings) s.lift = { week: Object.fromEntries((s.settings.liftDays || LIFT_DAYS).map((x) => [x, LIFT_TIME])), dates: {}, pre: 75 };
  // Fill in any keys added in newer versions without touching user data
  for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
  if (!s.lift.week) s.lift.week = {};
  if (!s.lift.dates) s.lift.dates = {};
  if (!s.lift.wo) s.lift.wo = {};
  for (const k of Object.keys(d.profile)) if (s.profile[k] === undefined) s.profile[k] = d.profile[k];
  for (const k of Object.keys(d.settings)) if (s.settings[k] === undefined) s.settings[k] = d.settings[k];
  for (const k of Object.keys(d.notify)) if (s.notify[k] === undefined) s.notify[k] = d.notify[k];
  if (!s.schedule) s.schedule = d.schedule;
  if (!s.sleep.log) s.sleep.log = {};
  if (!Array.isArray(s.grocery)) s.grocery = [];
  if (!Array.isArray(s.schedule.dates)) s.schedule.dates = [];
  // v1.3: renamed to Macros - update the app name inside saved reminder text
  for (const r of s.reminders || []) if (typeof r.msg === 'string') r.msg = r.msg.replace(/\bTrenches\b/g, 'Macros');
  // weekend plans have no task limit now - update the Friday push if it still has the old default text
  const wkplan = (s.reminders || []).find((r) => r.id === 'wkplan');
  if (wkplan && wkplan.msg === 'Pick 1-3 must-dos for tomorrow and when your break starts. Takes a minute.') wkplan.msg = 'List your must-dos for tomorrow and when your break starts. Takes a minute.';
  // v1.47: streak freezes count from the day they shipped
  if (!s.freezeFrom) s.freezeFrom = dayKey();
  if (!s.city) s.city = { pieces: [], weeks: {}, seen: {} };
  if (!s.water) s.water = { log: {}, sweat: {}, bottle: 16.9 };
  if (!s.checkin) s.checkin = {};
  if (!s.football) s.football = { tests: [], cond: [], game: { on: s.profile && s.profile.phase === 'in', dow: 5, time: '19:00', skip: [], extra: [] }, benchW: 185 };
  if (!s.warmups) s.warmups = {};
  return s;
}

let saveTimer = null;
// The mirror is switched on after startup has checked it for anything newer (see app.js)
let mirrorOn = false;
export function enableMirror() { mirrorOn = true; }
export function save(now = false) {
  clearTimeout(saveTimer);
  const doSave = () => {
    S.savedAt = Date.now();
    const json = JSON.stringify(S);
    try {
      localStorage.setItem(KEY, json);
    } catch (e) {
      console.error('save failed', e);
      alert('Could not save - storage may be full. Export a backup from Settings.');
    }
    if (mirrorOn) mirror(json);
  };
  if (now) doSave(); else saveTimer = setTimeout(doSave, 150);
  // tell anyone listening that the data changed (cheer.js checks the calorie goal)
  if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new Event('macros:save'));
}
window.addEventListener('pagehide', () => save(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });

export function replaceState(next) {
  S = migrate(next);
  save(true);
}
export function resetState() {
  S = defaults();
  save(true);
}

// Add anything from `from` (a backup or restore point) that's missing here. Never removes or
// overwrites what's already on the phone - except on a fresh, not-yet-set-up phone, where the
// profile and settings come across too.
export function mergeInto(into, from) {
  const n = { food: 0, weights: 0, workouts: 0, other: 0 };
  if (!from || typeof from !== 'object') return n;
  const copy = (x) => JSON.parse(JSON.stringify(x));
  if (!into.setupDone && from.setupDone) {
    for (const k of ['profile', 'targets', 'schedule', 'reminders', 'notify', 'settings', 'templates']) if (from[k]) into[k] = copy(from[k]);
    into.setupDone = true;
    n.other++;
  }
  for (const [k, d] of Object.entries(from.days || {})) {
    const cur = into.days[k] || (into.days[k] = { food: [] });
    const have = new Set(cur.food.map((e) => e.id));
    for (const e of d.food || []) if (!have.has(e.id)) { cur.food.push(copy(e)); n.food++; }
  }
  for (const [k, v] of Object.entries(from.weights || {})) if (into.weights[k] == null) { into.weights[k] = v; n.weights++; }
  if (from.sleep && from.sleep.log) {
    into.sleep = into.sleep || { goal: 9, log: {}, bedAt: 0 };
    into.sleep.log = into.sleep.log || {};
    for (const [k, v] of Object.entries(from.sleep.log)) if (!into.sleep.log[k]) { into.sleep.log[k] = copy(v); n.other++; }
  }
  if (from.focus) {
    into.focus = into.focus || { plans: {}, blocks: {}, active: null, checkins: {}, quit: null, len: 25 };
    for (const part of ['plans', 'blocks', 'checkins']) {
      into.focus[part] = into.focus[part] || {};
      for (const [k, v] of Object.entries(from.focus[part] || {})) if (!into.focus[part][k]) { into.focus[part][k] = copy(v); n.other++; }
    }
    if (!into.focus.quit && from.focus.quit) into.focus.quit = copy(from.focus.quit);
    if (Array.isArray(from.focus.todo)) {   // this week's tasks
      into.focus.todo = into.focus.todo || [];
      const have = new Set(into.focus.todo.map((t) => t.id));
      for (const t of from.focus.todo) if (!have.has(t.id)) { into.focus.todo.push(copy(t)); n.other++; }
    }
  }
  if (from.lift && from.lift.dates) {
    into.lift = into.lift || { week: {}, dates: {}, pre: 75 };
    into.lift.dates = into.lift.dates || {};
    for (const [k, v] of Object.entries(from.lift.dates)) if (!(k in into.lift.dates)) { into.lift.dates[k] = v; n.other++; }
  }
  if (from.lift && from.lift.wo) {   // workouts pasted onto future days
    into.lift = into.lift || { week: {}, dates: {}, pre: 75 };
    into.lift.wo = into.lift.wo || {};
    for (const [k, v] of Object.entries(from.lift.wo)) if (!into.lift.wo[k]) { into.lift.wo[k] = copy(v); n.other++; }
  }
  for (const [k, v] of Object.entries(from.measure || {})) {
    into.measure = into.measure || {};
    if (!into.measure[k]) { into.measure[k] = copy(v); n.other++; }
  }
  const addById = (name, counter = 'other', keep = () => true) => {
    into[name] = into[name] || [];
    const have = new Set(into[name].map((x) => x.id));
    for (const x of from[name] || []) if (keep(x) && !have.has(x.id)) { into[name].push(copy(x)); n[counter]++; }
  };
  addById('workouts', 'workouts', (w) => !!w.end);
  addById('customFoods'); addById('savedMeals'); addById('customEx'); addById('templates'); addById('grocery');
  if (from.schedule && into.schedule) {
    into.schedule.dates = into.schedule.dates || [];
    const have = new Set(into.schedule.dates.map((d) => d.id));
    for (const d of from.schedule.dates || []) if (!have.has(d.id)) { into.schedule.dates.push(copy(d)); n.other++; }
  }
  for (const [k, v] of Object.entries(from.foodCache || {})) if (!into.foodCache[k]) into.foodCache[k] = v;
  into.favs = [...new Set([...(into.favs || []), ...(from.favs || [])])];
  into.recent = [...new Set([...(into.recent || []), ...(from.recent || [])])].slice(0, 60);
  return n;
}

export function summarize(s) {
  const days = Object.entries((s && s.days) || {}).filter(([, d]) => (d.food || []).length);
  return {
    food: days.reduce((a, [, d]) => a + d.food.length, 0),
    lastFoodDay: days.map(([k]) => k).sort().pop() || null,
    weights: Object.keys((s && s.weights) || {}).length,
    workouts: ((s && s.workouts) || []).filter((w) => w.end).length,
  };
}

// ---------- Food ----------
export function day(key = dayKey()) {
  if (!S.days[key]) S.days[key] = { food: [] };
  return S.days[key];
}
export function peekDay(key) {
  return S.days[key] || { food: [] };
}
export const hasMicros = (o) => o && [o.fib, o.na, o.pot].every((v) => typeof v === 'number' && Number.isFinite(v));
export function totals(key = dayKey()) {
  const t = { cal: 0, p: 0, c: 0, f: 0, fib: 0, na: 0, pot: 0, unknown: 0 };
  for (const e of peekDay(key).food) {
    t.cal += e.cal * e.qty; t.p += e.p * e.qty; t.c += e.c * e.qty; t.f += e.f * e.qty;
    // older entries, quick adds and custom foods may not have fiber/sodium/potassium
    let missing = false;
    for (const m of ['fib', 'na', 'pot']) {
      const v = e[m];
      if (typeof v === 'number' && Number.isFinite(v)) t[m] += v * e.qty; else missing = true;
    }
    if (missing) t.unknown++;
  }
  return t;
}
export function mealTotals(key, meal) {
  const t = { cal: 0, p: 0, c: 0, f: 0 };
  for (const e of peekDay(key).food) {
    if (e.meal !== meal) continue;
    t.cal += e.cal * e.qty; t.p += e.p * e.qty; t.c += e.c * e.qty; t.f += e.f * e.qty;
  }
  return t;
}

export function getFood(fid) {
  return FOOD_BY_ID[fid] || S.customFoods.find((f) => f.id === fid) || S.foodCache[fid] || null;
}

/** Log a food on a day. Returns the new entry's id (for Undo). */
export function addEntry(key, food, qty, meal) {
  const d = day(key);
  const micro = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const id = uid();
  d.food.push({
    id, fid: food.id, name: food.name, serving: food.serving,
    cal: food.cal, p: food.p, c: food.c, f: food.f,
    fib: micro(food.fib), na: micro(food.na), pot: micro(food.pot),
    qty, meal, t: Date.now(),
    ...(food.ico ? { ico: food.ico } : {}),   // the pixel icon the AI scanner picked (foodicons.js)
  });
  if (food.id) {
    if (!FOOD_BY_ID[food.id] && !S.customFoods.some((f) => f.id === food.id)) S.foodCache[food.id] = { ...food };
    S.recent = [food.id, ...S.recent.filter((x) => x !== food.id)].slice(0, 60);
  }
  save();
  return id;
}

export function recentFoods() {
  return S.recent.map(getFood).filter(Boolean);
}

// ---------- Weight ----------
export function weightEntries() {
  return Object.entries(S.weights).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
export function latestWeight() {
  const e = weightEntries();
  return e.length ? e[e.length - 1][1] : null;
}
// Average of entries in the last 7 days (smooths water-weight noise)
export function avgWeight(key = dayKey(), daysBack = 7) {
  const from = addDays(key, -(daysBack - 1));
  const vals = weightEntries().filter(([k]) => k >= from && k <= key).map(([, v]) => v);
  if (!vals.length) return latestWeight();
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}
export function currentWeight() {
  return avgWeight() || S.profile.startWeight;
}

// ---------- Targets ----------
// When you lift on a day, from the lift plan: a change made for that date wins (null = rest that day), otherwise the
// usual week. Returns 'HH:MM' or null.
// A workout pasted onto a future date (Gym > History calendar): that day's workout instead of the next program day
export const plannedWo = (key = dayKey()) => ((S.lift || {}).wo || {})[key] || null;
export function plannedLift(key = dayKey()) {
  const L = S.lift || {};
  if (L.dates && Object.prototype.hasOwnProperty.call(L.dates, key)) return L.dates[key] || null;
  return (L.week || {})[parseDay(key).getDay()] || null;
}

// Training day or rest day? A finished (or in-progress) workout always makes it a training day; otherwise a choice
// saved on a day by an older version wins, otherwise the lift plan decides.
// other features can make a day a training day (a game) or add calories to it (conditioning, a game)
export const trainHooks = [];
export const calExtras = [];
export function dayType(key = dayKey()) {
  if (S.workouts.some((w) => w.date === key)) return 'train';
  if (trainHooks.some((f) => f(key))) return 'train';
  const d = S.days[key];
  if (d && (d.dayType === 'train' || d.dayType === 'rest')) return d.dayType;
  return plannedLift(key) ? 'train' : 'rest';
}

// Calorie/macro targets for a day. The weekly total is the same as eating the average every day;
// with training/rest days on, training days get more (mostly carbs) and rest days get less.
export const DAY_SWING = 0.15; // gap between a training day and a rest day, as a share of the average
export function daySplit(avgCal) {
  const T = (S.settings.liftDays || []).length;
  if (!S.settings.dayTargets || T <= 0 || T >= 7) return null;
  const swing = avgCal * DAY_SWING;
  const r5 = (n) => Math.round(n / 5) * 5;
  return { up: r5((swing * (7 - T)) / 7), down: r5((swing * T) / 7), days: T };
}
export function targets(key = dayKey()) {
  const out = baseTargets(key);
  out.extras = [];
  for (const f of calExtras) {
    const e = f(key);
    if (!e || !(e.cal > 0)) continue;
    out.cal += e.cal;
    out.c += Math.round(e.cal / 4 / 5) * 5;   // extra work runs on carbs
    out.extras.push(e);
  }
  return out;
}
function baseTargets(key) {
  const base = S.targets.auto
    ? { ...calcTargets(S.profile, currentWeight()), auto: true }
    : { ...calcTargets(S.profile, currentWeight()), ...S.targets, auto: false };
  // a correction from your real weight trend ("Use it" on Weight / Today). Protein stays; fat stays at 25% of
  // the new calories; carbs take the rest - so a cut comes out of both, not just your training fuel.
  const adj = S.targets.auto ? Math.round(Number(S.targets.adj) || 0) : 0;
  if (adj) {
    base.cal += adj;
    base.f = Math.round((base.cal * 0.25) / 9 / 5) * 5;
    base.c = Math.max(0, Math.round((base.cal - base.p * 4 - base.f * 9) / 4 / 5) * 5);
  }
  const trainingDay = dayType(key) === 'train';
  const micro = microTargets(S.profile, trainingDay);
  if (!S.targets.auto) {
    if (S.targets.fib > 0) micro.fib = S.targets.fib;
    if (S.targets.pot > 0) micro.pot = S.targets.pot;
    if (S.targets.na > 0) micro.na = S.targets.na + (trainingDay ? SODIUM_TRAINING_EXTRA : 0);
  }
  const out = { ...base, ...micro, naExtra: trainingDay ? SODIUM_TRAINING_EXTRA : 0, avgCal: base.cal, avgC: base.c, dayType: null, dayDelta: 0 };
  const split = daySplit(base.cal);
  if (!split) return out;
  const type = dayType(key);
  const delta = type === 'train' ? split.up : -split.down;
  out.cal = base.cal + delta;
  out.c = Math.max(0, base.c + Math.round(delta / 4 / 5) * 5); // the difference is all carbs
  // after a weight-trend correction, no day (rest days included) drops below 12 kcal per lb while bulking
  if (adj < 0 && S.profile.goalWeight > S.profile.startWeight) {
    const floor = Math.round(currentWeight() * 12 / 10) * 10;
    if (out.cal < floor) { out.c += Math.round((floor - out.cal) / 4); out.cal = floor; out.atFloor = true; }
  }
  out.dayType = type;
  out.dayDelta = out.cal - base.cal;   // the real difference from a normal day (0 when a rest day sits at the minimum)
  return out;
}

// ---------- Exercises / workouts ----------
export function getEx(id) {
  return EX_BY_ID[id] || S.customEx.find((e) => e.id === id) || { id, name: id, cat: 'Other', type: 'weight', rest: 90, cues: [], why: '' };
}
export function allExercises() {
  return [...Object.values(EX_BY_ID), ...S.customEx];
}
export function activeWorkout() {
  return S.activeId ? S.workouts.find((w) => w.id === S.activeId) || null : null;
}
export function doneWorkouts() {
  return S.workouts.filter((w) => w.end).sort((a, b) => b.start - a.start);
}
// Last completed sets for an exercise (excluding a given workout). `before` = only sessions that started earlier,
// so a workout logged for a past day compares with what came before that day, not after.
export function lastSetsFor(exId, excludeId, before = Infinity) {
  for (const w of doneWorkouts()) {
    if (w.id === excludeId || w.start >= before) continue;
    const e = w.ex.find((x) => x.ex === exId);
    if (e && e.sets.some((s) => s.done)) return { date: w.date, sets: e.sets.filter((s) => s.done) };
  }
  return null;
}
export function nextTemplate() {
  const last = doneWorkouts().find((w) => w.tid && S.templates.some((t) => t.id === w.tid));
  const main = S.templates.filter((t) => !/^bonus/i.test(t.name));
  const list = main.length ? main : S.templates;
  if (!list.length) return null;
  if (!last) return list[0];
  const i = list.findIndex((t) => t.id === last.tid);
  return list[(i + 1) % list.length] || list[0];
}
export function workoutOn(key) {
  return S.workouts.filter((w) => w.date === key && w.end);
}

// ---------- Streak ----------
// Consecutive days (ending today or yesterday) with food logged
// Food streak with freezes - the rule lives in streak.js
export { FREEZE_EVERY, FREEZE_MAX };
export function streakInfo(today = dayKey()) {
  let first = null;
  for (const k in S.days) if (k <= today && S.days[k].food && S.days[k].food.length && (!first || k < first)) first = k;
  const floor = addDays(today, -730);
  return freezeStreak((k) => peekDay(k).food.length > 0, first && first < floor ? floor : first, today, S.freezeFrom || today);
}
export function streak() { return streakInfo().n; }

export function daysSinceStart() {
  const s = parseDay(S.profile.startDate || dayKey());
  return Math.max(0, Math.round((parseDay(dayKey()) - s) / 86400000));
}

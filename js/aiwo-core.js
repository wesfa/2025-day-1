// AI workout builder: the parts that don't touch the screen (so they can be tested on their own).
//  - which exercises your gear allows
//  - how recovered each muscle is (hard sets in the last 48 hours, sets this week, when it was last worked)
//  - the text Claude gets, and a cleanup of its answer so only real exercises from the library get through
import { MUSCLES } from './exlib.js';

// [key, label, exercise equipment types it unlocks]. Bodyweight and "other" moves are always offered; Claude is
// told the exact gear list, so it leaves out moves that need something missing (a sled, a pull-up bar, a box).
export const GEAR = [
  ['barbell', 'Barbell + plates', ['barbell']],
  ['rack', 'Squat rack', []],
  ['bench', 'Bench', []],
  ['dumbbell', 'Dumbbells', ['dumbbell']],
  ['kettlebell', 'Kettlebells', ['kettlebell']],
  ['cable', 'Cable machine', ['cable']],
  ['machine', 'Weight machines', ['machine']],
  ['band', 'Bands', ['band']],
  ['pullup', 'Pull-up bar', []],
  ['box', 'Plyo box', []],
  ['sled', 'Sled', []],
  ['medball', 'Med ball', []],
  ['rings', 'Rings / TRX', []],
  ['neck', 'Neck harness', []],
  ['abwheel', 'Ab wheel', []],
  ['bosu', 'BOSU / stability ball', ['balance']],
];
export const GEAR_LABEL = Object.fromEntries(GEAR.map(([k, l]) => [k, l]));
export const TIMES = [30, 45, 60, 75, 90];
// Lifting-session categories only: sports, stretching and rehab aren't offered
const SKIP_CATS = new Set(['Cardio', 'Mobility', 'PT & Rehab']);

// Hard sets a week each muscle is aiming for (big movers more, small ones less)
const BIG = new Set(['chest', 'lats', 'upperback', 'quads', 'hams', 'glutes', 'delts']);
export const weeklyAim = (m) => (BIG.has(m) ? 12 : m === 'neck' || m === 'forearms' ? 6 : 8);
export const RECOVER_H = 48;       // hard work on a muscle this recently: it's still recovering
const RECOVER_SETS = 3;            // ...if it got at least this many sets

// The exercises Claude may pick from, for this gear
export function candidates(gear, exercises, metaFor) {
  const eqs = new Set(['body', 'other']);
  for (const [k, , types] of GEAR) if (gear.includes(k)) types.forEach((t) => eqs.add(t));
  const out = [];
  for (const e of exercises) {
    if (SKIP_CATS.has(e.cat)) continue;
    const meta = metaFor(e.id);
    if (meta) {
      if (meta.stretch || !eqs.has(meta.eq)) continue;
      out.push({ id: e.id, name: e.name, m: meta.m, s: meta.s || [], eq: meta.eq });
    } else if (e.muscle) {   // your own exercises
      out.push({ id: e.id, name: e.name, m: [e.muscle], s: [], eq: 'custom' });
    }
  }
  return out;
}

// Per muscle: sets in the last 7 days and the last 48 hours (a main mover counts 1 a set, a helper ½; cardio and
// warm-ups half that), hours since it last got real work, and whether it's still recovering.
export function muscleStatus(workouts, now, metaFor) {
  const st = Object.fromEntries(Object.keys(MUSCLES).map((k) => [k, { week: 0, recent: 0, lastAt: 0 }]));
  for (const w of workouts) {
    if (!w.end) continue;
    const h = (now - w.end) / 3.6e6;
    if (h < 0 || h > 7 * 24) continue;
    const got = {};
    for (const e of w.ex) {
      const meta = metaFor(e.ex);
      if (!meta || meta.stretch) continue;
      const n = e.sets.filter((x) => x.done).length;
      if (!n) continue;
      const k = meta.cardio || meta.warm ? 0.5 : 1;
      for (const m of meta.m) got[m] = (got[m] || 0) + n * k;
      for (const m of meta.s || []) got[m] = (got[m] || 0) + n * k * 0.5;
    }
    for (const [m, v] of Object.entries(got)) {
      const x = st[m]; if (!x) continue;
      x.week += v;
      if (h <= RECOVER_H) x.recent += v;
      if (v >= 1 && w.end > x.lastAt) x.lastAt = w.end;
    }
  }
  for (const [m, x] of Object.entries(st)) {
    x.week = Math.round(x.week * 2) / 2; x.recent = Math.round(x.recent * 2) / 2;
    x.hours = x.lastAt ? Math.round((now - x.lastAt) / 3.6e6) : null;
    x.recovering = x.recent >= RECOVER_SETS;
    x.aim = weeklyAim(m);
    x.behind = !x.recovering && x.week < x.aim * 0.6;
  }
  return st;
}

// The short "what it's based on" lines shown before you ask (the same facts Claude gets)
export function basis(status, ranks, tiers) {
  const name = (m) => MUSCLES[m].name;
  const ranked = Object.keys(MUSCLES).filter((m) => ranks[m]).sort((a, b) => ranks[a].score - ranks[b].score);
  const unranked = Object.keys(MUSCLES).filter((m) => !ranks[m]);
  const recovering = Object.keys(MUSCLES).filter((m) => status[m].recovering).sort((a, b) => status[a].hours - status[b].hours);
  const behind = Object.keys(MUSCLES).filter((m) => status[m].behind).sort((a, b) => status[a].week / status[a].aim - status[b].week / status[b].aim);
  return {
    weakest: ranked.slice(0, 3).map((m) => `${name(m)} (${ranks[m].rank.name})`),
    unranked: unranked.map(name),
    recovering: [...new Set(recovering.map((m) => status[m].hours))].map((h) => `${recovering.filter((m) => status[m].hours === h).map(name).join(', ')} (${h} h ago)`),
    behind: behind.slice(0, 5).map((m) => `${name(m)} ${status[m].week}/${status[m].aim}`),
    tiers: tiers.map((t) => t.name),
    sore: Object.keys(MUSCLES).filter((m) => status[m].sore).map(name),
  };
}

const ago = (h) => (h == null ? 'not in the last week' : h < 36 ? `${h} h ago` : `${Math.round(h / 24)} days ago`);

// What Claude reads: the exercise list for this gear, then the lifter, the session and every muscle's status
export function requestText({ list, status, ranks, tiers, gear, dbMax, minutes, note, lifter, when, avoid }) {
  const nm = (ms) => ms.map((m) => (MUSCLES[m] ? MUSCLES[m].name.toLowerCase() : m)).join(', ');
  const lib = list.map((e) => `${e.id} | ${e.name} | ${nm(e.m)}${e.s.length ? ` | helpers: ${nm(e.s)}` : ''}`).join('\n');
  const gearTxt = gear.map((k) => (k === 'dumbbell' && dbMax ? `Dumbbells (heaviest ${dbMax} lb each)` : GEAR_LABEL[k])).filter(Boolean);
  const rows = Object.keys(MUSCLES).map((m) => {
    const x = status[m]; const r = ranks[m];
    const state = x.sore ? 'SORE TODAY (the lifter said so this morning - do not load it)' : x.recovering ? `RECOVERING (${x.recent} sets in the last 48 h)` : x.behind ? 'ready, behind on sets' : 'ready';
    return `- ${MUSCLES[m].name}: ${r ? r.rank.name : 'no ranked lift yet'} · ${x.week}/${x.aim} sets this week · last worked ${ago(x.hours)} · ${state}`;
  }).join('\n');
  return [
    `<exercise_library>\nid | name | main muscles | helpers\n${lib}\n</exercise_library>`,
    `<lifter>\n${lifter}\n</lifter>`,
    `<session>\nNow: ${when}\nTime available: ${minutes} minutes, warm-up included\nGear: ${gearTxt.length ? gearTxt.join(', ') : 'none'} (bodyweight moves always work; moves that need gear not on this list are out)\nNote from the lifter: ${note ? `"${note}"` : 'none'}${avoid && avoid.length ? `\nThe lifter asked for a different workout than last time, which used: ${avoid.join(', ')}. Pick different exercises where a good alternative exists.` : ''}\n</session>`,
    `<muscles>\nRank tiers, lowest to highest: ${tiers.map((t) => t.name).join(', ')}. Each muscle's rank comes from the lifter's best lift that works it.\n${rows}\n</muscles>`,
  ].join('\n\n');
}

export const SYSTEM = `You build one strength-training session at a time for a high school football defensive lineman who is trying to gain muscle. The app logs the workout and coaches each set, so every exercise must come from the exercise library you're given, by its exact id.

How to choose:
1. Recovery first. A muscle marked RECOVERING had hard work in the last 48 hours: give it no direct work today (light helper work from another lift is fine). Muscles grow while they recover, and training each one about twice a week, roughly 2-3 days apart, beats hammering it again before it has recovered.
2. Then what's lacking. Among muscles that are ready, put first the ones furthest behind on this week's sets and the ones with the lowest rank or no ranked lift yet. Weak or untested muscles get a main lift, not just a finisher.
3. Fit the time. Count about 3 minutes per working set for big lifts and 2 minutes for smaller ones, rest included, plus 5-8 minutes of warm-up sets. Use as many exercises as the time and the muscles need - often 4-5 for 45 minutes, 6-8 for 90 - never padding to a fixed number.
4. Order: explosive or jumping moves first, then the big multi-joint lifts, then single-joint accessories, with core, neck and grip last.
5. Use only gear on the lifter's list. If a move needs a bench, rack, bar, box or anything else not listed, leave it out.
6. Keep it safe for a 17-year-old: target RPE 6-9 (leave 1-4 reps in the tank, no max-out singles), 3-6 reps for power moves, 5-15 for the rest. Respect anything in the lifter's note about soreness, pain or a schedule (a game or hard practice tomorrow means fewer sets and nothing that wrecks the legs).

Write for a teenager in plain words: name is 2-4 words (like "Back + Hamstrings"), summary is one or two short sentences saying which muscles it targets and why (recovery and what's lacking), each why is a short phrase, and left_out says in one short sentence which muscles you skipped because they're recovering (empty if none). reps is a short string like "6-8", "10/leg" or "20 sec". rest_sec is the rest between sets.`;

export const SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    summary: { type: 'string' },
    minutes: { type: 'integer' },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          sets: { type: 'integer' },
          reps: { type: 'string' },
          rpe: { type: 'integer' },
          rest_sec: { type: 'integer' },
          why: { type: 'string' },
        },
        required: ['id', 'sets', 'reps', 'rpe', 'rest_sec', 'why'],
        additionalProperties: false,
      },
    },
    left_out: { type: 'string' },
  },
  required: ['name', 'summary', 'minutes', 'exercises', 'left_out'],
  additionalProperties: false,
};

const clamp = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const short = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// Claude's answer -> a plan the app can run. Unknown ids and repeats are dropped; numbers are kept sensible.
export function cleanPlan(raw, list) {
  const byId = new Map(list.map((e) => [e.id, e]));
  const seen = new Set(); let dropped = 0;
  const items = [];
  for (const x of (raw && raw.exercises) || []) {
    const e = byId.get(String(x.id || '').trim());
    if (!e || seen.has(e.id)) { dropped++; continue; }
    seen.add(e.id);
    items.push({ ex: e.id, sets: clamp(x.sets, 1, 8, 3), reps: short(x.reps, 16) || '8-10', rpe: clamp(x.rpe, 5, 9, 8), rest: clamp(x.rest_sec, 30, 300, 90), why: short(x.why, 90) });
  }
  return {
    name: short(raw && raw.name, 40) || 'AI workout',
    summary: short(raw && raw.summary, 280),
    leftOut: short(raw && raw.left_out, 200),
    minutes: clamp(raw && raw.minutes, 10, 150, 0),
    items: items.slice(0, 12),
    dropped,
  };
}

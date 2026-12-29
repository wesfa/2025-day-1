// Run with: node --test   (Node 22+, no install needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES } from '../js/program.js';
import { EX_META } from '../js/exlib.js';
import { candidates, muscleStatus, cleanPlan, requestText, basis, SYSTEM } from '../js/aiwo-core.js';

const metaFor = (id) => EX_META[id] || null;
const H = 3.6e6;
const NOW = Date.UTC(2026, 11, 29, 16, 0);
const done = (n) => Array.from({ length: n }, () => ({ w: '135', r: '5', done: true }));

test('gear decides which exercises Claude may pick', () => {
  const none = candidates([], EXERCISES, metaFor);
  assert.ok(none.length > 50, 'bodyweight moves are always there');
  for (const e of none) assert.ok(['body', 'other'].includes(e.eq), `${e.name} needs ${e.eq}`);
  assert.ok(!none.some((e) => e.id === 'back-squat'));
  const gym = candidates(['barbell', 'rack', 'bench', 'dumbbell'], EXERCISES, metaFor);
  assert.ok(gym.some((e) => e.id === 'back-squat'));
  assert.ok(!gym.some((e) => e.eq === 'cable' || e.eq === 'machine'));
  // no sports, stretches or rehab in a lifting session
  const cats = new Set(gym.map((e) => EXERCISES.find((x) => x.id === e.id).cat));
  for (const c of ['Cardio', 'Mobility', 'PT & Rehab']) assert.ok(!cats.has(c), c);
});

test('a muscle trained hard in the last 48 hours is recovering; one trained days ago is ready', () => {
  const ws = [
    { end: NOW - 20 * H, ex: [{ ex: 'back-squat', sets: done(5) }] },
    { end: NOW - 96 * H, ex: [{ ex: 'bench', sets: done(4) }] },
    { end: NOW - 10 * 24 * H, ex: [{ ex: 'bench', sets: done(9) }] },   // too old to count
    { end: null, ex: [{ ex: 'bench', sets: done(3) }] },                // not finished
  ];
  const st = muscleStatus(ws, NOW, metaFor);
  assert.equal(st.quads.recovering, true);
  assert.equal(st.quads.recent, 5);
  assert.equal(st.quads.hours, 20);
  assert.equal(st.chest.recovering, false);
  assert.equal(st.chest.week, 4);
  assert.equal(st.chest.hours, 96);
  assert.equal(st.chest.behind, true, '4 of 12 sets this week');
  assert.equal(st.lats.week, 0);
  assert.equal(st.lats.hours, null);
});

test('Claude gets the library, the gear and every muscle status, and the plan comes back clean', () => {
  const list = candidates(['barbell', 'rack', 'bench'], EXERCISES, metaFor);
  const st = muscleStatus([{ end: NOW - 20 * H, ex: [{ ex: 'back-squat', sets: done(5) }] }], NOW, metaFor);
  const ranks = { quads: { score: 3.5, rank: { name: 'Gold II' } }, chest: { score: 2.2, rank: { name: 'Silver I' } } };
  const tiers = [{ name: 'Iron' }, { name: 'Bronze' }, { name: 'Silver' }, { name: 'Gold' }];
  const txt = requestText({ list, status: st, ranks, tiers, gear: ['barbell', 'rack', 'bench'], minutes: 45, note: 'knee sore', lifter: '17-year-old lineman', when: 'Tuesday 4:00 PM', avoid: [] });
  assert.match(txt, /back-squat \| Back Squat/);
  assert.match(txt, /Quads: Gold II .* RECOVERING \(5 sets in the last 48 h\)/);
  assert.match(txt, /Chest: Silver I .*ready, behind on sets/);
  assert.match(txt, /Time available: 45 minutes/);
  assert.match(txt, /"knee sore"/);
  assert.match(SYSTEM, /RECOVERING/);
  const b = basis(st, ranks, tiers);
  assert.deepEqual(b.recovering, ['Glutes, Quads (20 h ago)'], 'squats: quads and glutes both rest, on one line');
  assert.equal(b.weakest[0], 'Chest (Silver I)');

  const plan = cleanPlan({
    name: 'Chest + Back', summary: 'Legs are recovering.', minutes: 45, left_out: 'Quads and glutes: trained yesterday.',
    exercises: [
      { id: 'bench', sets: 20, reps: '6-8', rpe: 10, rest_sec: 150, why: 'chest is behind' },
      { id: 'bench', sets: 3, reps: '8', rpe: 8, rest_sec: 90, why: 'repeat' },
      { id: 'not-a-lift', sets: 3, reps: '8', rpe: 8, rest_sec: 90, why: '' },
      { id: 'db-curl', sets: 3, reps: '10', rpe: 8, rest_sec: 60, why: 'no dumbbells listed' },
      { id: 'bb-row', sets: 4, reps: '', rpe: 8, rest_sec: 5, why: 'lats' },
    ],
  }, list);
  assert.deepEqual(plan.items.map((x) => x.ex), ['bench', 'bb-row']);
  assert.equal(plan.items[0].sets, 8);
  assert.equal(plan.items[0].rpe, 9, 'never above RPE 9');
  assert.equal(plan.items[1].reps, '8-10');
  assert.equal(plan.items[1].rest, 30);
  assert.equal(plan.dropped, 3);
  assert.equal(plan.leftOut, 'Quads and glutes: trained yesterday.');
});

// Forgiving exercise search, the dumbbell plate math and the coach's dumbbell steps.
// Run: node --test tests/search.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, wordCost, words, osa } from '../js/search.js';
import { EXERCISES } from '../js/program.js';
import { exSearchDoc, EX_META } from '../js/exlib.js';
import { platesFor, loadSide, dbSet, dbWeights, ladder, nearest } from '../js/plates.js';

const top = (q, n = 3) => rank(EXERCISES, exSearchDoc, q).list.slice(0, n).map((x) => x.item.id);
const hasTop = (q, id, n = 3) => assert.ok(top(q, n).includes(id), `"${q}" -> ${top(q, n).join(', ')} (wanted ${id})`);

test('misspelled dumbbell still finds dumbbell exercises', () => {
  const r = rank(EXERCISES, exSearchDoc, 'dumbell');
  assert.ok(r.list.length > 30, `only ${r.list.length} results`);
  assert.ok(r.list.slice(0, 20).every((x) => /dumbbell/i.test(x.item.name) || EX_META[x.item.id].eq === 'dumbbell'));
  hasTop('dumbel bench', 'db-bench');
  hasTop('dumbbel curl', 'db-curl');
});

test('the exercises that were missing are there', () => {
  hasTop('incline push ups', 'incline-pushup', 1);
  hasTop('incline pushups', 'incline-pushup', 1);
  hasTop('dumbbell skull crushers', 'db-skull', 1);
  hasTop('db skullcrusher', 'db-skull', 1);
  assert.ok(EXERCISES.length >= 500, `${EXERCISES.length} exercises`);
});

test('other names find the exercise', () => {
  hasTop('dumbell seated skull crushers', 'oh-tri-ext', 2);
  hasTop('seated dumbbell tricep extension', 'oh-tri-ext', 2);
  hasTop('military press', 'ohp', 1);
  hasTop('hex bar deadlift', 'trap-dl', 1);
  hasTop('farmers walk', 'farmer', 1);
  hasTop('assault bike', 'air-bike', 1);
  hasTop('skull crusher', 'skull-crusher', 3);
  hasTop('rfess', 'bss', 1);
});

test('short forms, word order and joined words', () => {
  hasTop('ohp', 'ohp', 1);
  hasTop('rdl', 'rdl', 2);
  hasTop('db rdl', 'db-rdl', 1);
  hasTop('kb swing', 'kb-swing', 1);
  hasTop('bb row', 'bb-row', 1);
  hasTop('ez curl', 'ez-curl', 1);
  hasTop('curl hammer', 'hammer-curl', 1);
  hasTop('pullups', 'pullup', 2);
  hasTop('chinups', 'chinup', 1);
  hasTop('push-ups', 'std-pushup', 2);
  hasTop('overhead db triceps extension', 'oh-tri-ext', 1);
});

test('typos', () => {
  hasTop('tricpe pushdwon', 'pushdown', 2);
  hasTop('lat pulldwon', 'lat-pd', 1);
  hasTop('romainian deadlift', 'rdl', 1);
  hasTop('bulgarain split squat', 'bss', 1);
  hasTop('benchpress', 'bench', 2);
});

test('word helpers', () => {
  assert.deepEqual(words('Push-ups (plyo)'), ['push', 'up', 'plyo']);
  assert.deepEqual(words('DB press'), ['dumbbell', 'press']);
  assert.equal(osa('ab', 'ba'), 1);
  assert.ok(wordCost('dumbell', 'dumbbell') < 0.5);
  assert.equal(wordCost('xyz', 'dumbbell'), Infinity);
});

test('nothing matching every word falls back to close matches', () => {
  const r = rank(EXERCISES, exSearchDoc, 'dumbbell zzzzqq');
  assert.equal(r.close, true);
  assert.ok(r.list.length > 0);
  assert.equal(rank(EXERCISES, exSearchDoc, 'qqqqzzzz').list.length, 0);
});

test('dumbbell handle: 5 lb a side on a 5.5 lb handle is 15.5 lb', () => {
  const d = dbSet({});
  assert.equal(d.w, 5.5);
  assert.deepEqual(d.plates, [5, 2.5, 1.5]);
  assert.deepEqual(platesFor(15.5, d.w, d.plates), { plates: [5], leftover: 0 });
  // 3 lb a side needs 1.5 + 1.5 (biggest-first would get stuck at 2.5)
  assert.deepEqual(platesFor(11.5, d.w, d.plates).plates, [1.5, 1.5]);
  assert.deepEqual(platesFor(20.5, d.w, d.plates).plates, [5, 2.5]);
  // can't make 7.5 (needs 1 lb a side): closest are 5.5 and 8.5
  assert.ok(platesFor(7.5, d.w, d.plates).leftover > 0);
  assert.deepEqual(nearest(7.5, d.w, d.plates), { below: 5.5, above: 8.5 });
});

test('dumbbell ladder and barbell math', () => {
  const lad = dbWeights(dbSet({}));
  assert.deepEqual(lad.slice(0, 8), [5.5, 8.5, 10.5, 11.5, 13.5, 14.5, 15.5, 16.5]);
  assert.deepEqual(platesFor(225, 45).plates, [45, 45]);
  assert.deepEqual(platesFor(185, 45).plates, [45, 25]);
  assert.equal(platesFor(226, 45).leftover, 1);
  assert.deepEqual(loadSide(0), { plates: [], left: 0 });
  assert.deepEqual(ladder(45, [45, 25, 10, 5, 2.5], 60), [45, 50, 55, 60]);
  // edited set + cap
  const mine = dbSet({ dbHandle: { w: 4, plates: [2.5, 1.25], max: 14 } });
  assert.equal(mine.w, 4);
  assert.equal(Math.max(...dbWeights(mine)), 14);
});

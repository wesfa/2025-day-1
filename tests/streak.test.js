// Run with: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freezeStreak } from '../js/streak.js';

// days: string of 'x' (logged) and '.' (missed), one per day ending today
function run(days, { from = '2026-01-01' } = {}) {
  const start = new Date(2026, 5, 1);
  const keys = [...days].map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); });
  const logged = new Set(keys.filter((_, i) => days[i] === 'x'));
  return freezeStreak((k) => logged.has(k), keys[0], keys[keys.length - 1], from);
}

test('no freezes before 7 logged days: one miss ends the streak', () => {
  assert.equal(run('xxxxx.xx').n, 2);
});
test('7 logged days earn a freeze that covers the next miss', () => {
  const r = run('xxxxxxx.xx');
  assert.equal(r.n, 9);
  assert.equal(r.freezes, 0);
  assert.equal(r.frozen.length, 1);
});
test('freezes cap at 2 and two misses in a row use both', () => {
  const r = run('x'.repeat(21) + '..' + 'x');
  assert.equal(r.n, 22);
  assert.equal(r.freezes, 0);
  assert.equal(r.frozen.length, 2);
  assert.equal(run('x'.repeat(21) + '...' + 'x').n, 1, 'a third miss ends it');
});
test('today not logged yet keeps the streak', () => {
  assert.equal(run('xxxx.').n, 4);
});
test('misses before freezes shipped are not covered', () => {
  const r = run('xxxxxxx.xx', { from: '2027-01-01' });
  assert.equal(r.n, 2);
});
test('next freeze countdown', () => {
  assert.equal(run('xxxx').toNext, 3);
  assert.equal(run('xxxxxxx').toNext, 7);
});

// Run with: node --test   (Node 22+, no install needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES } from '../js/program.js';
import { EX_META } from '../js/exlib.js';
import { GUIDE } from '../js/exguide.js';
import { moveFor, buildMove } from '../js/exmoves.js';
import { prep, poseAt, drawFrame, Buf, C, AW } from '../js/exdraw.js';

const ALL = [...new Map(EXERCISES.map((e) => [e.id, e])).values()];
const codeOf = (id) => { const g = GUIDE[id]; return g && g[0] && g[0].length < 6 ? g[0] : null; };
const spec = (e, withCode = true) => buildMove(e, EX_META[e.id], withCode ? codeOf(e.id) : null);
const byName = (n) => ALL.find((e) => e.name === n);

test('every exercise gets a demo, with or without the guide loaded', () => {
  assert.ok(ALL.length > 500);
  for (const e of ALL) {
    for (const withCode of [true, false]) {
      const s = spec(e, withCode);
      assert.ok(s && s.keys.length, `${e.name} has no demo`);
      assert.ok(['side', 'front'].includes(s.view), `${e.name} view`);
    }
  }
});

test('names that used to land on the wrong movement', () => {
  const m = (n) => { const e = byName(n); assert.ok(e, n); const f = moveFor(e, EX_META[e.id], codeOf(e.id)); return f.m + (f.o.kind ? ':' + f.o.kind : ''); };
  assert.equal(m('Barbell Drag Curl'), 'curl:drag');
  assert.equal(m('Dragon Flag'), 'plank:dragon');
  assert.equal(m('Wall Sit'), 'wallsit');
  assert.equal(m('Dumbbell Split Squat'), 'lunge');
  assert.equal(m('Barbell Upright Row'), 'raise:upright');
  assert.equal(m('Behind the Neck Press'), 'ohp');
  assert.equal(m('Bear Crawl'), 'plank:crawl');
  assert.equal(m('Crab Walk'), 'plank:crab');
  assert.equal(m('Walking'), 'carry:walk');
  assert.equal(m('Jump Rope'), 'jumprope');
});

test('custom exercises fall back to a movement for their category', () => {
  const s = buildMove({ id: 'c-x', name: 'My Weird Press', cat: 'Upper Push' }, null, null);
  assert.ok(s && s.keys.length);
  const t = buildMove({ id: 'c-y', name: 'Zzz', cat: 'Cardio' }, null, null);
  assert.ok(t && t.keys.length);
});

test('every frame stays in the picture, and the worked muscles light up', () => {
  const buf = new Buf();
  for (const e of ALL) {
    const s = spec(e); prep(s);
    let lit = false;
    for (let t = 0; t < s.total; t += 80) {
      const { j } = poseAt(s, t);
      for (const p of [j.head, j.hip, ...j.kn, ...j.an, ...j.el, ...j.hd2, ...j.toe]) {
        assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), `${e.name}: a joint is NaN at ${t} ms`);
        assert.ok(p[0] > -2.5 && p[0] < AW + 1.5 && p[1] > -2.5, `${e.name}: a joint leaves the picture at ${t} ms (${p.map((v) => v.toFixed(1))})`);
      }
      drawFrame(buf, s, t);
      if (!lit && buf.d.some((c) => c === C.hot || c === C.hotFar)) lit = true;
    }
    if ((EX_META[e.id]?.m || []).length) assert.ok(lit, `${e.name}: the worked muscle never shows`);
  }
});

test('the loop wraps cleanly', () => {
  const s = spec(byName('Bench Press')); prep(s);
  const a = new Buf(), b = new Buf();
  drawFrame(a, s, 160); drawFrame(b, s, 160 + s.total);
  assert.deepEqual(a.d, b.d);
});

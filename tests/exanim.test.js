// Run with: node --test   (Node 22+, no install needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES } from '../js/program.js';
import { EX_META } from '../js/exlib.js';
import { GUIDE } from '../js/exguide.js';
import { moveFor, buildMove, angleLines } from '../js/exmoves.js';
import { prep, poseAt, drawFrame, angleGeom, textW, Buf, C, AW, AH } from '../js/exdraw.js';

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

// ---------------------------------------------------------------- angle callouts
const shownAt = (s, a, t) => {
  const { j } = poseAt(s, t);
  const g = angleGeom(j, s, a);
  if (Math.abs(g.deg - a.deg) > (a.tol ?? 6)) return null;
  if (a.front && j.an[a.leg][0] < j.an[1 - a.leg][0]) return null;
  return g;
};

test('angle callouts: the drawing matches the number and says what it is measured from', () => {
  const want = {
    'Incline DB Press': 30, 'Incline Bench Press': 30, 'Smith Machine Incline Press': 30, 'Decline Bench Press': 20,
    'Incline Dumbbell Curl': 45, 'Incline Skull Crusher': 45, 'Decline Sit-ups': 20, 'Back Extension': 45,
    'Barbell Row': 30, 'Chest-Supported Dumbbell Row': 45, 'Dumbbell Lateral Raise': 90, 'Cable Lateral Raise': 90,
    'Dumbbell Front Raise': 90, 'Wall Sit': 90, 'Hip Thrust': 90, 'Single-Leg Hip Thrust': 90,
    'Bulgarian Split Squat': 90, 'Walking Lunge': 90, 'Dumbbell Reverse Lunge': 90, 'Dumbbell Split Squat': 90,
  };
  for (const [n, deg] of Object.entries(want)) {
    const e = byName(n); assert.ok(e, n);
    const s = prep(spec(e));
    assert.ok(s.angles && s.angles.length, `${n} has no angle callout`);
    assert.ok(s.angles.every((a) => a.deg === deg), `${n} should be ${deg}°`);
  }
  let callouts = 0;
  for (const e of ALL) {
    const s = prep(spec(e));
    for (const a of s.angles || []) {
      callouts++;
      assert.ok(a.say && a.say.includes(`${a.deg}°`), `${e.name}: the caption should name ${a.deg}°`);
      assert.match(a.say, /floor|flat|level|side|thigh|shin|straight up|vertical/, `${e.name}: the caption should say what ${a.deg}° is measured from`);
      let seen = 0, worst = 0;
      for (let t = 0; t < s.total; t += 40) {
        const g = shownAt(s, a, t);
        if (g) { seen++; worst = Math.max(worst, Math.abs(g.deg - a.deg)); }
      }
      assert.ok(seen > 0, `${e.name}: the ${a.deg}° callout never shows (the drawing never gets there)`);
      if (a.prop != null) assert.ok(worst < 1, `${e.name}: the bench is drawn at ${a.deg}±${worst.toFixed(1)}°`);
    }
  }
  assert.ok(callouts >= 40, `only ${callouts} callouts`);
});

test('angle callouts: the number is drawn on screen, clear of the body', () => {
  const plain = new Set([C.bg, C.floor, C.floorTop, C.tick, C.wall, C.wallEdge]);
  const buf = new Buf(), bare = new Buf();
  const done = new Set();
  for (const e of ALL) {
    const s = prep(spec(e));
    if (!s.angles || done.has(s.angles)) continue;
    done.add(s.angles);
    s.angles.forEach((a, i) => {
      let t = 0;
      while (t < s.total && !shownAt(s, a, t)) t += 40;
      drawFrame(buf, s, t);
      const lit = buf.d.filter((c) => c === C.guide).length;
      assert.ok(lit > 12, `${e.name}: the ${a.deg}° callout isn't drawn`);
      const J = drawFrame(bare, s, t, true);
      const [dx, dy] = s.labOff[i], g = angleGeom(J, s, a);
      const x = Math.round(g.V[0]) + dx, y = Math.round(g.V[1]) + dy, w = textW(`${a.deg}°`);
      assert.ok(x >= 1 && y >= 1 && x + w <= AW - 1 && y + 5 <= AH - 1, `${e.name}: the ${a.deg}° label is off the picture`);
      let ink = 0;
      for (let yy = y; yy < y + 5; yy++) for (let xx = x; xx < x + w; xx++) if (!plain.has(bare.get(xx, yy))) ink++;
      assert.ok(ink <= 4, `${e.name}: the ${a.deg}° label covers ${ink} pixels of the figure`);
    });
  }
});

test('angle captions: one plain line per angle, plus notes for demos too small to draw it on', () => {
  assert.deepEqual(angleLines(spec(byName('Incline DB Press'))), ['Bench at 30° up from flat. The dashed line is the floor (0°).']);
  assert.equal(angleLines(spec(byName('Walking Lunge'))).length, 1, 'both legs share one line');
  assert.match(angleLines(spec(byName('Incline Dumbbell Fly'))).join(' '), /30° up from flat/);
  assert.match(angleLines(spec(byName('Lat Pulldown'))).join(' '), /15°/);
  assert.deepEqual(angleLines(spec(byName('Bench Press'))), []);
  assert.deepEqual(angleLines(spec(byName('Dumbbell Fly'))), []);
  assert.match(angleLines(spec(byName('Decline Dumbbell Fly'))).join(' '), /20° down/);
});

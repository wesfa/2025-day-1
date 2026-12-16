// Run with: node --test   (Node 22+, no install needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS } from '../js/foods.js';
import { suggestFoods, macroStatus, recoveryGoal, preLiftGoal } from '../js/suggest.js';

const run = (left, mine) => suggestFoods(left, FOODS, mine);

test('carbs low and fat over: high-carb, low-fat picks that include some protein', () => {
  const r = run({ cal: 1200, p: 60, c: 280, f: -12 });
  assert.ok(r.items.length >= 3);
  for (const { food } of r.items) assert.ok(food.f <= Math.max(3, (0.1 * food.cal) / 9), `${food.name} has ${food.f}g fat`);
  assert.ok(r.total.c >= 120, `only ${r.total.c}g carbs`);
  assert.ok(r.items.some(({ food }) => food.p >= 10), 'no pick brings protein');
  assert.match(r.headline, /carbs/i);
  assert.match(r.headline, /fat is over by 12g/);
  assert.match(r.kind, /^Picks for what's left, light on fat/);
});

test('the picks together never go past the fat or carbs left (small slack)', () => {
  for (const left of [{ cal: 2427, p: 128, c: 330, f: 67 }, { cal: 3915, p: 230, c: 525, f: 100 }, { cal: 1400, p: 90, c: 150, f: 30 }]) {
    const r = run(left);
    assert.ok(r.total.f <= left.f + 4, `${r.total.f}g fat for ${left.f} left`);
    assert.ok(r.total.c <= left.c + 20, `${r.total.c}g carbs for ${left.c} left`);
  }
});

test('breakfast: only breakfast foods, and nothing eaten yet says what the day needs', () => {
  const r = suggestFoods({ cal: 3915, p: 230, c: 525, f: 100 }, FOODS, [], { meal: 'Breakfast', fresh: true });
  assert.ok(r.items.length >= 2);
  for (const { food } of r.items) assert.ok(!/steak|alfredo|pasta|spaghetti|burrito bowl|chicken breast/i.test(food.name), food.name);
  assert.match(r.headline, /^Today: 230g protein/);
  assert.doesNotMatch(r.headline, /low/);
  assert.match(r.kind, /^Breakfast picks/);
});

test('only protein low: lean protein, no big carb or fat loads', () => {
  const r = run({ cal: 300, p: 50, c: 5, f: 2 });
  assert.ok(r.items.length >= 1);
  assert.ok(r.items[0].food.p >= 15);
  assert.ok(r.total.c <= 15 && r.total.f <= 10, JSON.stringify(r.total));
  assert.ok(r.total.cal <= 300 + 60);
});

test('carbs over: picks keep carbs small', () => {
  const r = run({ cal: 500, p: 45, c: -30, f: 20 });
  assert.ok(r.items.length >= 1);
  for (const { food } of r.items) assert.ok(food.c <= Math.max(8, (0.15 * food.cal) / 4), `${food.name} has ${food.c}g carbs`);
});

test('everything hit: no suggestions', () => {
  const r = run({ cal: 40, p: 5, c: 10, f: 3 });
  assert.equal(r.items.length, 0);
  assert.match(r.headline, /hit your macros/);
});

test('calories over with protein still needed: at most a lean protein pick', () => {
  const r = run({ cal: -100, p: 40, c: -20, f: -5 });
  for (const { food } of r.items) {
    assert.ok(food.p * 4 >= food.cal * 0.6, `${food.name} is not lean protein`);
  }
});

test('plan stays near the calories left and never repeats a food', () => {
  for (const left of [{ cal: 900, p: 80, c: 120, f: 25 }, { cal: 2200, p: 120, c: 260, f: 60 }, { cal: 600, p: 10, c: 90, f: 10 }]) {
    const r = run(left);
    assert.ok(r.total.cal <= left.cal + 150, `${r.total.cal} kcal for ${left.cal} left`);
    const names = r.items.map((i) => i.food.name);
    assert.equal(new Set(names).size, names.length);
    assert.ok(r.items.length <= 4);
  }
});

test('skips junk, fast food and sauces from the built-in list', () => {
  const r = run({ cal: 1500, p: 20, c: 300, f: 10 });
  for (const { food } of r.items) {
    assert.ok(!['Fast Food', 'Fats & Sauces', 'Snacks'].includes(food.cat), food.name);
    assert.doesNotMatch(food.name, /soda|cola|candy|syrup/i);
  }
});

test('your own foods get a nudge', () => {
  const mine = [{ id: 'c:rice-bowl', name: 'My rice bowl', serving: '1 bowl', cal: 400, p: 25, c: 70, f: 3, cat: 'Custom' }];
  const r = run({ cal: 1200, p: 60, c: 280, f: -12 }, mine);
  assert.equal(r.items[0].food.id, 'c:rice-bowl');
  assert.ok(r.items[0].mine);
});

test('ignores foods with missing numbers', () => {
  const mine = [{ id: 'c:x', name: 'Mystery', serving: '1', cal: 300 }];
  const r = run({ cal: 800, p: 40, c: 100, f: 20 }, mine);
  assert.ok(!r.items.some((i) => i.food.id === 'c:x'));
});

test('macroStatus thresholds', () => {
  assert.deepEqual(macroStatus({ p: 20, c: 10, f: -1 }), { p: 'need', c: 'done', f: 'over' });
});

// ---- right after a workout: a recovery meal ----
const KG = 205 * 0.4536;
const DAY = { cal: 2427, p: 128, c: 330, f: 67 };

test('just trained: a fast protein first, then quick carbs, light on fat', () => {
  const r = suggestFoods(DAY, FOODS, [], { meal: 'Snacks', post: { mins: 30, kg: KG } });
  assert.ok(r.recovery, 'recovery mode is on');
  assert.match(r.headline, /^You trained 30 min ago\. About 33g protein and 93g carbs/);
  assert.match(r.kind, /^Recovery picks: fast protein \+ quick carbs, light on fat/);
  assert.ok(r.items.length >= 1 && r.items.length <= 3);
  assert.ok(r.total.p >= 25 && r.total.p <= 55, `protein ${r.total.p}`);
  assert.ok(r.total.c >= 60 && r.total.c <= 115, `carbs ${r.total.c}`);
  assert.ok(r.total.f <= 20, `fat ${r.total.f}`);
  for (const { food } of r.items) assert.doesNotMatch(food.name, /fried|fries|breaded|chips|cookie|raw/i);
});

test('recovery: food eaten since the workout counts, and the window closes after 2 hours', () => {
  const ateProtein = suggestFoods(DAY, FOODS, [], { post: { mins: 30, kg: KG, ate: { p: 35, c: 10 } } });
  assert.match(ateProtein.headline, /more carbs now refills/);
  assert.ok(ateProtein.total.p < 15, 'no more protein pushed');
  const ateBoth = suggestFoods(DAY, FOODS, [], { post: { mins: 30, kg: KG, ate: { p: 40, c: 100 } } });
  assert.ok(!ateBoth.recovery, 'recovery meal already eaten: back to normal picks');
  assert.equal(recoveryGoal(DAY, { mins: 121, kg: KG }), null);
});

test('recovery never goes past the day: fat over still means no fatty picks', () => {
  const r = suggestFoods({ cal: 900, p: 60, c: 100, f: -5 }, FOODS, [], { post: { mins: 10, kg: KG } });
  assert.ok(r.recovery);
  for (const { food } of r.items) assert.ok(food.f <= Math.max(3, (0.1 * food.cal) / 9), `${food.name} has ${food.f}g fat`);
  assert.ok(r.total.cal <= 900 + 150);
  assert.ok(r.items.filter((i) => i.food.cat === 'Drinks').length <= 1, 'one drink at most');
});

// ---- lifting soon: pre-lift fuel ----
const PKG = 230 * 0.4536;
const PDAY = { cal: 2900, p: 170, c: 400, f: 75 };
const easy = (food) => (food.fib ?? 0) <= 4 && food.f * 9 <= 0.3 * food.cal;

test('lifting in ~2 hours: a small meal of carbs + some protein, light on fat and fiber', () => {
  const r = suggestFoods(PDAY, FOODS, [], { pre: { mins: 110, at: '3:45 PM', kg: PKG } });
  assert.ok(r.preLift && r.preLift.band === 'meal');
  assert.match(r.headline, /^Lift at 3:45 PM \(in 1h 50m\)\. Eat a small meal now/);
  assert.match(r.kind, /^Pre-lift meal/);
  assert.ok(r.total.c >= 50 && r.total.c <= 95, `carbs ${r.total.c}`);
  assert.ok(r.total.p >= 12, `protein ${r.total.p}`);
  assert.ok(r.total.f <= 12 && r.total.cal <= 520, `fat ${r.total.f}, ${r.total.cal} kcal`);
  for (const { food } of r.items) assert.ok(easy(food), `${food.name} is easy to digest`);
});

test('lifting in under an hour: a light snack; in 20 min: one small quick thing', () => {
  const snack = suggestFoods(PDAY, FOODS, [], { pre: { mins: 55, at: '3:45 PM', kg: PKG } });
  assert.equal(snack.preLift.band, 'snack');
  assert.ok(snack.items.length <= 2 && snack.total.cal <= 380 && snack.total.f <= 8, `${snack.total.cal} kcal, ${snack.total.f}g fat`);
  for (const { food } of snack.items) assert.ok(easy(food), food.name);
  const quick = suggestFoods(PDAY, FOODS, [], { pre: { mins: 20, at: '3:45 PM', kg: PKG } });
  assert.equal(quick.preLift.band, 'quick');
  assert.match(quick.headline, /in 20 min\)\. Just something small and quick/);
  assert.ok(quick.items.length === 1 && quick.total.cal <= 200, quick.items.map((i) => i.food.name).join(', '));
});

test('already fueled: no list, just "save the big meal for after"; outside 2 hours: normal picks', () => {
  const r = suggestFoods(PDAY, FOODS, [], { pre: { mins: 40, at: '3:45 PM', kg: PKG, ate: { p: 12, c: 55 } } });
  assert.ok(r.preLift.done);
  assert.equal(r.items.length, 0);
  assert.match(r.headline, /You're fueled: 55g carbs in the last 1h 20m\. Save the big meal for after\./);
  assert.equal(preLiftGoal(PDAY, { mins: 150, kg: PKG }), null);
  assert.equal(preLiftGoal(PDAY, { mins: -40, kg: PKG }), null);
  const recov = suggestFoods(PDAY, FOODS, [], { post: { mins: 20, kg: PKG }, pre: { mins: 30, kg: PKG } });
  assert.ok(recov.recovery && !recov.preLift, 'just trained wins over lifting soon');
});

// "What should I eat next?" Looks at what's left of today's macros and builds a short plan of foods that fill the
// macros you're still under while staying away from the ones you've already hit or gone over.
// Example: carbs way under, fat over -> high-carb, low-fat foods, with some protein if you still need it.
//
// Pure: no store or DOM access, so it can be tested in Node. today.js passes in the foods and what's left.

const K = { p: 4, c: 4, f: 9 };                 // kcal per gram
const NAMES = { p: 'protein', c: 'carbs', f: 'fat' };
// Still "needed" once this much is left; below it the macro counts as basically done
export const NEED = { p: 15, c: 25, f: 8 };
// Fast food has its own mode; oils, sauces, chips and candy aren't what a coach would tell you to eat.
// Your own favorites, recents and custom foods skip these filters: if you eat it, it can be suggested.
const SKIP_CATS = new Set(['Fast Food', 'Fats & Sauces', 'Snacks']);
const OK_DRINK = /sports drink|gatorade|powerade|bodyarmor|chocolate milk|smoothie|latte|coconut water|hot chocolate/i;
const JUNK = /\b(soda|cola|candy|syrup|sugar|honey|jelly|jam|cream cheese|sour cream|heavy cream|half & half|creamer|whipped|bologna|pepperoni|hot dog|corn dog|cake|pie|donut|cupcake|brownie|milkshake|creatine|toaster|pickle)\b|check (your )?label|^butter$/i;
const MIN_USEFUL = 40;                          // a pick must put at least this many kcal toward what you need
const MAX_PICKS = 4;
const MAX_PER_CAT = 2;
// The picks together may go only this far past what's left of a macro (fat is the one that's easy to blow past)
const TOL = { p: 20, c: 20, f: 4, cal: 150 };
// Before ~10:30 the next meal is breakfast: only breakfast-type foods (no steak or pasta at 7 AM)
const BREAKFAST_CATS = new Set(['Dairy', 'Fruit', 'Shakes & Bars']);
const BREAKFAST = /\b(eggs?|egg whites|omelet|oat|oatmeal|cereal|granola|bagel|toast|bread|waffles?|pancakes?|french toast|english muffin|muffin|yogurt|milk|smoothie|shake|banana|berr|fruit|apple|orange|peanut butter|cottage|string cheese|juice|sausage|bacon|breakfast|overnight)\b/i;
const forBreakfast = (f) => BREAKFAST_CATS.has(f.cat) || (f.cat === 'Drinks' && OK_DRINK.test(f.name)) || BREAKFAST.test(f.name);

// Right after a workout the next thing to eat is a recovery meal: about 0.3-0.4 g of protein per kg of body
// weight from foods that digest fast and carry every essential amino acid (milk, whey, yogurt, eggs, lean meat
// and fish), plus carbs to refill the muscle glycogen the session burned, light on fat so it goes down easy.
export const POST_WINDOW = 120;                 // minutes after the workout ends that count as "just trained"
// fast, complete protein: shakes, milk, yogurt, cottage cheese, eggs, lean meat and fish (not fried, not a salad)
const NOT_RECOVER = /\b(fried|fries|breaded|crispy|chips|low[- ]carb|keto|whole wheat|bran|salad|bacon|sausage|pepperoni|salami|wings?|nuggets?|cookie|candy|donut|pastry|milkshake|ice cream|cheesecake|raw|crunch|frosted|loops|charms|pop-?tarts?)\b|smoothie \(.*pb/i;
// what a coach names first: a shake, chocolate milk, Greek yogurt, grilled chicken... with a banana, rice or a bagel
const PROTEIN_TOP = /\b(whey|protein shake|premier|core power|muscle milk|chocolate milk|greek yogurt|skyr|chicken breast, grilled|grilled chicken|turkey breast|tuna|egg whites|eggs, large|cottage cheese)\b/i;
const CARB_TOP = /\b(banana|white rice|bagel, plain|chocolate milk|orange juice|apple juice|potato, baked|baked potato|pasta|spaghetti|instant oatmeal|pineapple|grapes|mango|pretzels|sports drink|rice cakes?|english muffin)\b/i;
const PROTEIN_FAST = /\b(whey|protein shake|premier|core power|muscle milk|shake|milk|greek yogurt|skyr|yogurt|cottage|eggs?|egg whites|chicken|turkey|tuna|salmon|shrimp|tilapia|cod|jerky)\b/i;
// quick carbs that refill glycogen: fruit, juice, white rice, bagels, cereal, potatoes, pasta, bread, pretzels, sports drinks
const CARB_FAST = /\b(banana|grapes|pineapple|mango|berr(y|ies)|apple|orange|peach|watermelon|raisins|dates|juice|white rice|rice\b|bagel|cereal|instant oatmeal|oatmeal|potato(es)?|mashed|pasta|spaghetti|noodles|bread|toast|english muffin|pretzels?|rice cakes?|sports drink|gatorade|powerade|chocolate milk|graham)\b/i;
const isProteinFast = (f) => n(f.p) >= 12 && n(f.f) * 9 <= 0.35 * n(f.cal) && (PROTEIN_FAST.test(f.name) || f.cat === 'Shakes & Bars' || f.cat === 'Dairy');
const isCarbFast = (f) => n(f.c) >= 15 && n(f.c) * 4 >= 0.5 * n(f.cal) && n(f.f) * 9 <= 0.25 * n(f.cal) && n(f.fib) <= 5 && (CARB_FAST.test(f.name) || f.cat === 'Fruit');
const forRecovery = (f) => !NOT_RECOVER.test(f.name) && (isProteinFast(f) || isCarbFast(f));

// Before a lift: carbs to train on and a little protein, low in fat and fiber so it's digested by the time you
// lift (fat and fiber sit in the stomach). The closer the lift, the smaller and simpler the snack.
export const PRE_WINDOW = 120;                  // minutes before the lift that count as "lifting soon"
const NOT_PRE = /\b(fried|fries|breaded|crispy|chips|beans|lentils|chili|curry|burrito|pizza|wings?|nuggets?|salad|broccoli|cauliflower|cabbage|bran|whole wheat|low[- ]carb|keto|bacon|sausage|pepperoni|salami|cheeseburger|ribeye|steak|milkshake|ice cream|cheesecake|donut|pastry|energy drink)\b/i;
// the classics (a banana, a bagel, chocolate milk, a yogurt...) first; other easy carbs next
const PRE_TOP = /\b(banana|bagel, plain|english muffin|pretzels|rice cakes?|applesauce|chocolate milk|greek yogurt|skyr|instant oatmeal|granola bar|nature valley)\b/i;
const PRE_OK = /\b(toast|grapes|orange|apple|sports drink|gatorade|powerade|cereal|clif bar|white rice|milk|turkey|egg whites|protein shake)\b/i;
const PRE_PROTEIN = /\b(greek yogurt|skyr|yogurt|milk|cottage|protein shake|premier|core power|whey|turkey|egg whites|string cheese)\b/i;
// thresholds for a snack-sized target: 6 g of protein still matters here; fat is a cap, never something to add
const PRE_NEED = { p: 6, c: 10, f: Infinity };
const forPreLift = (f, big) => !NOT_PRE.test(f.name) && n(f.fib) <= 4 && n(f.f) <= (big ? 10 : 6) && n(f.f) * 9 <= 0.3 * n(f.cal) && n(f.cal) <= (big ? 450 : 320)
  && ((n(f.c) >= 12 && n(f.c) * 4 >= 0.45 * n(f.cal))                          // easy carbs
    || (n(f.p) >= 8 && n(f.f) <= 4 && n(f.cal) <= 200 && PRE_PROTEIN.test(f.name)));   // or a light, easy protein

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const valid = (f) => f && f.id && f.name && n(f.cal) >= 30 && ['p', 'c', 'f'].every((m) => typeof f[m] === 'number');

// Where each macro stands: 'need' (meaningfully under), 'done' (close to target) or 'over'
export function macroStatus(left, need = NEED) {
  const st = {};
  for (const m of ['p', 'c', 'f']) st[m] = left[m] < 0 ? 'over' : left[m] >= need[m] ? 'need' : 'done';
  return st;
}

// A food that's mostly the macro you're over can't be fixed by eating less of the others, so rule it out
function allowed(f, st) {
  if (st.f === 'over' && f.f > Math.max(3, (0.1 * f.cal) / 9)) return false;    // fat over: ~10% of kcal from fat at most
  if (st.c === 'over' && f.c > Math.max(8, (0.15 * f.cal) / 4)) return false;   // carbs over: keep carbs small
  return true;
}

// How well one serving of a food fits what's left: the share of its calories that land on macros you still
// need, minus overshoot (double for a macro already over) and minus calories past what's left. ~1 is perfect.
export function fitScore(f, left, st) {
  let useful = 0, waste = 0;
  for (const m of ['p', 'c', 'f']) {
    const room = Math.max(0, left[m]);
    if (st[m] === 'need') useful += Math.min(f[m], room) * K[m];
    const extra = Math.max(0, f[m] - room) * K[m];
    waste += st[m] === 'over' ? extra * 2 : extra;
  }
  const calOver = Math.max(0, f.cal - Math.max(0, left.cal)) * (left.cal > 0 ? 1 : 0.3);
  return { useful, score: (useful - waste - calOver) / Math.max(f.cal, 50) };
}

function whyText(f, st, overall) {
  const bits = [];
  for (const m of ['c', 'p', 'f']) {
    if (st[m] === 'need' && f[m] >= (m === 'f' ? 5 : 8)) bits.push(`${Math.round(f[m])}g ${NAMES[m]}`);
  }
  for (const m of ['f', 'c']) {
    if (overall[m] === 'over') bits.push(Math.round(f[m]) ? `only ${Math.round(f[m])}g ${NAMES[m]}` : `no ${NAMES[m]}`);
  }
  return bits.join(' · ');
}

// One line for the top of the list, e.g. "Carbs are low (180g to go) and fat is over by 12g."
// Nothing eaten yet today: just what the day needs, no "low" (it's 7 AM, of course it's low)
export function headline(left, st, fresh = false) {
  if (fresh) return `Today: ${Math.round(left.p)}g protein · ${Math.round(left.c)}g carbs · ${Math.round(left.f)}g fat to go.`;
  const need = ['p', 'c', 'f'].filter((m) => st[m] === 'need');
  const over = ['p', 'c', 'f'].filter((m) => st[m] === 'over');
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const verb = (m) => (m === 'c' ? 'are' : 'is');
  const parts = [];
  if (need.length > 1 && !over.length) return `Still to go: ${need.map((m) => `${Math.round(left[m])}g ${NAMES[m]}`).join(' · ')}.`;
  if (need.length) {
    const list = need.map((m) => `${NAMES[m]} (${Math.round(left[m])}g to go)`);
    parts.push(need.length === 1 ? `${list[0]} ${verb(need[0])} low` : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]} are low`);
  }
  if (over.length) {
    const list = over.map((m) => `${NAMES[m]} ${verb(m)} over by ${Math.round(-left[m])}g`);
    parts.push(list.join(' and '));
  }
  if (!parts.length) return left.cal < 150 ? "You've hit your macros for today." : `${Math.round(left.cal)} kcal left and your macros are on track.`;
  return cap(parts.join(need.length && over.length ? ', and ' : ', ')) + '.';
}

// What the list is, e.g. "Picks for what's left, light on fat" / "Breakfast picks for what's left".
// It describes the set, not each food: a steak can sit next to rice when both protein and carbs are needed.
export function pickKind(left, st, meal = '') {
  const need = ['c', 'p', 'f'].filter((m) => st[m] === 'need');
  // fat is the scarce one when it's under ~27% of the calories left (it is on most bulking days)
  const fatTight = st.f === 'need' && left.cal > 0 && (left.f * 9) / left.cal < 0.27;
  const lo = ['f', 'c'].filter((m) => st[m] === 'over' || (st[m] === 'done' && need.length) || (m === 'f' && fatTight));
  if (!need.length) return '';
  let s = `${meal === 'Breakfast' ? 'Breakfast picks' : 'Picks'} for what's left`;
  if (lo.length) s += `, light on ${lo.map((m) => NAMES[m]).join(' and ')}`;
  return s;
}

// The recovery meal to aim for, or null when there's no real gap to fill (already ate it, or the day is done).
// post: { mins: since the workout ended, kg: body weight, ate: { p, c } eaten since it ended }
export function recoveryGoal(left, post) {
  if (!post || !(post.mins >= 0) || post.mins > POST_WINDOW) return null;
  const kg = n(post.kg) || 80;
  const ate = post.ate || {};
  const wantP = Math.round(Math.min(45, Math.max(25, 0.35 * kg)));   // ~0.35 g/kg, 25-45 g
  const wantC = Math.round(Math.min(120, Math.max(50, 1.0 * kg)));   // ~1 g/kg
  // what's still missing from the recovery meal, never more than the day has room for (plus a little)
  const p = Math.max(0, Math.min(wantP - n(ate.p), Math.max(0, left.p) + 10));
  const c = Math.max(0, Math.min(wantC - n(ate.c), Math.max(0, left.c) + 10));
  if (p < 12 && c < 20) return null;
  if (left.cal < 150) return null;
  const f = Math.min(15, Math.max(0, left.f));
  return { p, c, f, cal: Math.min(Math.max(0, left.cal) + 100, p * 4 + c * 4 + f * 9 + 60), wantP, wantC };
}

// The pre-lift snack to aim for. pre: { mins: until the lift (negative = it's past lift time), at: '3:45 PM',
// kg, ate: { p, c } eaten since the window opened }. Returns null outside the window, { done } when already fueled.
//   75-120 min out: a small meal (~0.7 g/kg carbs, ~20 g protein)   30-75: a snack (~0.5 g/kg, ~12 g)
//   under 30 (or late): something small and quick (~25 g carbs)
export function preLiftGoal(left, pre) {
  if (!pre || !(pre.mins <= PRE_WINDOW) || pre.mins < -30) return null;
  const kg = n(pre.kg) || 80;
  const ate = pre.ate || {};
  const band = pre.mins > 75 ? 'meal' : pre.mins > 30 ? 'snack' : 'quick';
  const want = band === 'meal' ? { c: Math.round(Math.min(80, Math.max(45, 0.7 * kg))), p: 20, f: 10 }
    : band === 'snack' ? { c: Math.round(Math.min(55, Math.max(30, 0.5 * kg))), p: 12, f: 6 }
      : { c: 25, p: 0, f: 3 };
  const c = Math.max(0, Math.min(want.c - n(ate.c), Math.max(0, left.c) + 10));
  const p = Math.max(0, Math.min(want.p - n(ate.p), Math.max(0, left.p) + 10));
  const base = { band, at: pre.at || '', mins: pre.mins, ateC: Math.round(n(ate.c)) };
  if (c < 15 || left.cal < 100) return { ...base, done: true };
  const f = Math.min(want.f, Math.max(0, left.f));
  return { ...base, c, p: p >= 8 ? p : 0, f, cal: Math.min(Math.max(0, left.cal) + 50, c * 4 + p * 4 + f * 9 + 40) };
}
const hm = (m) => { m = Math.round(m); return m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m / 60}h`; };
const inMins = (m) => (m < 1 ? 'now' : `in ${hm(m)}`);

// left: { cal, p, c, f } still to eat today (negative = over)
// foods: built-in foods; mine: favorites / recents / custom foods (listed first, small preference)
// opts: { meal: the next meal ('Breakfast' limits the list to breakfast foods), fresh: nothing eaten yet today,
//         post: { mins, kg, ate } when a workout ended in the last 2 hours (see recoveryGoal),
//         pre: { mins, at, kg, ate } when today's lift is coming up in the next 2 hours (see preLiftGoal) }
// Returns { status, headline, kind, items: [{ food, why }], total: { cal, p, c, f } }
export function suggestFoods(left, foods, mine = [], opts = {}) {
  left = { cal: n(left.cal), p: n(left.p), c: n(left.c), f: n(left.f) };
  const status = macroStatus(left);
  const out = { status, headline: headline(left, status, opts.fresh), kind: pickKind(left, status, opts.meal), items: [], total: { cal: 0, p: 0, c: 0, f: 0 } };
  const rec = recoveryGoal(left, opts.post);
  if (rec) {
    const ago = Math.round(opts.post.mins);
    const when = ago < 5 ? 'just now' : `${hm(ago)} ago`;
    const wantP = rec.p >= 12, wantC = rec.c >= 20;
    out.recovery = rec;
    out.headline = `You trained ${when}. ${wantP && wantC ? `About ${rec.p}g protein and ${rec.c}g carbs now helps you recover and grow.`
      : wantP ? `About ${rec.p}g more protein now helps your muscles recover and grow.` : `About ${rec.c}g more carbs now refills what the workout burned.`}`;
    out.kind = `Recovery picks: ${wantP && wantC ? 'fast protein + quick carbs' : wantP ? 'fast protein' : 'quick carbs'}, light on fat`;
  }
  const pre = rec ? null : preLiftGoal(left, opts.pre);
  if (pre) {
    out.preLift = pre;
    const when = pre.mins < 1 ? `Lift time (${pre.at})` : `Lift at ${pre.at} (${inMins(pre.mins)})`;
    if (pre.done) {
      // already fueled (or the day's food is done): no more food lists right before training
      out.headline = `${when}. ${pre.ateC >= 15 ? `You're fueled: ${pre.ateC}g carbs in the last ${hm(PRE_WINDOW - Math.max(0, pre.mins))}.` : "You're set."} Save the big meal for after.`;
      out.kind = '';
      return out;
    }
    out.headline = `${when}. ${pre.band === 'meal' ? `Eat a small meal now: about ${pre.c}g carbs${pre.p ? ` and ${pre.p}g protein` : ''}, light on fat and fiber so it settles before you train.`
      : pre.band === 'snack' ? `A light snack now: about ${pre.c}g carbs${pre.p ? ` and ${pre.p}g protein` : ''}, easy on fat and fiber so it sits well.`
        : `Just something small and quick: about ${pre.c}g carbs.`}`;
    out.kind = pre.band === 'meal' ? 'Pre-lift meal: carbs + some protein, light on fat' : pre.band === 'snack' ? 'Pre-lift snack: quick carbs + a little protein' : 'Pre-lift: quick carbs';
  }
  if (!rec && !pre && !Object.values(status).includes('need')) return out;

  const seen = new Set();
  const mineIds = new Set();
  const pool = [];
  for (const [list, isMine] of [[mine, true], [foods, false]]) {
    for (const f of list) {
      if (!valid(f)) continue;
      if (!isMine && (SKIP_CATS.has(f.cat) || JUNK.test(f.name) || (f.cat === 'Drinks' && !OK_DRINK.test(f.name)))) continue;
      if (opts.meal === 'Breakfast' && !forBreakfast(f)) continue;
      if (rec && !forRecovery(f)) continue;   // just trained: only fast proteins and quick carbs
      if (pre && !forPreLift(f, pre.band === 'meal')) continue;   // lifting soon: easy carbs, low fat and fiber
      const key = f.name.toLowerCase();
      if (seen.has(f.id) || seen.has(key)) continue;   // one serving size per food
      seen.add(f.id); seen.add(key);
      if (isMine) mineIds.add(f.id);
      pool.push(f);
    }
  }

  // aim: what's left of the day, or (just trained) the recovery meal - same rules, smaller target
  const aim = rec ? { cal: rec.cal, p: rec.p >= 12 ? rec.p : 0, c: rec.c >= 20 ? rec.c : 0, f: rec.f }
    : pre ? { cal: pre.cal, p: pre.p, c: pre.c, f: pre.f } : left;
  const goal = rec || pre;   // a timed target (just trained / lifting soon) instead of the whole day
  const TH = pre ? PRE_NEED : NEED;
  const aimSt = macroStatus(aim, TH);
  const rest = { ...aim };
  // a good pick covers a real chunk of the gap, not just a few grams
  const gapKcal = ['p', 'c', 'f'].reduce((a, m) => a + (aimSt[m] === 'need' ? aim[m] * K[m] : 0), 0);
  const chunk = Math.max(120, Math.min(350, gapKcal / 3));
  const perCat = {};
  for (let i = 0; i < (rec ? 3 : pre ? (pre.band === 'meal' ? 3 : 2) : MAX_PICKS); i++) {
    const st = macroStatus(rest, TH);
    if (!Object.values(st).includes('need')) break;
    let best = null;
    for (const f of pool) {
      if (out.items.some((it) => it.food.id === f.id)) continue;
      if ((perCat[f.cat] || 0) >= (rec && f.cat === 'Drinks' ? 1 : MAX_PER_CAT) || !allowed(f, status)) continue;   // one sports drink, not two
      // all the picks together stay (about) inside what's left: no list that eats past the fat cap
      if (['p', 'c', 'f'].some((m) => f[m] > Math.max(0, rest[m]) + TOL[m]) || f.cal > Math.max(0, rest.cal) + TOL.cal) continue;
      // ...and spend fat in proportion: picks worth 20% of the calories left get about 20% of the fat left,
      // so a ribeye or a burrito can't eat the whole day's fat while 300g of carbs are still to go
      if (aim.cal > 0 && out.total.f + f.f > Math.max(0, aim.f) * Math.min(1, (out.total.cal + f.cal) / aim.cal) + 6) continue;
      // and never past the day itself (the recovery meal is part of today's food, not extra)
      if (goal && (out.total.cal + f.cal > Math.max(0, left.cal) + TOL.cal || out.total.f + f.f > Math.max(0, left.f) + TOL.f)) continue;
      // a pre-lift snack stays a snack: the picks together stay near its size
      if (pre && out.total.cal + f.cal > pre.cal + 60) continue;
      if (f.f * 9 >= 0.35 * f.cal && out.items.some((it) => it.food.f * 9 >= 0.35 * it.food.cal)) continue;   // one fatty pick at most
      const { useful, score } = fitScore(f, rest, st);
      if (useful < MIN_USEFUL || score <= 0.2) continue;
      // efficient (most calories land where you need them), big enough to matter, and your own foods a little
      // protein comes first for an athlete: while it's still needed, foods that carry some get a nudge
      const pBonus = st.p === 'need' && rest.p >= 20 ? 0.25 * Math.min(1, f.p / 25) : 0;
      // shape: how close the food's protein/carb/fat split is to the split of what's still needed (0 = same)
      const needK = { p: Math.max(0, rest.p) * 4, c: Math.max(0, rest.c) * 4, f: Math.max(0, rest.f) * 9 };
      const needSum = needK.p + needK.c + needK.f || 1;
      const fK = f.p * 4 + f.c * 4 + f.f * 9 || 1;
      const shapeErr = ['p', 'c', 'f'].reduce((a, m) => a + Math.abs((f[m] * K[m]) / fK - needK[m] / needSum), 0);
      // after a workout: fast, complete proteins and quick carbs first; slow, high-fiber foods last
      // the protein comes first (one solid serving), then the carbs around it
      const anchor = rec && st.p === 'need' && rest.p >= 12 && isProteinFast(f);
      const recBonus = rec ? (anchor ? 0.35 * Math.min(1, f.p / rest.p) : 0)
        + (PROTEIN_TOP.test(f.name) && st.p === 'need' ? 0.15 : 0) + (CARB_TOP.test(f.name) && st.c === 'need' ? 0.15 : 0)
        : pre ? (PRE_TOP.test(f.name) ? 0.25 : PRE_OK.test(f.name) ? 0.1 : 0) : 0;
      // the protein anchor is judged on its protein, not on looking like the whole meal (the carbs come next)
      const rank = (score * (0.35 + 0.65 * Math.min(1, useful / chunk)) + pBonus + recBonus + (mineIds.has(f.id) ? 0.05 : 0)) * (1 - (anchor ? 0.1 : 0.3) * shapeErr);
      if (!best || rank > best.rank) best = { f, rank };
    }
    if (!best) break;
    const f = best.f;
    out.items.push({ food: f, why: whyText(f, goal ? { ...st, f: 'done' } : st, goal ? aimSt : status), mine: mineIds.has(f.id) });
    perCat[f.cat] = (perCat[f.cat] || 0) + 1;
    for (const m of ['cal', 'p', 'c', 'f']) { rest[m] -= f[m]; out.total[m] += f[m]; }
  }
  return out;
}

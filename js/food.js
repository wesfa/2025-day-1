// Food diary + add-food flows.
import { S, save, day, peekDay, totals, mealTotals, getFood, addEntry, recentFoods, targets, MEALS } from './store.js';
import { osa, collapse } from './search.js';

const MICROS = [['fib', 'Fiber', 'g'], ['na', 'Sodium', 'mg'], ['pot', 'Potassium', 'mg']];
const known = (v) => typeof v === 'number' && Number.isFinite(v);
const optNum = (v) => (v === '' || v == null || !Number.isFinite(parseFloat(v)) ? null : parseFloat(v));

// Fiber / sodium / potassium: a small strip under protein / carbs / fat (they matter, just less).
// Fiber and potassium are goals (going past is fine); sodium is a max. One short note only when needed.
// Protein / carbs / fat: the same block on Today and in the Food diary
export function macroGrid(t, tg) {
  return `<div class="mac-grid today-macs">
    ${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([m, l]) => `
      <div class="macro">
        <span class="mac-l c-${m}">${l}</span>
        ${bar(t[m], tg[m], { cls: 'thin m-' + m, label: l })}
        <span class="mac-v"><b class="vt">${r0(t[m])}</b>/${tg[m]}g</span>
      </div>`).join('')}
  </div>`;
}
// One line of macros for the Food screen (the full bars live on Today)
function macroSumLine(t, tg) {
  return `<div class="mac-line">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([m, l]) => `<span><i class="c-${m}">${l}</i> <b class="vt" data-tk="mac-${m}">${r0(t[m])}</b>/${tg[m]}g</span>`).join('')}</div>`;
}
export function microStrip(t, tg) {
  const cell = ([m, l, u]) => `<div class="mi">
      <span class="mi-l c-${m}">${m === 'na' ? 'Sodium (max)' : l}</span>
      ${bar(t[m], tg[m], { cls: 'mini m-' + m, cap: m === 'na', label: l })}
      <span class="mi-v">${u === 'g' ? r0(t[m]) : fmt(t[m])}/${fmt(tg[m])}${u}</span>
    </div>`;
  const notes = [];
  if (t.na > tg.na) notes.push(`Sodium ${fmt(t.na - tg.na)}mg over the limit`);
  if (t.unknown) notes.push(`${t.unknown} item${t.unknown > 1 ? 's' : ''} missing fiber/sodium/potassium info`);
  return `<div class="micro-strip">${MICROS.map(cell).join('')}</div>${notes.length ? `<p class="micro-note">${notes.join(' · ')}</p>` : ''}`;
}
import { FOODS, FOOD_CATEGORIES } from './foods.js';
import { dayKey, addDays, prettyDay, esc, r0, r1, num, fmt, uid, buzz, HAPTIC } from './util.js';
import { win, group, hint, bar, btn, field, numInput, select, on, openModal, closeModal, closeAllModals, rerender, drawModals, toast, confirmBox, promptBox, formData } from './ui.js';
import { icon } from './icons.js';
import { foodIco } from './foodicons.js';
import './swipe.js';
import { openAI } from './ai.js';
import { addFoodToGrocery } from './grocery.js';
import { allMenuFoods, menuFood } from './fastfood.js';
import { goalSuggestion, goalSuggestionBox } from './weight.js';
import { scaleServing, mainAmount, fraction } from './serving.js';
import { startBusy, skBlock, skLine, skRows, skLabel, busyStrip, handoff } from './wait.js';

export const view = { date: dayKey() };

// The meal you're most likely about to log: the one for this time of day, or the next empty one if it's logged
// (1 PM with lunch already in -> Dinner). Used everywhere a meal is preselected, so they all agree.
export function mealForNow() {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  const d = peekDay(dayKey());
  const has = (m) => d.food.some((e) => e.meal === m);
  // the first thing you eat in a day is breakfast, whenever you get to it (change the meal if it wasn't)
  if (!d.food.length) return 'Breakfast';
  // late evening: still dinner until it's logged
  const byClock = h < 10.5 ? 'Breakfast' : h < 14 ? 'Lunch' : h >= 17 && (h < 21 || !has('Dinner')) ? 'Dinner' : 'Snacks';
  if (byClock === 'Snacks') return byClock;
  if (!has(byClock)) return byClock;
  const order = ['Breakfast', 'Lunch', 'Dinner'];
  return order.slice(order.indexOf(byClock) + 1).find((m) => !has(m)) || 'Snacks';
}

// serving and macros share a line when they fit, at any row width. Each piece carries its own leading "·" and the
// line is shifted left by one dot's width, so whichever piece starts a line has its dot cut off (CSS .sl)
const subLine = (serving, o, q = 1) => `<span class="sl"><span class="sl-in">${serving ? `<span class="seg">${esc(serving)}</span>` : ''}${macroLine(o, q)}</span></span>`;
const macroLine = (o, q = 1) => `<span class="mac"><span class="c-p">P ${r0(o.p * q)}</span> · <span class="c-c">C ${r0(o.c * q)}</span> · <span class="c-f">F ${r0(o.f * q)}</span></span>`;

// ================= Diary screen =================
export function renderFood() {
  const k = view.date;
  const t = totals(k);
  const tg = targets(k);
  const yesterday = addDays(k, -1);
  const d = peekDay(k);

  const meals = MEALS.map((meal, mi) => {
    const items = d.food.filter((e) => e.meal === meal);
    const mt = mealTotals(k, meal);
    const yItems = peekDay(yesterday).food.filter((e) => e.meal === meal);
    // swipe a food left to delete it (no "are you sure?" - Undo is in the tip); tap it to change it
    const rows = items.map((e) => `<div class="swipe-row fd-swipe">
      <button class="set-trash swipe-trash" data-act="entry-del" data-id="${e.id}" aria-label="Delete ${esc(e.name)}">${icon('trash', 20)}</button>
      <button class="row swipe-front" data-act="edit-entry" data-id="${e.id}">${foodIco(e)}
        <span class="row-main"><span class="row-name">${esc(e.name)}</span>
        <span class="row-sub">${subLine(e.serving === 'entry' ? '' : `${e.qty === 1 ? '' : `${r1(e.qty)} × `}${e.serving}`, e, e.qty)}</span></span>
        <span class="row-num">${fmt(e.cal * e.qty)}</span>
      </button></div>`).join('');
    return group(`${meal}`, `
      ${rows || '<p class="empty">Nothing logged yet.</p>'}
      <div class="btn-row cols-11 meal-acts">
        ${btn('+ Add food', 'open-add', { data: `data-meal="${meal}"`, cls: 'add-food' })}
        ${!items.length && yItems.length ? btn('Copy yesterday', 'copy-meal', { data: `data-meal="${meal}"` }) : ''}
        ${items.length ? btn('Save as meal', 'save-meal', { data: `data-meal="${meal}"` }) : ''}
      </div>`, { right: `<b class="vt" data-tk="m-${meal}">${fmt(mt.cal)}</b> kcal`, hint: mi === 0 ? ['diary', 'Tap a food to change the amount or move it. Swipe it left to delete.'] : null });
  }).join('');

  const left = tg.cal - t.cal;
  const gs = k === dayKey() ? goalSuggestion() : null;
  const high = gs && gs.pc.status === 'fast' ? gs : null;
  return win(`Food Diary - ${esc(prettyDay(k))}`, `
    <div class="datenav">
      <button class="btn sq" data-act="diary-day" data-d="-1" aria-label="Previous day">${icon('left', 10)}</button>
      <button class="btn grow" data-act="diary-today">${esc(prettyDay(k))}</button>
      <button class="btn sq" data-act="diary-day" data-d="1" aria-label="Next day">${icon('right', 10)}</button>
    </div>
    ${tg.dayType ? `<div class="day-type"><span class="tag dt-${tg.dayType}">${tg.dayType === 'train' ? 'Training day' : 'Rest day'}</span><span class="muted small">goal ${fmt(tg.cal)} kcal</span></div>` : ''}
    <div class="panel sunken summary">
      <div class="sum-row"><span>Eaten <b class="vt" data-tk="eaten">${fmt(t.cal)}</b></span><span>Goal <b class="vt">${fmt(tg.cal)}</b></span><span class="${high ? 'caution' : ''}">${left >= 0 ? 'Left' : 'Over'} <b class="vt ${left < 0 ? 'bad' : ''}" data-tk="left">${fmt(Math.abs(left))}</b></span></div>
      ${bar(t.cal, tg.cal)}
      ${macroSumLine(t, tg)}
    </div>
    ${high && left >= 0 ? goalSuggestionBox(high, 'food', t.cal) : ''}
    ${meals}
    ${group('Tools', `<div class="btn-grid">
      ${btn('AI photo log', 'ai-open', { ico: 'camera', data: `data-meal="${mealForNow()}" data-date="${k}"` })}
      ${btn('Quick add kcal', 'quick-add', { ico: 'flame', data: `data-meal="${mealForNow()}"` })}
      ${btn('Fast food mode', 'ff-open', { ico: 'burger', data: `data-meal="${mealForNow()}"` })}
      ${btn('Grocery list', 'nav', { ico: 'cart', data: 'data-to="#/grocery"' })}
      ${btn('My foods', 'my-foods', { ico: 'star' })}
      ${btn('Weekly report', 'weekly', { ico: 'trophy' })}
    </div>`)}
  `, { ico: 'burger' });
}

on({
  'diary-day': (el) => { view.date = addDays(view.date, Number(el.dataset.d)); rerender(); },
  'diary-today': () => { view.date = dayKey(); rerender(); },
  'open-add': (el) => openAddFood(el.dataset.meal, view.date),
  'copy-meal': (el) => {
    const meal = el.dataset.meal;
    const src = peekDay(addDays(view.date, -1)).food.filter((e) => e.meal === meal);
    const d = day(view.date);
    for (const e of src) d.food.push({ ...e, id: uid(), t: Date.now() });
    save(); toast(`Copied ${src.length} item${src.length > 1 ? 's' : ''} to ${meal}`); rerender();
  },
  'save-meal': async (el) => {
    const meal = el.dataset.meal;
    const items = peekDay(view.date).food.filter((e) => e.meal === meal);
    const name = await promptBox({ title: 'Save meal', label: 'Name this meal (e.g. "Usual breakfast")', value: `My ${meal.toLowerCase()}` });
    if (!name) return;
    S.savedMeals.push({ id: uid(), name: name.trim(), items: items.map(({ fid, name: n, serving, cal, p, c, f, fib, na, pot, qty }) => ({ fid, name: n, serving, cal, p, c, f, fib, na, pot, qty })) });
    save(); toast('Meal saved - find it under "Meals" when adding food'); rerender();
  },
  'edit-entry': (el) => {
    const e = peekDay(view.date).food.find((x) => x.id === el.dataset.id);
    if (e) openFoodDetail({ id: e.fid, name: e.name, serving: e.serving, cal: e.cal, p: e.p, c: e.c, f: e.f, fib: e.fib, na: e.na, pot: e.pot, g: (getFood(e.fid) || {}).g }, { date: view.date, meal: e.meal, entry: e });
  },
  'quick-add': (el) => openQuickAdd(el.dataset.meal || mealForNow(), view.date),
  'my-foods': () => { af.tab = 'mine'; openAddFood(mealForNow(), view.date); },
});

// ================= Add food (search) =================
const af = { meal: 'Breakfast', date: dayKey(), tab: 'recent', q: '', cat: '', online: null };
const onlineMap = {};

export function openAddFood(meal, date) {
  af.meal = meal || mealForNow();
  af.date = date || dayKey();
  af.q = '';
  af.online = null;
  af.added = new Set();   // foods logged with + while this list is open (shown with a check)
  af.snap = null;         // the Recent order when the list opened, so rows don't jump as you add
  if (!af.tab || (af.tab === 'recent' && !S.recent.length)) af.tab = S.recent.length ? 'recent' : 'all';
  openModal(renderAddFood, { full: true });
}

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clean = (s) => s.toLowerCase().replace(/[’']/g, '');
// "bananas" -> "banana", "eggs" -> "egg" (but not "hummus" -> "hummu"... which still matches, as a prefix)
const stem = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

// Typo math (edit distance with swapped letters counting once, doubled letters collapsed) is shared with the
// exercise search - see search.js
// How many typos away a typed word is from the start of the closest food word (Infinity = too far).
// A match on the food's first word counts a little closer ("bnan" -> "Banana" before "Smoothie (... banana)").
function wordDist(w, words) {
  const allow = w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0;
  let best = Infinity;
  words.forEach((x, k) => {
    const later = k > 0 ? 0.25 : 0;
    if (x.startsWith(w)) { best = Math.min(best, later); return; }
    const cw = collapse(w); const cx = collapse(x);
    if (cw.length >= 3 && cx.startsWith(cw)) { best = Math.min(best, later + 0.1); return; }   // "spagetti", "brocolli", "cofee"
    if (!allow) return;
    for (let L = cw.length - 1; L <= cw.length + 1; L++) {
      if (L <= 0) continue;
      const d = osa(cw, cx.slice(0, L));
      if (d <= allow) best = Math.min(best, d + later);
    }
  });
  return best;
}
// The typed letters appear in order, close together, from the start of a word ("bnan" -> "banana").
// Returns where that word starts, or -1.
function inOrder(q, name) {
  for (let st = 0; st < name.length; st++) {
    if (name[st] !== q[0] || (st > 0 && /[a-z0-9]/.test(name[st - 1]))) continue;
    let i = 0; let j = st;
    for (; j < name.length && i < q.length; j++) if (name[j] === q[i]) i++;
    if (i === q.length && j - st <= q.length * 2 + 1) return st;
  }
  return -1;
}

// Returns { list, close } - close = no exact match, these are spelled-close matches
function searchLocal(q) {
  const words = clean(q).split(/[\s,]+/).filter(Boolean).map(stem);
  if (!words.length) return { list: [], close: false };
  const res = words.map((w) => new RegExp('(^|[^a-z0-9])' + reEsc(w)));
  const pool = [...S.customFoods, ...Object.values(S.foodCache), ...FOODS, ...allMenuFoods()];
  const seen = new Set();
  const foods = [];
  for (const f of pool) {
    if (!f || seen.has(f.id)) continue;
    seen.add(f.id);
    const key = clean(f.name + '|' + f.serving);
    if (seen.has(key)) continue;   // same food from two sources (built-in + fast food menu)
    seen.add(key);
    foods.push({ f, text: clean(f.name + ' ' + (f.cat || '')), name: clean(f.name), i: foods.length, d: 0 });
  }
  let hits = foods.filter((x) => res.every((r) => r.test(x.text)));
  let close = false;
  if (!hits.length) {
    close = true;
    const compact = words.join('');
    hits = foods.filter((x) => {
      const nameWords = x.name.split(/[^a-z0-9]+/).filter(Boolean);
      x.d = words.reduce((a, w) => a + wordDist(w, nameWords), 0);
      // letters typed in the right order (a missed key, like "bnan") beat a wrong letter ("bean")
      const at = compact.length >= 3 ? inOrder(compact, x.name) : -1;
      if (at >= 0) x.d = x.d === Infinity ? 1.5 + (at ? 0.25 : 0) : x.d - 0.5;
      return x.d < Infinity;
    });
  }
  // rank: fewest typos, then name starts with what you typed, then favorites and recents, then the list's own
  // order (most common foods first), then shorter (plainer) names
  const full = words.join(' ');
  const rec = new Set(S.recent);
  const fav = new Set(S.favs);
  const n0 = foods.length || 1;
  const score = (x) => {
    const tier = x.name.startsWith(full) ? 0 : x.name.startsWith(words[0]) ? 1 : 2;
    return x.d * 100 + tier * 20 - (fav.has(x.f.id) ? 8 : 0) - (rec.has(x.f.id) ? 6 : 0) + (x.i / n0) * 5 + Math.min(x.name.length, 60) / 1000;
  };
  hits.sort((a, b) => score(a) - score(b));
  return { list: hits.slice(0, 60).map((x) => x.f), close };
}

// Tap the food to pick an amount; tap + to log one serving straight away (the list stays open for the next one)
function foodRow(f) {
  const fav = S.favs.includes(f.id);
  return `<div class="row static food-row">
    <span class="f-ico-tap" data-act="pick-food" data-fid="${esc(f.id)}">${foodIco(f)}</span>
    <button class="row-main link-row" data-act="pick-food" data-fid="${esc(f.id)}"><span class="row-name">${fav ? icon('star', 12) + ' ' : ''}${esc(f.name)}</span>
    <span class="row-sub">${subLine(f.serving, f)}</span></button>
    <span class="row-num">${fmt(f.cal)}</span>
    <button class="btn sq quick-plus ${af.added && af.added.has(f.id) ? 'added' : ''}" data-act="af-plus" data-fid="${esc(f.id)}" aria-label="Add 1 serving of ${esc(f.name)}">${af.added && af.added.has(f.id) ? '✓' : '+'}</button></div>`;
}

const AF_TABS = [['recent', 'Recent'], ['favs', 'Favorites'], ['meals', 'Meals'], ['mine', 'My Foods'], ['all', 'All']];
const afTabs = () => (af.q.trim() ? '' : `<div class="tabs" role="tablist">${AF_TABS.map(([k, l]) => `<button class="tab ${af.tab === k ? 'on' : ''}" data-act="af-tab" data-tab="${k}">${l}</button>`).join('')}</div>`);
function afList() {
  let list = '';
  if (af.q.trim()) {
    const { list: res, close } = searchLocal(af.q.trim());
    list = (res.length ? (close ? `<div class="sub-head">Close matches</div>` : '') + res.map(foodRow).join('') : '<p class="empty">No matches in your foods.</p>') + renderOnline();
  } else if (af.tab === 'recent') {
    if (!af.snap) af.snap = recentFoods().map((f) => f.id);
    const r = af.snap.map(getFood).filter(Boolean);
    list = r.length ? r.map(foodRow).join('') : '<p class="empty">Foods you log show up here so re-logging is one tap.</p>';
  } else if (af.tab === 'favs') {
    const f = S.favs.map(getFood).filter(Boolean);
    list = f.length ? f.map(foodRow).join('') : '<p class="empty">Tap the star on any food to make it a favorite.</p>';
  } else if (af.tab === 'meals') {
    list = S.savedMeals.length ? S.savedMeals.map((m) => {
      const t = m.items.reduce((a, e) => ({ cal: a.cal + e.cal * e.qty, p: a.p + e.p * e.qty }), { cal: 0, p: 0 });
      return `<div class="row static"><span class="row-main"><span class="row-name">${esc(m.name)}</span><span class="row-sub">${m.items.length} items · P ${r0(t.p)}g</span></span><span class="row-num">${fmt(t.cal)}</span>
        <span class="row-btns">${btn('Add', 'add-saved-meal', { data: `data-id="${m.id}"`, cls: 'primary' })}${btn('', 'del-saved-meal', { data: `data-id="${m.id}"`, ico: 'close', cls: 'sq' })}</span></div>`;
    }).join('') : '<p class="empty">Log a meal, then tap "Save as meal" in the diary to reuse it with one tap.</p>';
  } else if (af.tab === 'mine') {
    list = (S.customFoods.length ? S.customFoods.map(foodRow).join('') : '<p class="empty">Foods you create show up here.</p>');
  } else {
    const cats = FOOD_CATEGORIES.map((c) => [c, c]);
    const cat = af.cat || 'Protein';
    list = `<div class="field-inline">${select('cat', cats, cat, { data: 'data-change="af-cat"' })}</div>` + FOODS.filter((f) => f.cat === cat).map(foodRow).join('');
  }
  return list;
}

function renderAddFood() {
  return win(`Add Food - ${esc(af.meal)}`, `
    <div class="search-row">
      <input id="af-q" class="inp grow" type="search" placeholder="Search foods..." value="${esc(af.q)}" data-input="af-q" autocomplete="off" enterkeyhint="search">
    </div>
    <div class="btn-grid af-tools">
      ${btn('AI photo', 'af-ai', { ico: 'camera' })}
      ${btn('Barcode', 'scan-barcode', { ico: 'phone' })}
      ${btn('Quick add', 'quick-add-af', { ico: 'flame' })}
      ${btn('Create food', 'create-food', { ico: 'plate' })}
    </div>
    <div id="af-tabs">${afTabs()}</div>
    <div class="tab-body list" id="af-list">${afList()}</div>
    <div class="select-meal"><span>Adding to</span> ${select('meal', MEALS.map((m) => [m, m]), af.meal, { data: 'data-change="af-meal"' })} ${af.date !== dayKey() ? `<span class="muted">${esc(prettyDay(af.date))}</span>` : ''}${btn('Done', 'modal-close', { cls: 'sheet-done' })}</div>
  `, { ico: 'burger', cls: 'full-win', close: 'modal-close' });
}

function renderOnline() {
  const o = af.online;
  if (!o || o.q !== af.q.trim()) {
    return `<div class="online-box">${btn(`Search online for "${esc(af.q.trim())}"`, 'search-online', { cls: 'primary wide' })}<p class="hint">Searches the Open Food Facts database (millions of packaged foods).</p></div>`;
  }
  // while it searches: rows the shape of the results, which take their place when they arrive
  if (o.loading) return `<div class="online-box"><div class="sub-head">Online results</div>${skLabel('Searching Open Food Facts...')}${skRows(5)}</div>`;
  if (o.error) return `<div class="online-box"><p class="empty">${esc(o.error)}</p>${btn('Try again', 'search-online')}</div>`;
  return `<div class="online-box"><div class="sub-head">Online results</div>${o.results.length ? o.results.map(foodRow).join('') : '<p class="empty">Nothing found online. Try fewer words, or Create food.</p>'}</div>`;
}

// Typing only refreshes the results below the search box. The box itself is never redrawn, so fast typing
// can't lose letters (redrawing it mid-word on a phone dropped keystrokes: "banana" became "bnan").
let qTimer;
function refreshAfList() {
  const list = document.getElementById('af-list');
  const tabs = document.getElementById('af-tabs');
  if (!list || !tabs) { drawModals(); return; }
  tabs.innerHTML = afTabs();
  list.innerHTML = afList();
}
on({
  'af-q': (el) => {
    af.q = el.value;
    clearTimeout(qTimer);
    qTimer = setTimeout(refreshAfList, 60);
  },
  'af-tab': (el) => { af.tab = el.dataset.tab; refreshAfList(); },
  'af-cat': (el) => { af.cat = el.value; refreshAfList(); },
  'af-meal': (el) => { af.meal = el.value; drawModals(); },
  'af-plus': (el) => {
    const f = getFood(el.dataset.fid) || onlineMap[el.dataset.fid] || menuFood(el.dataset.fid);
    if (!f) return;
    const id = addEntry(af.date, f, 1, af.meal), date = af.date;
    buzz(HAPTIC.press);
    toast(`Added ${esc(f.name)} to ${esc(af.meal)}`, 'check', { undo: () => { unlog(date, id); af.added.delete(f.id); refreshAfList(); } });
    af.added.add(f.id);
    rerender();   // updates the totals underneath; the list keeps its order
  },
  'pick-food': (el) => {
    const f = getFood(el.dataset.fid) || onlineMap[el.dataset.fid] || menuFood(el.dataset.fid);
    if (f) openFoodDetail(f, { date: af.date, meal: af.meal });
  },
  'quick-add-af': () => openQuickAdd(af.meal, af.date),
  'af-ai': () => openAI(af.meal, af.date),
  'create-food': () => openCreateFood({ name: af.q.trim() }),
  'search-online': () => searchOnline(af.q.trim()),
  'scan-barcode': () => openScanner(),
  'add-saved-meal': (el) => {
    const m = S.savedMeals.find((x) => x.id === el.dataset.id);
    if (!m) return;
    const d = day(af.date);
    for (const it of m.items) d.food.push({ ...it, id: uid(), meal: af.meal, t: Date.now() });
    save(); buzz(HAPTIC.success); toast(`Added "${esc(m.name)}" to ${af.meal}`);
    closeAllModals(); rerender();
  },
  'del-saved-meal': async (el) => {
    const m = S.savedMeals.find((x) => x.id === el.dataset.id);
    if (!m || !(await confirmBox(`Delete saved meal "${esc(m.name)}"?`))) return;
    S.savedMeals = S.savedMeals.filter((x) => x !== m); save(); drawModals();
  },
});

// ================= Food detail =================
const fd = { food: null, qty: 1, meal: 'Breakfast', date: dayKey(), entry: null, unit: 'srv' };

export function openFoodDetail(food, { date, meal, entry } = {}) {
  fd.food = food;
  fd.qty = entry ? entry.qty : 1;
  fd.meal = meal || mealForNow();
  fd.date = date || dayKey();
  fd.entry = entry || null;
  fd.unit = 'srv';
  openModal(renderFoodDetail);
}

// What the chosen servings actually are ("1 1/2 servings = 9 cherries (about 3/8 cup)"), shown apart from the count
const r2 = (v) => Math.round(v * 100) / 100;
const servText = (q) => `${Number.isInteger(Math.round(q * 4 * 1000) / 1000) ? fraction(q, 4) : r2(q)} serving${Math.abs(q - 1) < 1e-9 ? '' : 's'}`;
function amtLine() {
  const f = fd.food; const q = fd.qty;
  if (!f.serving || !(q > 0) || Math.abs(q - 1) < 1e-9) return '';
  return `${servText(q)} = <b>${esc(scaleServing(f.serving, q))}</b>`;
}
// Today's totals with this food added (an entry being edited is already in the totals)
function afterLine() {
  const f = fd.food; const q = fd.qty;
  const tg = targets(fd.date); const t = totals(fd.date);
  const old = fd.entry ? fd.entry.qty : 0;
  return `After this: <span class="nw">${fmt(t.cal + f.cal * (q - old))}/${fmt(tg.cal)} kcal</span> · <span class="nw">${r0(t.p + f.p * (q - old))}/${tg.p}g protein</span>`;
}
function refreshAmt(skip) {   // update the amount line, servings box, amount box and macros without redrawing (keeps typing focus)
  const m = mainAmount(fd.food.serving);
  const a = document.getElementById('fd-amt'); if (a) a.innerHTML = amtLine();
  const qi = document.getElementById('fd-qty'); if (qi && skip !== 'qty') qi.value = fd.unit === 'g' ? r0(fd.qty * fd.food.g) : r2(fd.qty);
  const ai = document.getElementById('fd-amt-in'); if (ai && m && skip !== 'amt') ai.value = r2(m.n * fd.qty);
  const box = document.getElementById('fd-macros'); if (box) box.innerHTML = fdMacros();
  const af = document.getElementById('fd-after'); if (af) af.innerHTML = afterLine();
}

function renderFoodDetail() {
  const f = fd.food;
  const q = fd.qty;
  const main0 = mainAmount(f.serving);
  // "1 bar", "1 cup": a serving IS one of the unit, so the chip sub-lines and the amount box would only repeat it
  const one = main0 && main0.n === 1;
  const main = one ? null : main0;
  const unitWord = one ? main0.short(2).replace(/^[\d.\/\s]+/, '') : 'servings';
  const fav = S.favs.includes(f.id);
  const canGram = f.g > 0;
  const qtyVal = fd.unit === 'g' ? r0(q * f.g) : Math.round(q * 100) / 100;
  return win(esc(f.name), `
    <div class="fd-head">
      ${foodIco(f, 48)}<div class="fd-head-txt"><div class="fd-serv">1 serving = ${esc(f.serving)}</div><div class="fd-amt" id="fd-amt">${amtLine()}</div>${f.cat ? `<div class="muted small">Category: ${esc(f.cat)}</div>` : ''}</div>
      <span class="fd-btns">${f.cat !== 'Fast Food' ? `<button class="btn fd-ico" data-act="fd-grocery" aria-label="Add to grocery list">${icon('cart', 18)}<small>List</small></button>` : ''}${f.id ? `<button class="btn fd-ico ${fav ? 'on' : ''}" data-act="fd-fav" aria-label="Favorite">${icon(fav ? 'star' : 'starOff', 18)}<small>${fav ? 'Fav' : 'Fav'}</small></button>` : ''}</span>
    </div>
    <div class="qty-row">
      <button class="btn sq step" data-act="fd-step" data-d="-1" aria-label="Less">-</button>
      <input id="fd-qty" class="inp qty" type="number" inputmode="decimal" step="any" value="${qtyVal}" data-input="fd-qty" aria-label="Servings">
      <button class="btn sq step" data-act="fd-step" data-d="1" aria-label="More">+</button>
      ${canGram ? `<button class="btn" data-act="fd-unit">${fd.unit === 'g' ? 'grams' : esc(unitWord)}</button>` : `<span class="unit">${esc(unitWord)}</span>`}
    </div>
    <div class="chips seg fd-chips">${[0.5, 1, 1.5, 2, 3].map((v) => `<button class="btn chip ${q === v ? 'on' : ''}" data-act="fd-set" data-v="${v}"><b>${v === 0.5 ? '1/2' : v === 1.5 ? '1 1/2' : v}</b>${main ? `<small>${esc(main.short(v))}</small>` : ''}</button>`).join('')}</div>
    ${main ? `<span class="amt-lbl">or by amount</span>
    <div class="qty-row amt-row">
      <button class="btn sq step" data-act="fd-amt-step" data-d="-1" aria-label="Less">-</button>
      <input id="fd-amt-in" class="inp qty" type="number" inputmode="decimal" step="any" value="${r2(main.n * q)}" data-input="fd-amt-in" aria-label="Amount in ${esc(main.unit)}">
      <button class="btn sq step" data-act="fd-amt-step" data-d="1" aria-label="More">+</button>
      <span class="unit">${esc(main.unit)}</span>
    </div>` : ''}
    <div class="panel sunken fd-macros" id="fd-macros">${fdMacros()}</div>
    <p class="muted small fd-after" id="fd-after">${afterLine()}</p>
    ${field('Meal', select('meal', MEALS.map((m) => [m, m]), fd.meal, { data: 'data-change="fd-meal"' }))}
    <div class="btn-row mb-pair">
      ${btn('Cancel', 'modal-close')}
      ${fd.entry ? btn('Delete', 'fd-del', { cls: 'danger-fill' }) : ''}
      ${btn(fd.entry ? 'Save' : `Add to ${fd.meal}`, 'fd-add', { cls: 'primary' })}
    </div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'burger' });
}

function fdMacros() {
  const f = fd.food; const q = fd.qty;
  return `<div class="big-cal"><b class="vt">${fmt(f.cal * q)}</b> kcal</div>
    <div class="mac3"><span class="c-p">Protein<b class="vt">${r1(f.p * q)}<small>g</small></b></span><span class="c-c">Carbs<b class="vt">${r1(f.c * q)}<small>g</small></b></span><span class="c-f">Fat<b class="vt">${r1(f.f * q)}<small>g</small></b></span></div>
    <div class="mac3 micro3">${MICROS.map(([m, l, u]) => `<span class="c-${m}">${l}<b class="vt">${known(f[m]) ? (u === 'g' ? r1(f[m] * q) : fmt(f[m] * q)) + `<small>${u}</small>` : '-'}</b></span>`).join('')}</div>`;
}

on({
  'fd-qty': (el) => {
    const v = num(el.value, 0);
    fd.qty = fd.unit === 'g' ? v / fd.food.g : v;
    refreshAmt('qty');
  },
  // by amount: "9" cherries -> 1.5 servings; - / + add or take away one cherry (or 1/4 cup, 1 oz...)
  'fd-amt-in': (el) => {
    const m = mainAmount(fd.food.serving); const v = num(el.value, 0);
    if (m && v > 0) { fd.qty = v / m.n; refreshAmt('amt'); }
  },
  'fd-amt-step': (el) => {
    const m = mainAmount(fd.food.serving); if (!m) return;
    const cur = m.n * fd.qty;
    const next = Math.max(m.step, Math.round((cur + Number(el.dataset.d) * m.step) / m.step) * m.step);
    fd.qty = next / m.n;
    drawModals();
  },
  'fd-step': (el) => {
    const d = Number(el.dataset.d);
    if (fd.unit === 'g') fd.qty = Math.max(0, (r0(fd.qty * fd.food.g) + d * 10) / fd.food.g);
    else fd.qty = Math.max(0.25, Math.round((fd.qty + d * 0.5) * 4) / 4);
    drawModals();
  },
  'fd-set': (el) => { fd.qty = Number(el.dataset.v); drawModals(); },
  'fd-unit': () => { fd.unit = fd.unit === 'g' ? 'srv' : 'g'; drawModals(); },
  'fd-meal': (el) => { fd.meal = el.value; drawModals(); },
  'fd-grocery': () => addFoodToGrocery(fd.food),
  'fd-fav': () => {
    const id = fd.food.id;
    if (S.favs.includes(id)) S.favs = S.favs.filter((x) => x !== id);
    else {
      S.favs.unshift(id);
      if (!getFood(id)) S.foodCache[id] = { ...fd.food };
    }
    save(); drawModals();
  },
  'fd-add': () => {
    const qtyEl = document.getElementById('fd-qty');
    if (qtyEl) { const v = num(qtyEl.value, 0); fd.qty = fd.unit === 'g' ? v / fd.food.g : v; }
    if (!(fd.qty > 0)) { toast('Enter an amount', 'warn'); return; }
    if (fd.entry) {
      const d = day(fd.date);
      const e = d.food.find((x) => x.id === fd.entry.id);
      if (e) { e.qty = fd.qty; e.meal = fd.meal; }
      save(); toast('Saved');
    } else {
      const id = addEntry(fd.date, fd.food, fd.qty, fd.meal), date = fd.date;
      buzz(HAPTIC.success);
      toast(`Added ${esc(fd.food.name)} (${fmt(fd.food.cal * fd.qty)} kcal)`, 'check', { undo: () => unlog(date, id) });
    }
    closeAllModals(); rerender();
  },
  'fd-del': () => { closeAllModals(); deleteEntry(fd.date, fd.entry.id); },
  'entry-del': (el) => deleteEntry(view.date, el.dataset.id),
});

// A shorter list near the bottom of the page would make the browser pull everything down to fill the gap (a jolt
// right after a delete). Keep the page's height with a spacer until the spacer has scrolled out of view.
let spacer = 0;
function holdScroll(y) {
  const app = document.getElementById('app'); if (!app) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (y <= max) return;
  spacer += Math.ceil(y - max);
  app.style.paddingBottom = `${spacer}px`;
  window.scrollTo(0, y);
}
function dropSpacer() {
  const app = document.getElementById('app'); if (!app || !spacer) return;
  if (window.scrollY + window.innerHeight <= document.documentElement.scrollHeight - spacer) { spacer = 0; app.style.paddingBottom = ''; }
}
window.addEventListener('scroll', dropSpacer, { passive: true });
window.addEventListener('hashchange', () => { spacer = 0; const app = document.getElementById('app'); if (app) app.style.paddingBottom = ''; });

// Undo for "Added ...": take that one entry back off the day
function unlog(date, id) {
  const d = day(date);
  const at = d.food.findIndex((x) => x.id === id);
  if (at >= 0) { d.food.splice(at, 1); save(); rerender(); }
}

// Delete a logged food right away; the tip offers Undo (puts it back in the same spot)
function deleteEntry(date, id) {
  const d = day(date);
  const at = d.food.findIndex((x) => x.id === id);
  if (at < 0) return;
  const [gone] = d.food.splice(at, 1);
  const y = window.scrollY;
  save(); rerender();   // no buzz here: the swipe already ticked when it passed the delete point
  holdScroll(y);
  toast(`Deleted ${esc(gone.name)}`, 'trash', {
    undo: () => { const dd = day(date); dd.food.splice(Math.min(at, dd.food.length), 0, gone); save(); rerender(); },
  });
}

// ================= Quick add / Create food =================
export function openQuickAdd(meal, date) {
  const id = 'qa';
  openModal(() => win('Quick Add', `
    <form id="${id}" onsubmit="return false">
      <p class="muted small">Know the numbers from a label or menu? Punch them in.</p>
      ${field('Name (optional)', `<input class="inp" name="name" placeholder="e.g. Team dinner">`)}
      <div class="grid2">
        ${field('Calories', numInput('cal', '', { placeholder: '0' }))}
        ${field('Protein g', numInput('p', '', { placeholder: '0' }))}
        ${field('Carbs g', numInput('c', '', { placeholder: '0' }))}
        ${field('Fat g', numInput('f', '', { placeholder: '0' }))}
        ${field('Fiber g', numInput('fib', '', { placeholder: 'optional' }))}
        ${field('Sodium mg', numInput('na', '', { placeholder: 'optional' }))}
        ${field('Potassium mg', numInput('pot', '', { placeholder: 'optional' }))}
      </div>
      ${field('Meal', select('meal', MEALS.map((m) => [m, m]), meal))}
      <div class="btn-row">${btn('Add', 'qa-save', { cls: 'primary grow', type: 'submit', data: `data-date="${date}"` })}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close' }));
}

export function openCreateFood(pre = {}, after) {
  openModal(() => win('Create Food', `
    <form id="cf" onsubmit="return false">
      ${field('Food name', `<input class="inp" name="name" value="${esc(pre.name || '')}" placeholder="e.g. Mom's lasagna">`)}
      ${field('Serving size', `<input class="inp" name="serving" value="${esc(pre.serving || '1 serving')}" placeholder="e.g. 1 cup, 1 bar">`)}
      <div class="grid2">
        ${field('Calories', numInput('cal', pre.cal ?? ''))}
        ${field('Protein g', numInput('p', pre.p ?? ''))}
        ${field('Carbs g', numInput('c', pre.c ?? ''))}
        ${field('Fat g', numInput('f', pre.f ?? ''))}
        ${field('Fiber g', numInput('fib', pre.fib ?? '', { placeholder: 'optional' }))}
        ${field('Sodium mg', numInput('na', pre.na ?? '', { placeholder: 'optional' }))}
        ${field('Potassium mg', numInput('pot', pre.pot ?? '', { placeholder: 'optional' }))}
      </div>
      <div class="btn-row">${btn('Save food', 'cf-save', { cls: 'primary grow', type: 'submit' })}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close' }));
  cfAfter = after || null;
}
let cfAfter = null;

on({
  'qa-save': (el) => {
    const v = formData(document.getElementById('qa'));
    const cal = num(v.cal); const p = num(v.p); const c = num(v.c); const f = num(v.f);
    const kcal = cal || p * 4 + c * 4 + f * 9;
    if (!kcal) { toast('Enter calories or macros', 'warn'); return; }
    addEntry(el.dataset.date || dayKey(), { id: '', name: v.name.trim() || 'Quick add', serving: 'entry', cal: kcal, p, c, f, fib: optNum(v.fib), na: optNum(v.na), pot: optNum(v.pot) }, 1, v.meal);
    buzz(HAPTIC.success); toast(`Added ${fmt(kcal)} kcal`); closeAllModals(); rerender();
  },
  'cf-save': () => {
    const v = formData(document.getElementById('cf'));
    if (!v.name.trim()) { toast('Give it a name', 'warn'); return; }
    const p = num(v.p); const c = num(v.c); const f = num(v.f);
    const food = { id: 'c:' + uid(), name: v.name.trim(), serving: v.serving.trim() || '1 serving', cal: num(v.cal) || r0(p * 4 + c * 4 + f * 9), p, c, f, fib: optNum(v.fib), na: optNum(v.na), pot: optNum(v.pot), cat: 'My Foods' };
    S.customFoods.unshift(food);
    save(); closeModal();
    if (cfAfter) { cfAfter(food); return; }
    openFoodDetail(food, { date: af.date, meal: af.meal });
  },
});

// ================= Open Food Facts =================
const OFF_FIELDS = 'code,product_name,generic_name,brands,nutriments,serving_size,serving_quantity';

function offToFood(p) {
  if (!p) return null;
  const n = p.nutriments || {};
  const name = [p.product_name || p.generic_name, (p.brands || '').split(',')[0]].filter((x) => x && x.trim()).join(' - ').trim();
  if (!name) return null;
  const sq = parseFloat(p.serving_quantity);
  const per100 = {
    cal: n['energy-kcal_100g'] ?? (n.energy_100g != null ? n.energy_100g / 4.184 : null),
    p: n.proteins_100g || 0, c: n.carbohydrates_100g || 0, f: n.fat_100g || 0,
  };
  const id = 'o:' + (p.code || uid());
  // per-serving value if the label has it, else scaled from per-100 g; null when unknown
  const micro = (key, scale, mult) => {
    const s = n[`${key}_serving`];
    const h = n[`${key}_100g`];
    const v = s != null && s !== '' ? Number(s) : h != null && h !== '' ? Number(h) * scale : null;
    return v == null || !Number.isFinite(v) ? null : Math.round(v * mult * 10) / 10;
  };
  if (n['energy-kcal_serving'] != null && sq > 0) {
    const sc = sq / 100;
    return { id, name, serving: p.serving_size || `${sq} g`, cal: r0(n['energy-kcal_serving']), p: r1(n.proteins_serving || 0), c: r1(n.carbohydrates_serving || 0), f: r1(n.fat_serving || 0),
      fib: micro('fiber', sc, 1), na: micro('sodium', sc, 1000), pot: micro('potassium', sc, 1000), g: sq, cat: 'Online' };
  }
  if (per100.cal == null) return null;
  const k = sq > 0 ? sq / 100 : 1;
  const per = (key, mult) => { const h = n[`${key}_100g`]; return h == null || h === '' || !Number.isFinite(Number(h)) ? null : Math.round(Number(h) * k * mult * 10) / 10; };
  return { id, name, serving: sq > 0 ? (p.serving_size || `${sq} g`) : '100 g', cal: r0(per100.cal * k), p: r1(per100.p * k), c: r1(per100.c * k), f: r1(per100.f * k),
    fib: per('fiber', 1), na: per('sodium', 1000), pot: per('potassium', 1000), g: sq > 0 ? sq : 100, cat: 'Online' };
}

async function fetchJSON(url, ms = 15000, signal) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  if (signal) signal.addEventListener('abort', () => ctl.abort());
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}

async function searchOnline(q) {
  if (!q) return;
  af.online = { q, loading: true, results: [] };
  refreshAfList();
  if (!navigator.onLine) { af.online = { q, error: 'You\'re offline. Try again with signal, or use Quick add.' }; refreshAfList(); return; }
  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&sort_by=unique_scans_n&fields=${OFF_FIELDS}`;
    const data = await fetchJSON(url);
    const results = (data.products || []).map(offToFood).filter(Boolean);
    results.forEach((f) => { onlineMap[f.id] = f; });
    af.online = { q, results };
  } catch (e) {
    af.online = { q, error: 'Online search is busy or unreachable right now. Try again in a minute, or use Quick add.' };
  }
  refreshAfList();
  handoff(document.querySelector('#af-list .online-box'));
}

export async function lookupBarcode(code) {
  code = String(code).replace(/\D/g, '');
  if (!code) return;
  const known = getFood('o:' + code);
  if (known) { openFoodDetail(known, { date: af.date, meal: af.meal }); return; }
  if (bcLook) return;   // one lookup at a time
  // The food's page opens right away as a skeleton with a progress bar; the real page takes its place.
  const look = bcLook = { code, ctl: new AbortController() };
  openModal(renderBcWait, { onClose: () => { look.ctl.abort(); if (bcLook === look) bcLook = null; } });
  const job = startBusy('bc-look', { label: 'Looking up', to: 0.92, ms: 2200 });
  const stillWaiting = () => { job.end(); if (bcLook !== look) return false; bcLook = null; closeModal(); return true; };
  try {
    const data = await fetchJSON(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`, 15000, look.ctl.signal);
    if (!stillWaiting()) return;   // cancelled
    const food = data && data.status === 1 ? offToFood({ ...data.product, code }) : null;
    if (food) { onlineMap[food.id] = food; openFoodDetail(food, { date: af.date, meal: af.meal }); handoff(topWin()); return; }
    toast('Not found - add it yourself', 'warn');
    openCreateFood({ name: '' }, (f) => {
      // remember the barcode so next scan finds it instantly
      const copy = { ...f, id: 'o:' + code };
      S.customFoods = S.customFoods.map((x) => (x.id === f.id ? copy : x));
      save();
      openFoodDetail(copy, { date: af.date, meal: af.meal });
    });
  } catch (e) {
    if (!stillWaiting()) return;   // cancelled: nothing to say
    toast('Lookup failed - check your connection', 'warn');
  }
}
let bcLook = null;
const topWin = () => document.querySelector('#modals .modal-wrap:last-child .win');
function renderBcWait() {
  return win('Looking up barcode', `
    <div class="fd-head" aria-hidden="true">${skBlock('sk-ico48')}<div class="fd-head-txt">${skLine(72)}${skLine(46, 'sk-sub')}</div></div>
    ${skLabel(`Finding ${bcLook ? bcLook.code : 'it'} in Open Food Facts...`)}
    ${busyStrip('bc-look')}
    <div class="qty-row" aria-hidden="true">${skBlock('sk-sq')}${skBlock('sk-inp sk-grow')}${skBlock('sk-sq')}</div>
    <div class="panel sunken fd-macros" aria-hidden="true">${skBlock('sk-big')}${skLine(94)}${skLine(78, 'sk-sub')}</div>
    <div class="btn-row">${btn('Cancel', 'bc-cancel', { cls: 'grow' })}</div>
  `, { cls: 'dialog', close: 'bc-cancel', ico: 'burger' });
}

// ================= Barcode scanner =================
let scanStop = null;
// Bundled locally (not a CDN) so no third-party script ever runs inside the app
const SCAN_LIB = 'js/vendor/html5-qrcode.min.js';

function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) { res(); return; }
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}

function openScanner() {
  openModal(() => win('Scan Barcode', `
    <div id="scan-view" class="scan-view sunken"><video id="scan-video" playsinline muted></video><div class="scan-line"></div>${scanWait('Starting camera...')}</div>
    <p class="muted small" id="scan-msg">Point the camera at the barcode.</p>
    <form onsubmit="return false" class="search-row">
      <input id="bc-in" class="inp grow" type="text" inputmode="numeric" placeholder="...or type the barcode number">
      ${btn('Go', 'bc-go', { type: 'submit' })}
    </form>
    <div class="btn-row">${btn('Close', 'scan-close')}</div>
  `, { cls: 'dialog', close: 'scan-close', ico: 'phone' }), { sticky: true, onClose: stopScan });
  setTimeout(startScan, 50);
}

function stopScan() {
  if (scanStop) { try { scanStop(); } catch (e) { /* ignore */ } scanStop = null; }
}

// The camera box shows a skeleton and what it's waiting on (the scanner, the camera permission) until the picture is live
const scanWait = (t) => `<div class="scan-wait" id="scan-wait" role="status">${skBlock('scan-sk')}<p>${icon('hourglass', 16)}<span id="scan-wait-t">${esc(t)}</span></p></div>`;
async function startScan() {
  const msg = (t) => { const m = document.getElementById('scan-msg'); if (m) m.textContent = t; };
  const waitMsg = (t) => { const w = document.getElementById('scan-wait-t'); if (w) w.textContent = t; };
  const live = () => { const w = document.getElementById('scan-wait'); if (w) w.remove(); handoff(document.getElementById('scan-view')); };
  const done = (code) => { stopScan(); closeModal(); buzz([30, 40, 30]); lookupBarcode(code); };
  try {
    if ('BarcodeDetector' in window) {
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      waitMsg('Waiting for the camera...');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const v = document.getElementById('scan-video');
      if (!v) { stream.getTracks().forEach((t) => t.stop()); return; }
      v.srcObject = stream; await v.play();
      live();
      let live = true;
      scanStop = () => { live = false; stream.getTracks().forEach((t) => t.stop()); };
      const tick = async () => {
        if (!live) return;
        try {
          const codes = await det.detect(v);
          if (codes.length) { done(codes[0].rawValue); return; }
        } catch (e) { /* keep trying */ }
        setTimeout(tick, 200);
      };
      tick();
      return;
    }
    waitMsg('Loading the scanner...');
    await loadScript(SCAN_LIB);
    const lib = window.Html5Qrcode ? window : window.__Html5QrcodeLibrary__;
    const view = document.getElementById('scan-view');
    if (!view) return;
    for (const el of view.querySelectorAll('video, .scan-line')) el.remove();
    view.insertAdjacentHTML('afterbegin', '<div id="scan-reader"></div>');
    waitMsg('Waiting for the camera...');
    const F = lib.Html5QrcodeSupportedFormats;
    const reader = new lib.Html5Qrcode('scan-reader', { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E], verbose: false });
    await reader.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 120 } }, (text) => done(text), () => {});
    scanStop = () => { reader.stop().catch(() => {}); };
    live();
    msg('Point the camera at the barcode.');
  } catch (e) {
    const w = document.getElementById('scan-wait'); if (w) w.remove();
    msg('Camera not available here - type the barcode number instead.');
  }
}

on({
  'scan-close': () => { stopScan(); closeModal(); },
  'bc-cancel': () => closeModal(),
  'bc-go': () => { const v = document.getElementById('bc-in').value; stopScan(); closeModal(); lookupBarcode(v); },
});

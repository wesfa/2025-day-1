// Water: tap to add a drink, a daily goal that rises on training days and hot days, and a sweat check
// (weigh in before and after practice to see how much to drink back).
//
// The base goal is about 2.6 L (88 oz) from drinks a day: the National Academies' adequate intake for boys
// 14-18 is 3.3 L of total water, about 2.6 L of it from drinks, and more for anyone active or in the heat.
// The sweat check uses 16-24 oz for every pound lost (high school federation and sports-medicine guidance).
import { S, save, dayType, currentWeight } from './store.js';
import { dayKey, addDays, parseDay, esc, r1, fmt, buzz, HAPTIC } from './util.js';
import { win, group, btn, on, rerender, toast, field, select, promptBox } from './ui.js';
import { icon } from './icons.js';
import { currentWeather } from './sky.js';

export const BASE_OZ = 88;
const TRAIN_OZ = 24;     // a rough extra for a practice or lift day with no sweat check
const HOT_OZ = 16;       // 85°F or hotter right now
const HOT_F = 85;
const CUP = 8;
const PER_LB = [16, 24]; // oz to drink back for each pound lost
const BOTTLES = [[16.9, '16.9 oz bottle'], [20, '20 oz bottle'], [24, '24 oz bottle'], [32, '32 oz bottle'], [40, '40 oz jug'], [64, 'Half-gallon jug']];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function W() {
  if (!S.water || typeof S.water !== 'object') S.water = {};
  const w = S.water;
  if (!w.log) w.log = {};
  if (!w.sweat) w.sweat = {};
  if (!(w.bottle > 0)) w.bottle = 16.9;
  return w;
}
export const drank = (key = dayKey()) => (W().log[key] || []).reduce((a, e) => a + (Number(e.oz) || 0), 0);

// extra goal from other features (conditioning, game day) can register here
const extras = [];
export function addWaterExtra(fn) { extras.push(fn); }

export function sweatResult(sw) {
  if (!sw || !(sw.pre > 0) || !(sw.post > 0)) return null;
  const lost = Math.max(0, sw.pre - sw.post);
  return { lost, pct: (lost / sw.pre) * 100, lo: Math.round(lost * PER_LB[0]), hi: Math.round(lost * PER_LB[1]) };
}

export function waterGoal(key = dayKey()) {
  const parts = [[BASE_OZ, 'everyday base']];
  const sw = sweatResult(W().sweat[key]);
  if (sw && sw.lost > 0) parts.push([Math.round((sw.lo + sw.hi) / 2), `drink-back from practice (${r1(sw.lost)} lb sweat)`]);
  else if (dayType(key) === 'train' || extras.some((f) => f(key))) parts.push([TRAIN_OZ, 'training day']);
  if (key === dayKey()) {
    const wx = currentWeather();
    if (wx && wx.temp != null && wx.temp >= HOT_F) parts.push([HOT_OZ, `hot out (${Math.round(wx.temp)}°F)`]);
  }
  return { oz: parts.reduce((a, p) => a + p[0], 0), parts };
}

// little pixel cups: one per 8 oz of the goal
function cups(have, goal) {
  const n = Math.max(1, Math.round(goal / CUP));
  const full = Math.min(n, Math.floor(have / CUP + 0.0001));
  const part = have / CUP - full > 0.4 && full < n;
  return `<span class="wt-cups" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i < full ? 'on' : i === full && part ? 'half' : ''}"></i>`).join('')}</span>`;
}
const bottleLabel = () => { const b = W().bottle; return `+${b % 1 ? b : fmt(b)} oz`; };

// The row on Today
export function waterRow() {
  const k = dayKey();
  const have = drank(k);
  const g = waterGoal(k);
  const done = have >= g.oz;
  return `<div class="wt-row ${done ? 'done' : ''}">
    <button class="wt-lbl" data-act="nav" data-to="#/water" aria-label="Water: ${fmt(have)} of ${fmt(g.oz)} ounces. Open water">${icon('drop', 16)}<span>Water</span><b class="vt">${fmt(have)}</b><span class="muted">/ ${fmt(g.oz)} oz</span></button>
    <span class="wt-btns">${btn('+8', 'wt-add', { cls: 'wt-add', data: `data-oz="${CUP}" aria-label="Add a cup, 8 ounces"` })}${btn(bottleLabel(), 'wt-add', { cls: 'wt-add', data: `data-oz="${W().bottle}" aria-label="Add a bottle, ${W().bottle} ounces"` })}</span>
    ${cups(have, g.oz)}
  </div>`;
}

function weekChart() {
  const n = 7;
  const days = Array.from({ length: n }, (_, i) => addDays(dayKey(), -(n - 1 - i)));
  const max = Math.max(BASE_OZ + 40, ...days.map((k) => Math.max(drank(k), waterGoal(k).oz)));
  return `<div class="wt-week">${days.map((k) => {
    const v = drank(k); const g = waterGoal(k).oz;
    const h = Math.round((v / max) * 100); const gh = Math.round((g / max) * 100);
    return `<div class="wt-day"><span class="wt-col"><i class="wt-fill ${v >= g ? 'ok' : ''}" style="height:${h}%"></i><i class="wt-goal" style="bottom:${gh}%"></i></span><span class="wt-dl">${DOW[parseDay(k).getDay()]}</span><span class="wt-dv">${v ? fmt(v) : '-'}</span></div>`;
  }).join('')}</div>`;
}

export function renderWater() {
  const k = dayKey();
  const w = W();
  const have = drank(k);
  const g = waterGoal(k);
  const left = Math.max(0, g.oz - have);
  const log = (w.log[k] || []).slice().reverse();
  const sw = w.sweat[k] || {};
  const res = sweatResult(sw);
  const bw = currentWeight();
  return win('Water', `
    <div class="wt-hero panel sunken">
      <div class="wt-big"><b class="vt">${fmt(have)}</b><span>/ ${fmt(g.oz)} oz</span></div>
      ${cups(have, g.oz)}
      <p class="wt-left">${have >= g.oz ? `${icon('check', 14)} Goal hit. Keep sipping with meals.` : `${fmt(left)} oz to go - about ${Math.ceil(left / CUP)} cup${Math.ceil(left / CUP) === 1 ? '' : 's'}.`}</p>
    </div>
    <div class="btn-row cols-3">
      ${btn('+8 oz cup', 'wt-add', { cls: 'primary', data: `data-oz="${CUP}"`, ico: 'drop' })}
      ${btn(bottleLabel(), 'wt-add', { data: `data-oz="${w.bottle}" aria-label="Add a bottle, ${w.bottle} ounces"` })}
      ${btn('Other', 'wt-other')}
    </div>
    ${log.length ? `<div class="wt-log"><span class="muted small">Today: ${log.slice(0, 10).map((e) => `${r1(e.oz)}`).join(' + ')}${log.length > 10 ? ' ...' : ''} oz</span>${btn('Undo last', 'wt-undo')}</div>` : ''}
    ${group("Today's goal", `<ul class="wt-parts">${g.parts.map(([oz, why]) => `<li><b>${fmt(oz)} oz</b> ${esc(why)}</li>`).join('')}</ul>
      <p class="muted small">Boys 14-18 need about 11 cups (2.6 L) a day from drinks, and more when you train or it's hot. Pale yellow pee = you're good.</p>`)}
    ${group('Sweat check', `
      <p>Weigh in right before practice and right after (same clothes, or none). The difference is sweat you need to put back.</p>
      <div class="grid2">
        ${field('Before practice', `<input class="inp" type="number" inputmode="decimal" step="0.1" id="wt-pre" value="${sw.pre || ''}" placeholder="${r1(bw)}" data-change="wt-sweat">`)}
        ${field('After practice', `<input class="inp" type="number" inputmode="decimal" step="0.1" id="wt-post" value="${sw.post || ''}" placeholder="lb" data-change="wt-sweat">`)}
      </div>
      ${res ? (res.lost > 0
        ? `<div class="wt-sweat ${res.pct >= 2 ? 'warn' : ''}"><b class="vt">${r1(res.lost)} lb</b> <span>of sweat (${r1(res.pct)}% of your weight)</span>
            <p>Drink <b>${fmt(res.lo)}-${fmt(res.hi)} oz</b> over the next few hours, with a salty snack or a sports drink. It's added to today's goal.</p>
            ${res.pct >= 2 ? `<p class="small">${icon('warn', 14)} Losing 2% or more hurts how you play. Drink more during practice next time - a few gulps every break.</p>` : ''}</div>`
        : `<p class="ok-line">${icon('check', 16)} No weight lost - you drank enough during practice.</p>`)
        : '<p class="muted small">Fill in both to see how much to drink back.</p>'}`)}
    ${group('Last 7 days', `${weekChart()}<p class="muted small">The line on each bar is that day's goal.</p>`)}
    ${group('Your bottle', field('The bottle button adds', select('bottle', BOTTLES.map(([v, l]) => [v, l]), w.bottle, { data: 'data-change="wt-bottle"' })))}
  `, { ico: 'drop' });
}

function add(oz) {
  const k = dayKey();
  const w = W();
  const before = drank(k);
  const g = waterGoal(k).oz;
  (w.log[k] = w.log[k] || []).push({ t: Date.now(), oz });
  // keep about 3 months of water history
  const cut = addDays(k, -92);
  for (const d of Object.keys(w.log)) if (d < cut) delete w.log[d];
  for (const d of Object.keys(w.sweat)) if (d < cut) delete w.sweat[d];
  save(); buzz(HAPTIC.press);
  const now = drank(k);
  if (before < g && now >= g) toast(`Water goal hit: ${fmt(now)} oz`, 'drop');
  rerender();
}

on({
  'wt-add': (el) => add(Number(el.dataset.oz) || CUP),
  'wt-other': async () => {
    const v = await promptBox({ title: 'Add water', label: 'Ounces', type: 'number', value: '12' });
    const oz = Number(v);
    if (oz > 0 && oz <= 128) add(oz);
    else if (v != null && v !== '') toast('Enter 1 to 128 oz', 'warn');
  },
  'wt-undo': () => {
    const L = W().log[dayKey()];
    if (L && L.length) { L.pop(); save(); rerender(); }
  },
  'wt-sweat': () => {
    const pre = Number(document.getElementById('wt-pre').value) || 0;
    const post = Number(document.getElementById('wt-post').value) || 0;
    const w = W();
    if (!pre && !post) delete w.sweat[dayKey()];
    else w.sweat[dayKey()] = { pre, post, t: Date.now() };
    const r = sweatResult(w.sweat[dayKey()]);
    if (r && (r.lost > 15 || pre < 60)) toast('Those numbers look off - check both weights', 'warn');
    save(); rerender();
  },
  'wt-bottle': (el) => { W().bottle = Number(el.value) || 16.9; save(); rerender(); },
});

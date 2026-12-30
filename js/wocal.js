// Workout calendar (Gym > History): every logged workout on a month grid. Tap a day to see what you did there.
// Copy a workout and paste it onto another day: a past day logs it (same sets), today starts it with the weights and
// reps filled in, and a future day plans it as that day's workout (and makes it a lift day in the lift plan).
import { S, save, getEx, activeWorkout, doneWorkouts, plannedLift, plannedWo, nextTemplate } from './store.js';
import { dayKey, parseDay, prettyDay, esc, fmt, uid, fmtTime, fmtLength, buzz, HAPTIC, abbr, keepDay } from './util.js';
export { abbr };
import { win, group, hint, btn, field, select, on, exLinks, openModal, closeAllModals, drawModals, rerender, toast, go } from './ui.js';
import { icon } from './icons.js';
import { setLiftDay, usualLift } from './lift.js';
import { workoutMuscles } from './strength.js';
import { miniBodySvg } from './bodymap.js';
import { startWorkout, openWorkoutDetail, volume, volCell, hhmmOf, atTime, LENGTHS, lenOptions } from './gym.js';

// a calendar day shows one small body: the side (front or back) that did the most work
const BACK = ['lats', 'upperback', 'traps', 'reardelts', 'lowerback', 'glutes', 'hams', 'calves', 'triceps'];
const sideOf = (vol) => { let b = 0, f = 0; for (const [m, v] of Object.entries(vol || {})) { if (BACK.includes(m)) b += v; else f += v; } return b > f ? 'back' : 'front'; };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const cal = { y: null, m: null };   // the month on screen (null = this month)
function shown() {
  if (cal.y == null) { const d = new Date(); cal.y = d.getFullYear(); cal.m = d.getMonth(); }
  return cal;
}
const keyOf = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const setCount = (w) => w.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
const anyLiftTime = () => Object.values((S.lift || {}).week || {}).find(Boolean) || '15:45';

// "Back Squat · Bench Press · RDL +3 more", each name a link to its exercise info
export function snapLinks(snap) {
  const ids = snap.ex.map((e) => e.ex);
  return `${exLinks(ids.slice(0, 4))}${ids.length > 4 ? ` +${ids.length - 4} more` : ''}`;
}

// ---- copy / paste ----
// A copy keeps the exercises and the sets you actually did (weight, reps, RPE) plus when and how long
function snapshot(w) {
  return {
    name: w.name, tid: w.tid || null, from: w.date, time: hhmmOf(w.start),
    len: w.end ? Math.max(10, Math.round((w.end - w.start) / 60000)) : 60,
    ex: w.ex.filter((e) => e.sets.some((s) => s.done)).map((e) => ({
      ex: e.ex, tr: e.tr || '', target: e.target || '',
      sets: e.sets.filter((s) => s.done).map((s) => ({ w: s.w, r: s.r, ...(s.rpe ? { rpe: s.rpe } : {}) })),
    })),
  };
}
// Workout entries from a copy: done = already did it (a past day), otherwise filled in and ready to check off
function entries(snap, done) {
  return snap.ex.map((e) => ({
    ex: e.ex, tr: e.tr || '', target: e.target || '', ts: e.sets.length,
    sets: e.sets.map((s) => ({ w: s.w, r: s.r, ...(done && s.rpe ? { rpe: s.rpe } : {}), done })),
  }));
}
const lens = (len) => lenOptions(len);

// ---- the month grid ----
export function calendarGroup() {
  const { y, m } = shown();
  const today = dayKey();
  const first = new Date(y, m, 1).getDay();
  const n = new Date(y, m + 1, 0).getDate();
  const prefix = keyOf(y, m, 1).slice(0, 8);
  const by = {};
  for (const w of doneWorkouts()) if (w.date.startsWith(prefix)) (by[w.date] = by[w.date] || []).unshift(w);   // oldest first
  const clip = S.woClip;
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span class="cal-c blank"></span>';
  for (let d = 1; d <= n; d++) {
    const k = keyOf(y, m, d);
    const ws = by[k] || [];
    const plan = k >= today ? plannedWo(k) : null;
    const lift = k >= today && !ws.length && !plan && plannedLift(k);
    const cls = ['cal-c', ws.length ? 'has' : '', plan ? 'plan' : '', lift ? 'lift' : '', k === today ? 'today' : '', k > today ? 'future' : '', clip && clip.from === k ? 'src' : ''].filter(Boolean).join(' ');
    // a trained day shows a tiny front + back body with the muscles it hit lit up
    const mv = ws.length ? workoutMuscles(...ws) : null;
    const tag = mv && mv.sets ? `<span class="cal-bodies">${miniBodySvg(sideOf(mv.vol), mv.vol)}</span>${ws.length > 1 ? '<b class="cal-x2">x2</b>' : ''}`
      : ws.length ? `<b class="cal-tag">${esc(abbr(ws[0].name))}</b>` : plan ? `<b class="cal-tag">${esc(abbr(plan.name))}</b>` : lift ? '<i class="cal-dot"></i>' : '';
    const src = clip && clip.from === k;   // the day the copy came from: solid amber + a copy mark (dashed = planned)
    const label = `${prettyDay(k)}${ws.length ? `: ${ws.map((w) => w.name).join(', ')}` : plan ? `: planned ${plan.name}` : lift ? ': lift day' : ''}${src ? ' (copied)' : ''}`;
    cells += `<button class="${cls}" data-act="cal-day" data-k="${k}" aria-label="${esc(label)}">${src ? `<i class="cal-srcico">${icon('copy', 10)}</i>` : ''}<span class="cal-n">${d}</span>${tag}</button>`;
  }
  const all = Object.values(by).flat();
  const sets = all.reduce((a, w) => a + setCount(w), 0);
  const vol = all.reduce((a, w) => a + Math.round(volume(w)), 0);   // same rounding as each workout's own number
  const now = new Date();
  const isNow = y === now.getFullYear() && m === now.getMonth();
  return `<div class="cal" id="wo-cal">
    ${clip ? `<div class="cal-clip">${icon('copy', 14)}<span>Copied <b>${esc(clip.name)}</b> <span class="muted">(${esc(prettyDay(clip.from, { short: true }))})</span>. Tap a day to paste it.</span><button class="btn" data-act="clip-clear">Clear</button></div>` : ''}
    <div class="cal-head">
      <button class="btn sq" data-act="cal-step" data-d="-1" aria-label="Previous month">${icon('left', 10)}</button>
      <button class="btn grow cal-title" data-act="cal-step" data-d="0" aria-label="${MONTHS[m]} ${y}${isNow ? '' : ' - go to this month'}">${MONTHS[m]} ${y}</button>
      <button class="btn sq" data-act="cal-step" data-d="1" aria-label="Next month">${icon('right', 10)}</button>
    </div>
    <div class="cal-grid">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<span class="cal-dow">${x}</span>`).join('')}${cells}</div>
    <p class="cal-sum small">${all.length ? `<b>${all.length}</b> workout${all.length > 1 ? 's' : ''} · <b>${sets}</b> sets · <b>${fmt(vol)}</b> lb` : '<span class="muted">No workouts logged this month.</span>'}</p>
    <p class="cal-key muted small"><span><i class="ck has"></i>trained</span><span><i class="ck plan"></i>planned</span><span><i class="ck lift"></i>lift day</span>${clip ? '<span><i class="ck src"></i>copied</span>' : ''}</p>
    ${clip ? '' : hint('wocal', 'Tap a day to open its workout - <b>Edit</b> to change sets, <b>Copy</b> to reuse it on another day.')}
  </div>`;
}

// ---- one day ----
let dayK = null;
function openDay(k) { dayK = k; openModal(renderDay); }
function renderDay() {
  const k = dayK;
  const today = dayKey();
  const ws = doneWorkouts().filter((w) => w.date === k).reverse();
  const plan = k >= today ? plannedWo(k) : null;
  const clip = S.woClip;
  const act = activeWorkout();
  const t = plannedLift(k);
  const logged = ws.length ? group(ws.length > 1 ? `Logged (${ws.length})` : 'Logged', `<div class="list">${ws.map((w) => `
      <button class="row" data-act="view-workout" data-id="${w.id}">
        <span class="row-main"><span class="row-name">${esc(w.name)}</span><span class="row-sub">${fmtTime(hhmmOf(w.start))} · ${fmtLength(w.end - w.start)} · ${setCount(w)} sets</span></span>
        <span class="row-num">${volCell(w)}</span>
      </button>`).join('')}</div><p class="muted small">Tap one to see every set, edit it or copy it.</p>`) : '';
  const planned = plan ? group('Planned', `<p><b>${esc(plan.name)}</b> <span class="muted small">(copy of ${esc(prettyDay(plan.from, { short: true }))})</span></p>
      <p class="muted small ex-line">${snapLinks(plan)}</p>
      <div class="btn-row">${k === today && !act ? btn('Start it', 'start-planned', { cls: 'primary grow', ico: 'dumbbell', data: `data-k="${k}"` }) : ''}${btn('Remove', 'plan-del', { cls: 'danger', data: `data-k="${k}"` })}</div>`) : '';
  const lifted = S.workouts.some((w) => w.date === k);
  const status = lifted ? `<p class="muted small">${icon('dumbbell', 12)} Training day - you logged a workout.</p>`
    : k >= today ? `<p class="muted small">${t ? `${icon('dumbbell', 12)} Lift day at ${fmtTime(t)} in your lift plan.` : 'Rest day in your lift plan.'}</p>` : '';
  const empty = !ws.length && !plan ? `<p class="empty">${k > today ? (t ? 'No workout picked for this lift yet.' : 'Nothing planned.') : k === today ? 'No workout logged yet.' : 'No workout logged.'}</p>` : '';
  const paste = clip ? pasteBox(k, clip, act)
    : k < today && !act && !ws.length ? `<div class="btn-row">${btn('Log a workout for this day', 'past-open', { ico: 'dumbbell', cls: 'grow', data: `data-k="${k}"` })}</div>` : '';
  return win(esc(prettyDay(k)), `${status}${empty}${logged}${planned}${paste}
    <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>`, { cls: 'dialog', close: 'modal-close', ico: 'calendar' });
}

function pasteBox(k, c, act) {
  const today = dayKey();
  const what = `<p class="cp-what">${icon('copy', 14)}<span><b>${esc(c.name)}</b> <span class="muted">from ${esc(prettyDay(c.from, { short: true }))}</span></span></p>
    <p class="muted small ex-line">${snapLinks(c)}</p>`;
  const timeForm = (time) => `<form id="cp-f" onsubmit="return false"><div class="grid2">
      ${field('Started at', `<input class="inp" type="time" name="time" value="${time}">`)}
      ${field('Took about', select('len', lens(c.len), c.len))}</div></form>`;
  if (k > today) {
    const t = plannedLift(k) || usualLift(parseDay(k).getDay()) || anyLiftTime();
    const old = plannedWo(k);
    return group('Paste here', `${what}
      <form id="cp-f" onsubmit="return false">${field('Lift at', `<input class="inp" type="time" name="time" value="${t}">`)}</form>
      <p class="muted small">It becomes that day's workout on Gym and Today, with the same weights and reps filled in${plannedLift(k) ? '' : ', and makes it a lift day'}.${old ? ` Replaces ${esc(keepDay(old.name))}.` : ''}</p>
      <div class="btn-row">${btn('Plan it', 'cp-plan', { cls: 'primary grow', ico: 'calendar', data: `data-k="${k}"` })}</div>`);
  }
  if (k === today) {
    const pw = plannedWo(k); const nt = nextTemplate();
    const replaces = act ? '' : pw ? pw.name : plannedLift(k) && nt && nt.name !== c.name ? nt.name : '';   // what Gym would have started
    const st = Math.max(parseDay(today).getTime(), Date.now() - c.len * 60000);
    const earlier = hhmmOf(st);
    return group('Paste here', `${what}
      <div class="btn-row">${act ? btn('Add to my workout', 'cp-append', { cls: 'primary grow', ico: 'dumbbell' }) : btn('Start it now', 'cp-start', { cls: 'primary grow', ico: 'dumbbell' })}</div>
      <p class="muted small">${act ? `Adds these exercises to ${esc(keepDay(act.name))}, with the sets filled in.` : `Same weights and reps filled in - check sets off as you go (change any number first).${replaces ? ` Replaces <b>${esc(keepDay(replaces))}</b> today.` : ''}`}</p>
      ${act ? '' : `<details class="cp-more"><summary>Already did it today? Log it</summary>${timeForm(c.time <= earlier ? c.time : earlier)}
        <div class="btn-row">${btn('Log it as done', 'cp-log', { cls: 'grow', ico: 'check', data: `data-k="${k}"` })}</div></details>`}`);
  }
  return group('Paste here', `${what}${timeForm(c.time)}
    <p class="muted small">Logs it as done on ${esc(prettyDay(k))} with the same sets. Did some numbers differ? Use Edit sets first.</p>
    <div class="btn-row">${btn('Log it as done', 'cp-log', { cls: 'primary grow', ico: 'check', data: `data-k="${k}"` })}${act ? '' : btn('Edit sets first', 'cp-edit', { data: `data-k="${k}"` })}</div>`);
}
function readCp(k) {
  const f = document.getElementById('cp-f');
  const time = (f && f.elements.time.value) || (S.woClip && S.woClip.time) || '15:45';
  const len = f && f.elements.len ? Number(f.elements.len.value) || 60 : 60;
  const start = atTime(k, time);
  if (start > Date.now()) { toast("That time hasn't happened yet", 'warn'); return null; }
  return { time, len, start };
}

on({
  'cal-step': (el) => {
    const d = Number(el.dataset.d);
    if (!d) { cal.y = null; shown(); } else { const t = new Date(shown().y, cal.m + d, 1); cal.y = t.getFullYear(); cal.m = t.getMonth(); }
    rerender();
  },
  // a day with one workout opens it straight away (its exercises and sets, with Edit and Copy);
  // while something's copied, a day opens the paste options instead
  'cal-day': (el) => {
    const k = el.dataset.k;
    const ws = doneWorkouts().filter((w) => w.date === k);
    if (!S.woClip && ws.length === 1) openWorkoutDetail(ws[0].id); else openDay(k);
  },
  'wo-copy': (el) => {
    const w = S.workouts.find((x) => x.id === el.dataset.id); if (!w) return;
    S.woClip = snapshot(w); save();
    buzz(HAPTIC.success); closeAllModals();
    if (location.hash !== '#/gym') go('#/gym'); else rerender();
    setTimeout(() => { const c = document.getElementById('wo-cal'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80);
    // (no toast: the banner over the calendar says what's copied and what to do)
  },
  'clip-clear': () => { S.woClip = null; save(); rerender(); drawModals(); },
  // past day (or earlier today): logged as done with the same sets
  'cp-log': (el) => {
    const k = el.dataset.k; const c = S.woClip; if (!c) return;
    const v = readCp(k); if (!v) return;
    S.workouts.push({ id: uid(), date: k, start: v.start, end: v.start + v.len * 60000, tid: c.tid || null, name: c.name, ex: entries(c, true), notes: '' });
    save(true); buzz(HAPTIC.success); closeAllModals(); rerender();
    toast(`Logged ${esc(c.name)} on ${prettyDay(k)}`, 'check');
  },
  // past day, but some numbers were different: open it in the logger first
  'cp-edit': (el) => {
    const k = el.dataset.k; const c = S.woClip; if (!c) return;
    if (activeWorkout()) { toast('Finish or discard the workout you have going first', 'warn'); return; }
    const v = readCp(k); if (!v) return;
    closeAllModals();
    startWorkout(null, { date: k, start: v.start, len: v.len }, { name: c.name, tid: c.tid, ex: entries(c, true) });
    toast(`Change anything, then Finish to log it for ${prettyDay(k)}`, 'calendar');
  },
  'cp-start': () => {
    const c = S.woClip; if (!c) return;
    closeAllModals();
    startWorkout(null, null, { name: c.name, tid: c.tid, ex: entries(c, false) });
  },
  'cp-append': () => {
    const c = S.woClip; const w = activeWorkout(); if (!c || !w) return;
    w.ex.push(...entries(c, false));
    save(true); closeAllModals();
    if (location.hash !== '#/workout') go('#/workout'); else rerender();
    toast(`Added ${c.ex.length} exercise${c.ex.length > 1 ? 's' : ''}`, 'dumbbell');
  },
  // future day: that day's workout (Gym's Next up, Today, the time-to-lift push) and a lift day
  'cp-plan': (el) => {
    const k = el.dataset.k; const c = S.woClip; if (!c) return;
    const f = document.getElementById('cp-f');
    const t = (f && f.elements.time.value) || plannedLift(k) || anyLiftTime();
    S.lift.wo = S.lift.wo || {};
    for (const x of Object.keys(S.lift.wo)) if (x < dayKey()) delete S.lift.wo[x];   // days gone by
    S.lift.wo[k] = JSON.parse(JSON.stringify(c));
    setLiftDay(k, t);   // saves, and the lift notifications follow
    buzz(HAPTIC.success); closeAllModals(); rerender();
    toast(`${esc(c.name)} planned for ${prettyDay(k)} at ${fmtTime(t)}`, 'calendar');
  },
  'plan-del': (el) => {
    if (S.lift.wo) delete S.lift.wo[el.dataset.k];
    save(true); rerender(); drawModals();
    toast('Planned workout removed', 'trash');
  },
  'start-planned': (el) => {
    const k = el.dataset.k || dayKey(); const p = plannedWo(k); if (!p) return;
    closeAllModals();
    startWorkout(null, null, { name: p.name, tid: p.tid, ex: entries(p, false), plan: k });
  },
});

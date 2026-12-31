// Gym: program, workout logger, history, exercise library, plate calculator.
import { S, save, getEx, allExercises, activeWorkout, doneWorkouts, lastSetsFor, nextTemplate, plannedLift, plannedWo, currentWeight } from './store.js';
import { EX_CATS, SET_LABELS, DEFAULT_TEMPLATES } from './program.js';
import { e1rm } from './calc.js';
import { BARS, BAR_KIND, BAR_PLATES, barForExercise, platesFor, dbSet, ladder, nearest } from './plates.js';
import { barArt } from './barart.js';
import { skLine } from './wait.js';
import { rank } from './search.js';
import { dayKey, addDays, parseDay, prettyDay, esc, r0, num, fmt, uid, fmtDuration, fmtLength, nwPairs, buzz, HAPTIC, toMin, fmtTime, inSentence } from './util.js';
import { win, group, hint, btn, field, select, on, actions, exLink, exLinks, openModal, closeModal, closeAllModals, rerender, drawModals, toast, confirmBox, msgBox, beep, unlockAudio, formData, go } from './ui.js';
import { icon } from './icons.js';
import { MUSCLES, EQUIPMENT, EX_META, ALIASES, isAssist, exSearchDoc } from './exlib.js';
import { exerciseRanks, isRanked, workoutMuscles, mainMuscles, helperMuscles } from './strength.js';
import { bodySvg, radarSvg, HEAT } from './bodymap.js';
import { badge, openRankDetail } from './ranks.js';
import { coach, RPE_LEFT, rangeText, fmtSet } from './coach.js';
import { liftPlanGroup } from './lift.js';
import { calendarGroup, snapLinks } from './wocal.js';
import './swipe.js';
import { openShare } from './share.js';
import { exAnimHtml, startExAnim } from './exanim.js';
import { thumbHtml } from './exthumb.js';
import { cheerWorkout } from './cheer.js';
import { tonightPlan, shortNight, hm } from './sleep.js';
import { readiness } from './checkin.js';

// After a set is checked off, a one-tap "how hard was that?" row opens under it
let rpeAsk = null;   // { i, j }
// How many sets this exercise is meant to get (the coach's plan, else the program's)
function plannedSets(w, i) {
  const e = w.ex[i];
  const co = coach(w, i);
  if (co) return co.sets;
  return Number(e.ts) || Number(String(e.target || '').split('x')[0]) || 0;
}
// After a set is checked off, the next row appears by itself (its grey numbers come from the coach once you rate it)
function addNextRow(w, i) {
  if (w.edit) return;   // editing a finished workout: add sets yourself with + Add set
  const e = w.ex[i];
  if (e.sets.some((s) => !s.done)) return;
  const done = e.sets.filter((s) => s.done).length;
  const co = coach(w, i);
  const more = co ? (co.next && !co.enough && (done < co.sets || /one more set/.test(co.advice))) : done < plannedSets(w, i);
  if (!more) return;
  const last = e.sets[e.sets.length - 1] || { w: '', r: '' };
  e.sets.push(co ? { w: '', r: '', done: false } : { w: last.w, r: last.r, done: false });
}

const firstNum = (s) => { const m = String(s || '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : ''; };

// ================= Gym home =================
export function renderGym() {
  const act = activeWorkout();
  const next = nextTemplate();
  const hist = doneWorkouts().slice(0, 8);
  const todayDone = doneWorkouts().filter((w) => w.date === dayKey());

  const planned = plannedWo(dayKey());
  const top = act
    ? act.edit ? group('Editing a workout', `<p><b>${esc(act.name)}</b> - ${esc(prettyDay(act.date))}</p>${btn('Keep editing', 'go-workout', { cls: 'primary wide' })}`)
    : group('Workout in progress', `<p><b>${esc(act.name)}</b> - ${act.past ? `logging it for ${esc(prettyDay(act.date))}` : `started ${fmtLength(Date.now() - act.start)} ago`}</p>${btn(act.past ? 'Keep logging' : 'Resume workout', 'go-workout', { cls: 'primary wide' })}`)
    : group('Next up', `
        ${todayDone.length ? `<p class="ok-line">${icon('check', 16)} Already trained today: ${esc(todayDone.map((w) => w.name).join(', '))}</p>` : ''}
        ${planned ? `<p class="next-name">${esc(planned.name)}</p><p class="muted small ex-line">${icon('copy', 12)} Pasted for today · ${snapLinks(planned)}</p>
        ${btn('Start workout', 'start-planned', { cls: 'primary wide', data: `data-k="${dayKey()}"`, ico: 'dumbbell' })}`
        : next ? `<p class="next-name">${esc(next.name)}</p><p class="muted small ex-line">${exLinks(next.items.map((i) => i.ex))}</p>
        ${btn('Start workout', 'start-tpl', { cls: 'primary wide', data: `data-id="${next.id}"`, ico: 'dumbbell' })}` : '<p>No program days yet.</p>'}
        <div class="btn-row cols-11">${btn('AI workout', 'aiwo-open', { ico: 'star' })}${btn('Past workout', 'past-open', { ico: 'calendar' })}</div>`);

  const prog = S.templates.map((t) => `
    <button class="row" data-act="tpl-menu" data-id="${t.id}" aria-label="${esc(t.name)}: start or edit">
      <span class="row-main"><span class="row-name">${esc(t.name)}</span><span class="row-sub">${t.items.length} exercises</span></span>
      <span class="row-go" aria-hidden="true">▸</span>
    </button>`).join('');

  const histRows = hist.length ? hist.map((w) => `
    <button class="row" data-act="view-workout" data-id="${w.id}">
      <span class="row-main"><span class="row-name">${esc(w.name)}</span><span class="row-sub">${esc(prettyDay(w.date))} · ${fmtLength(w.end - w.start)} · ${w.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0)} sets</span></span>
      <span class="row-num">${volCell(w)}</span>
    </button>`).join('') : '<p class="empty">Finished workouts show up here.</p>';

  return win('Gym - D-Line Program', `
    ${top}
    ${liftPlanGroup()}
    ${group('My program (DE / DT)', prog + `<div class="btn-row">${btn('+ New day', 'new-tpl')}${btn('Empty workout', 'start-empty', { disabled: !!act })}</div>`)}
    ${group('Tools', `<div class="btn-grid">
      ${btn('Exercises', 'ex-library', { ico: 'book' })}
      ${btn('Plates', 'plate-calc', { ico: 'plate' })}
      ${btn('PRs', 'show-prs', { ico: 'trophy' })}
      ${btn('Rest timer', 'rest-start', { ico: 'hourglass', data: 'data-s="90"' })}
    </div>`)}
    ${group('History', calendarGroup() + `<h3 class="cal-sub">Recent</h3><div class="list">${histRows}</div>`)}
  `, { ico: 'dumbbell' });
}

// Estimated max and load of a set; on an assist machine that's bodyweight minus the assistance
const loadOf = (exId, s) => (isAssist(exId) ? Math.max(0, currentWeight() - num(s.w)) : num(s.w));
const setE1 = (exId, s) => e1rm(loadOf(exId, s), s.r);
const wTxt = (exId, s) => (isAssist(exId) ? `${num(s.w)} assist` : s.w);

export function volume(w) {
  let v = 0;
  for (const e of w.ex) {
    const t = getEx(e.ex).type;
    if (t !== 'weight') continue;
    for (const s of e.sets) if (s.done) v += loadOf(e.ex, s) * num(s.r);
  }
  return v;
}
// The number at the right of a workout row: pounds moved, or "no weights" for a conditioning/bodyweight session
export const volCell = (w) => (volume(w) ? `${fmt(volume(w))}<small> lb</small>` : '<small class="muted">no weights</small>');

function makeExEntry(exId, sets = 3, reps = '') {
  return { ex: exId, target: reps ? `${sets} x ${reps}` : '', sets: Array.from({ length: sets }, () => ({ w: '', r: '', done: false })), tr: reps };
}

// Swap exercise i of the live workout for another one in a single step: it keeps its place in the list and
// its planned sets x reps; only sets already logged on the old exercise are dropped (after asking).
function replaceInWorkout(i) {
  const w = activeWorkout(); const e = w && w.ex[i]; if (!e) return;
  const old = getEx(e.ex);
  openExPicker(async ([id]) => {
    if (id === e.ex) { closeAllModals(); return; }
    const done = e.sets.filter((x) => x.done).length;
    if (done && !(await confirmBox(`You've logged ${done} set${done > 1 ? 's' : ''} of ${esc(old.name)}. Replace it anyway? Those sets go too.`, 'Replace exercise', 'Replace'))) return;
    const n = Math.max(1, e.sets.length);
    w.ex[i] = { ...e, ex: id, sets: Array.from({ length: n }, () => ({ w: '', r: '', done: false })) };
    rpeAsk = null; save(); closeAllModals(); rerender();
    flashBlocks(i, 1);
  }, { single: true, replaceOf: e.ex, title: `Replace ${old.name}` });
}
// Scroll to exercise blocks [from, from + n) and flash them so you can see what changed
function flashBlocks(from, n) {
  const blocks = [...document.querySelectorAll('.ex-block')].slice(from, from + n);
  if (!blocks.length) return;
  blocks[0].scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  for (const b of blocks) b.classList.add('ex-new');
  setTimeout(() => document.querySelectorAll('.ex-new').forEach((b) => b.classList.remove('ex-new')), 1600);
}

// past = { date, start, len } to log a session you already did (yesterday, last week...): same logger, no rest timer,
// saved under that date with that start time and length
// copy = { name, tid, ex } starts a pasted workout with its sets already filled in (see wocal.js)
// Short version - the "if-then" backup for a cramped day: the main lifts only, fewer sets.
// Main = ranked weight lifts first (in program order), then whatever comes next. Exercises that already
// have a set checked off always stay.
export const SHORT_LIFTS = 3;
export const SHORT_SETS = 3;
export const BACKUP_IFS = ['practice runs late', "I'm short on time", "I'm wiped out", 'I get home late'];
export function shortPick(ids) {
  const main = ids.map((id, i) => i).filter((i) => isRanked(ids[i]) && getEx(ids[i]).type === 'weight');
  const pick = main.slice(0, SHORT_LIFTS);
  for (let i = 0; i < ids.length && pick.length < SHORT_LIFTS; i++) if (!pick.includes(i)) pick.push(i);
  return new Set(pick);
}
export function makeShort(w) {
  const keep = shortPick(w.ex.map((e) => e.ex));
  w.ex = w.ex.filter((e, i) => keep.has(i) || e.sets.some((s) => s.done)).map((e) => {
    if (e.sets.some((s) => s.done)) return e;
    const ts = Math.min(e.ts || SHORT_SETS, SHORT_SETS);
    return { ...e, ts, target: e.target ? e.target.replace(/^\d+(?= x )/, String(ts)) : e.target, sets: e.sets.slice(0, Math.max(1, Math.min(e.sets.length, ts))) };
  });
  w.short = true;
  return w;
}
const shortMin = (n) => Math.round((n * SHORT_SETS * 2.5 + 5) / 5) * 5;   // ~2.5 min a set plus warm-up

export function startWorkout(tpl, past = null, copy = null, opts = {}) {
  if (activeWorkout()) { go('#/workout'); return; }
  const w = {
    id: uid(), date: past ? past.date : dayKey(), start: past ? past.start : Date.now(), end: null, ...(past ? { past: { len: past.len } } : {}),
    tid: copy ? copy.tid || null : tpl ? tpl.id : null, name: copy ? copy.name : tpl ? tpl.name : 'Workout',
    ex: copy ? copy.ex : tpl ? tpl.items.map((i) => ({ ...makeExEntry(i.ex, 1, i.reps), target: i.reps ? `${i.sets} x ${i.reps}` : '', ts: i.sets })) : [], notes: '',
    ...(copy && copy.plan ? { plan: copy.plan } : {}),   // started from a workout pasted onto this day
  };
  if (opts.short) makeShort(w);
  S.workouts.push(w);
  S.activeId = w.id;
  save(true);
  unlockAudio();
  go('#/workout');
}

on({
  'go-workout': () => go('#/workout'),
  'start-tpl': (el) => startWorkout(S.templates.find((t) => t.id === el.dataset.id)),
  'start-short': (el) => startWorkout(S.templates.find((t) => t.id === el.dataset.id), null, null, { short: true }),
  'wo-short': () => {
    const w = activeWorkout(); if (!w) return;
    const before = JSON.parse(JSON.stringify(w.ex));
    makeShort(w); save(true); rerender();
    toast(`Short version: ${w.ex.length} lifts, about ${shortMin(w.ex.length)} min`, 'hourglass', { undo: () => { w.ex = before; delete w.short; save(true); rerender(); } });
  },
  'start-empty': () => startWorkout(null),
  // Claude builds one from your gear, what's recovered and what's lacking (loaded only when you open it)
  'aiwo-open': () => import('./aiwo.js').then((m) => m.openAIWorkout()).catch(() => toast('Couldn\'t open the AI workout builder. Check your signal and try again.', 'warn')),
  'past-open': (el) => openPast(el.dataset.k || undefined),
  'past-start': () => {
    const v = readPast(); if (!v) return;
    closeModal();
    startWorkout(v.tid === 'empty' ? null : S.templates.find((t) => t.id === v.tid) || null, v);
    // (no toast: the logger's own banner says which day)
  },
  'past-update': (el) => {   // change the date / time / length of a workout (one being logged, or one in history)
    const w = S.workouts.find((x) => x.id === el.dataset.id); const v = readPast(); if (!w || !v) return;
    const len = w.end ? w.end - w.start : (w.past ? w.past.len : 60) * 60000;
    w.date = v.date; w.start = v.start;
    if (w.end) w.end = v.start + (v.len ? v.len * 60000 : len); else if (w.past) w.past.len = v.len;
    save(true); closeModal(); rerender(); drawModals();
    toast(`Moved to ${prettyDay(v.date)}`, 'calendar');
  },
  'view-workout': (el) => openWorkoutDetail(el.dataset.id),
  'wo-share': (el) => shareWorkout(el.dataset.id),
  'ex-library': () => openExPicker(null),
  'plate-calc': (el) => openPlates(num(el.dataset.w)),
  'show-prs': () => openPRs(),
  'edit-tpl': (el) => openTplEditor(el.dataset.id),
  // a program day: one row, and Start / Edit behind it (the next day already has its own Start workout button)
  'tpl-menu': async (el) => {
    const t = S.templates.find((x) => x.id === el.dataset.id); if (!t) return;
    const busy = !!activeWorkout();
    const v = await msgBox({ title: t.name, ico: 'dumbbell', stack: true,
      text: `<div class="tpl-ex">${t.items.map((i, n) => `<button class="row" data-act="ex-info" data-id="${esc(i.ex)}" aria-label="${esc(getEx(i.ex).name)}, exercise info"><span class="row-main"><span class="row-name">${n + 1}. ${esc(getEx(i.ex).name)}</span><span class="row-sub">${i.sets} x ${esc(String(i.reps))}</span></span><span class="row-go" aria-hidden="true">${icon('book', 14)}</span></button>`).join('')}</div>${busy ? '<p>Finish the workout in progress first to start another.</p>' : ''}`,
      buttons: [...(busy ? [] : [['Start this day', 'start', 'primary']]), ['Edit this day', 'edit'], ['Cancel', false]] });
    if (v === 'start') startWorkout(t);
    else if (v === 'edit') openTplEditor(t.id);
  },
  'new-tpl': () => {
    const t = { id: 't' + uid(), name: `Day ${S.templates.length + 1} - Custom`, items: [] };
    S.templates.push(t); save(); openTplEditor(t.id);
  },
});

// ================= Workout logger =================
export function renderWorkout() {
  const w = activeWorkout();
  if (!w) {
    return win('Workout', `<p>No workout running.</p>${btn('Go to Gym', 'nav', { data: 'data-to="#/gym"', cls: 'primary' })}`, { ico: 'dumbbell' });
  }
  const ranks = Object.fromEntries(exerciseRanks(w.id).map((x) => [x.exId, x]));
  const blocks = w.ex.map((e, i) => {
    const ex = getEx(e.ex);
    const rk = ranks[e.ex];
    let [l1, l2] = SET_LABELS[ex.type] || SET_LABELS.weight;
    if (ex.type === 'weight' && EX_META[e.ex] && EX_META[e.ex].db) l1 = 'lb each';   // weight of ONE dumbbell
    if (isAssist(e.ex)) l1 = 'assist';   // assist machine: the help, less = harder
    // jumps: no added weight. Editing a timed/distance drill that was logged with no weight (hand fighting,
    // sprints): leave the lb column blank instead of a row of empty boxes
    const noLoad = (ex.type === 'body' && ex.cat === 'Power') || (!!w.edit && (ex.type === 'time' || ex.type === 'dist') && !e.sets.some((s) => num(s.w)));
    if (noLoad) l1 = '';
    const last = lastSetsFor(e.ex, w.id, w.start);
    const co = w.edit ? null : coach(w, i);   // editing a finished workout: no live coaching, just the numbers
    const sug = co || w.edit ? null : overload(ex, e, last);
    const lastDone = e.sets.reduce((a, s, j) => (s.done ? j : a), -1);
    const rating = co && rpeAsk && rpeAsk.i === i && rpeAsk.j === lastDone && !e.sets[lastDone].rpe;
    const ghost = co && co.next && !co.enough && !rating ? co.next : null;
    // SET | PREV (same set last time) | weight | reps | RPE | done. Fields start empty - you type what you did,
    // or tap the check to take the coach's grey suggestion.
    const rows = e.sets.map((s, j) => {
      const ls = last ? last.sets[j] : null;
      const prev = ls ? (num(ls.w) ? `${ls.w} x ${ls.r}` : `${ls.r}`) : '-';
      const ph = !s.done && ghost ? ghost : null;
      const asking = rpeAsk && rpeAsk.i === i && rpeAsk.j === j && s.done;
      return `<div class="set-swipe swipe-row" data-i="${i}" data-j="${j}">
        <button class="set-trash swipe-trash" data-act="set-del" data-i="${i}" data-j="${j}" aria-label="Delete set ${j + 1}">${icon('trash', 20)}</button>
        <div class="set swipe-front ${s.done ? 'done' : ''}">
          <span class="set-n">${j + 1}</span>
          <span class="set-prev">${esc(prev)}</span>
          <input class="inp ${noLoad ? 'no-load' : ''}" type="number" inputmode="decimal" step="any" value="${esc(s.w)}" ${ph && ph.w !== '' ? `placeholder="${esc(ph.w)}"` : ''} data-change="set-val" data-i="${i}" data-j="${j}" data-k="w" aria-label="${l1 || 'added weight'}" ${noLoad ? 'tabindex="-1" aria-hidden="true"' : ''}>
          <input class="inp" type="number" inputmode="numeric" step="any" value="${esc(s.r)}" ${ph ? `placeholder="${esc(ph.r)}"` : ''} data-change="set-val" data-i="${i}" data-j="${j}" data-k="r" aria-label="${l2}">
          ${s.done ? `<button class="rpe-cell ${s.rpe ? 'on' : ''}" data-act="rpe-ask" data-i="${i}" data-j="${j}" aria-label="How hard (RPE)">${s.rpe ? esc(s.rpe) : '?'}</button>` : '<span class="rpe-cell off"></span>'}
          <button class="chk ${s.done ? 'on' : ''}" data-act="set-done" data-i="${i}" data-j="${j}" aria-label="${s.done ? 'Done - tap to undo' : 'Mark done'}">${icon('check', 16)}</button>
        </div>
      </div>${asking ? rpePicker(i, j, s.rpe) : ''}`;
    }).join('');
    const coachLine = co ? `<div class="coach-tip coach ${co.next && !co.enough && !rating ? 'up' : ''}">
        <div class="co-top"><b>Aim ${co.sets} x ${rangeText(co)}</b> <span class="muted">@ RPE ${co.rpe} (${co.rpe === 7 ? '3' : '2'} in the tank)</span></div>
        ${rating ? `<div>Rate set ${lastDone + 1} below to get your next target.</div>`
          : `${co.next && !co.enough ? `<div>Do: <b class="vt">${esc(fmtSet(co.next, ex.type === 'body'))}</b></div>${co.next.why ? `<div class="co-why muted">${esc(co.next.why)}</div>` : ''}` : ''}
        ${co.advice ? `<div class="muted">${esc(co.advice)}</div>` : ''}`}
      </div>` : '';
    return `<section class="group ex-block">
      <div class="ex-head"><button class="ex-name" data-act="ex-info" data-id="${e.ex}">${esc(ex.name)}</button>
        ${co && (co.setNo || rating) ? `<span class="ex-setno">set ${rating ? lastDone + 1 : co.setNo}/${co.sets}</span>` : ''}
        ${ex.type === 'weight' && EX_META[e.ex] && (EX_META[e.ex].eq === 'barbell' || EX_META[e.ex].eq === 'dumbbell') ? `<button class="ex-plates" data-act="plate-calc-ex" data-i="${i}" aria-label="Plate calculator for ${esc(ex.name)}">${icon('plate', 20)}</button>` : '<span class="ex-plates ex-slot" aria-hidden="true"></span>'}
        <button class="ex-more" data-act="ex-menu" data-i="${i}" aria-label="More for ${esc(ex.name)}">&middot;&middot;&middot;</button></div>
      ${!w.edit && ((e.target && !co) || !(last || co)) ? `<div class="ex-meta">${e.target && !co ? `<span class="tag">Goal ${esc(e.target)}</span>` : ''}${last || co ? '' : '<span class="muted small">First time - start light, own the form</span>'}</div>` : ''}
      ${rk && !w.edit ? `<button class="wo-rank" data-act="rk-open" data-id="${esc(e.ex)}">${badge(rk.rank, 20)}<b style="color:${rk.rank.color}">${esc(rk.rank.name)}</b>${rk.next && rk.rank.tier < 6 ? `<span class="muted">· rank up at ${nwPairs(rk.next.label)}</span>` : ''}</button>` : ''}
      ${coachLine}
      ${sug ? `<div class="coach-tip ${sug.up ? 'up' : ''}">${sug.up ? icon('up', 10) : ''} ${esc(sug.msg)}</div>` : ''}
      <div class="set set-head"><span class="set-n">Set</span><span>Prev</span><span>${l1}</span><span>${l2}</span><span>RPE</span><span></span></div>
      ${rows}
      <button class="btn wide add-set add-act" data-act="set-add" data-i="${i}">+ Add set</button>
    </section>`;
  }).join('');

  const doneSets = w.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const allSets = w.ex.reduce((a, e, i) => a + (w.edit ? e.sets.length : Math.max(e.sets.length, plannedSets(w, i))), 0);
  return win(esc(w.name), `
    ${w.edit ? `<div class="wo-past act-line"><span>${icon('calendar', 14)} Editing <b>${esc(inSentence(prettyDay(w.date)))}</b>, ${fmtTime(hhmmOf(w.start))} · ${fmtLength(w.end - w.start)}</span><button class="btn" data-act="past-edit" data-id="${w.id}">Change</button></div>`
      : w.past ? `<div class="wo-past act-line"><span>${icon('calendar', 14)} Logging for <b>${esc(inSentence(prettyDay(w.date)))}</b>, ${fmtTime(hhmmOf(w.start))} · ${fmtLength(w.past.len * 60000)}</span><button class="btn" data-act="past-edit" data-id="${w.id}">Change</button></div>` : ''}
    <div class="wo-head panel sunken">
      ${w.past || w.edit ? '' : `<span>${icon('hourglass', 16)} <b class="vt" id="wo-clock">${fmtDuration(Date.now() - w.start)}</b></span>`}
      <span>Sets <b class="vt"><i data-tk="sets">${doneSets}</i>/${allSets}</b></span>
      <span>Vol <b class="vt" data-tk="vol">${fmt(volume(w))}</b></span>
    </div>
    ${w.past || w.edit ? '' : readiness() === 'red' ? `<p class="rec-line low">${icon('warn', 14)} <span>Red day from your check-in: weights eased 5%. The short version counts as a full win today.</span></p>`
      : shortNight() ? `<p class="rec-line low">${icon('moon', 14)} <span>Short night (${hm(shortNight())}): today's targets are eased a little. Smooth reps.</span></p>` : ''}
    ${w.past || w.edit ? '' : w.short ? `<p class="wo-short-line muted small">${icon('hourglass', 14)} Short version - the main lifts, ${SHORT_SETS} sets each.</p>`
      : w.ex.length > SHORT_LIFTS ? `<div class="wo-short-line act-line"><span class="muted">Short on time? Do ${SHORT_LIFTS} main lifts, ${SHORT_SETS} sets each.</span><button class="btn" data-act="wo-short">Short version</button></div>` : ''}
    ${blocks || '<p class="empty">Add an exercise to get started.</p>'}
    <div class="btn-row">${btn('+ Add exercise', 'wo-add-ex', { cls: 'wide' })}</div>
    ${field('Notes', `<textarea class="inp" rows="2" data-change="wo-notes" placeholder="How did it feel? Anything hurt?">${esc(w.notes)}</textarea>`)}
    ${w.edit ? '' : `<div class="btn-row">${btn('Finish workout', 'wo-finish', { cls: 'primary grow', ico: 'check' })}${btn('Discard', 'wo-discard', { cls: 'danger' })}</div>`}
  `, { ico: 'dumbbell', cls: 'workout' })
    // editing: Save changes / Cancel stay pinned above the taskbar (outside the window: its blur would trap a fixed bar)
    + (w.edit ? `<div class="btn-row edit-bar">${btn('Save changes', 'wo-finish', { cls: 'primary grow', ico: 'check' })}${btn('Cancel', 'wo-cancel-edit')}</div>` : '');
}

on({
  'set-val': (el) => {
    const w = activeWorkout(); if (!w) return;
    const s = w.ex[el.dataset.i].sets[el.dataset.j];
    s[el.dataset.k] = el.value;
    save();
  },
  'set-done': (el) => {
    const w = activeWorkout(); if (!w) return;
    const i = Number(el.dataset.i); const j = Number(el.dataset.j);
    const e = w.ex[i]; const s = e.sets[j];
    // read whatever is typed right now (the change event may not have fired yet). Pick the boxes by name: on
    // iPhones the row also holds invisible haptic switches (swipe.js), and they come before the weight box.
    const row = el.closest('.set');
    const inW = row.querySelector('input[data-k="w"]'); const inR = row.querySelector('input[data-k="r"]');
    s.w = inW.value; s.r = inR.value;
    if (!s.done) {
      // empty fields + a coach suggestion: checking it off means "did what you said"
      if (s.r === '' && inR.placeholder) { s.r = inR.placeholder; if (s.w === '' && inW.placeholder) s.w = inW.placeholder; }
      if (s.r === '') { toast('Enter your reps first', 'warn'); inR.focus(); return; }
      s.done = true;
      buzz(HAPTIC.press);
      rpeAsk = !w.edit && coach(w, i) ? { i, j } : null;   // editing: tap the RPE box to change it
      addNextRow(w, i);
      if (S.settings.restAuto && !w.past && !w.edit) startRest(getEx(e.ex).rest || 90);   // no rest timer for a session already done
    } else {
      s.done = false;
      if (rpeAsk && rpeAsk.i === i && rpeAsk.j === j) rpeAsk = null;
    }
    save(); rerender();
    if (s.done) {   // the tick pops and the row flashes (CSS .pop)
      const b = document.querySelector(`.chk[data-i="${i}"][data-j="${j}"]`);
      if (b) { b.classList.add('pop'); const row = b.closest('.set'); if (row) row.classList.add('pop'); }
      const ask = document.querySelector('.rpe-pick'); if (ask) { ask.style.setProperty('--rpe-h', `${ask.scrollHeight}px`); ask.classList.add('pop'); }   // unrolls in 3 equal steps to its real height
    }
  },
  // A new set copies the last set's numbers, ready to check off. With auto weight & reps on, a set added after a
  // finished one gets the coach's numbers instead (adjusted for how hard the last set was).
  'set-add': (el) => {
    const w = activeWorkout(); const i = Number(el.dataset.i); const e = w.ex[i];
    const rowInputs = document.querySelectorAll(`[data-change="set-val"][data-i="${i}"]`);
    rowInputs.forEach((inp) => { e.sets[inp.dataset.j][inp.dataset.k] = inp.value; });
    const last = e.sets[e.sets.length - 1] || { w: '', r: '' };
    const co = last.done && !w.edit ? coach(w, i) : null;   // editing a past workout: just copy the last set
    if (co && co.next) {
      e.sets.push({ w: co.next.w, r: String(co.next.r), done: false });
      if (co.next.w !== last.w || String(co.next.r) !== String(last.r)) toast(`Next set: ${fmtSet(co.next, getEx(e.ex).type === 'body')}${co.next.why ? ` - ${co.next.why}` : ''}`, 'dumbbell');
    } else e.sets.push({ w: last.w, r: last.r, done: false });
    rpeAsk = null;
    save(); rerender();
  },
  'rpe-ask': (el) => { rpeAsk = { i: Number(el.dataset.i), j: Number(el.dataset.j) }; rerender(); },
  'rpe-set': (el) => {
    const w = activeWorkout(); if (!w) return;
    const s = w.ex[el.dataset.i] && w.ex[el.dataset.i].sets[el.dataset.j];
    if (!s) return;
    s.rpe = Number(el.dataset.v);
    rpeAsk = null;
    addNextRow(w, Number(el.dataset.i));   // an easy last set can earn one more
    save(); rerender();
  },
  'rpe-skip': () => { rpeAsk = null; rerender(); },
  'set-del': (el) => deleteSet(Number(el.dataset.i), Number(el.dataset.j)),
  'ex-menu': async (el) => {
    const w = activeWorkout(); const i = Number(el.dataset.i); const e = w.ex[i];
    const ex = getEx(e.ex);
    const pick = await msgBox({
      title: ex.name, ico: 'dumbbell', text: hint('setswipe', 'Swipe a set left to delete it.') || '<p class="muted small">What do you want to do?</p>', stack: true,
      buttons: [['⇄ Replace exercise', 'replace'], ...(i > 0 ? [['↑ Move up', 'up']] : []), ...(i < w.ex.length - 1 ? [['↓ Move down', 'down']] : []), ['Remove exercise', 'remove', 'danger'], ['Cancel', false]],
    });
    if (pick === 'replace') replaceInWorkout(i);
    else if (pick === 'up') { [w.ex[i - 1], w.ex[i]] = [w.ex[i], w.ex[i - 1]]; rpeAsk = null; save(); rerender(); }
    else if (pick === 'down') { [w.ex[i + 1], w.ex[i]] = [w.ex[i], w.ex[i + 1]]; rpeAsk = null; save(); rerender(); }
    else if (pick === 'remove') {
      if (!(await confirmBox(`Remove ${esc(ex.name)} from this workout?`))) return;
      w.ex.splice(i, 1); save(); rerender();
    }
  },
  // the plate icon on an exercise: opens on the bar that exercise uses, with nothing loaded yet, and can put the
  // weight you build into that exercise's next set
  'plate-calc-ex': (el) => {
    const w = activeWorkout(); if (!w) return;
    const i = Number(el.dataset.i); const e = w.ex[i]; if (!e) return;
    const ex = getEx(e.ex);
    const bar = barForExercise(e.ex, ex.name, EX_META[e.ex] && EX_META[e.ex].eq, S.settings);
    pc.bar = bar;
    if (bar === 'db') pc.dw = dbSet(S.settings).w; else pc.w = Number(bar);
    pc.target = { wid: w.id, i, ex: e.ex, name: ex.name };
    openModal(renderPlates);
  },
  'wo-add-ex': () => openExPicker((ids) => {
    const w = activeWorkout(); for (const id of ids) w.ex.push(makeExEntry(id, 1, ''));
    save(); closeAllModals(); rerender();
    // no toast (it would sit on the new inputs): bring the first new exercise into view and flash it
    const n = document.querySelectorAll('.ex-block').length;
    flashBlocks(n - ids.length, ids.length);
  }),
  'wo-notes': (el) => { const w = activeWorkout(); if (w) { w.notes = el.value; save(); } },
  'wo-cancel-edit': () => {
    const w = activeWorkout(); if (!w || !w.edit) return;
    const i = S.workouts.findIndex((x) => x.id === w.id);
    if (i >= 0) S.workouts[i] = w.edit.orig;
    S.activeId = null; rpeAsk = null; save(true); stopRest();
    go('#/gym'); openWorkoutDetail(w.id);
    toast('No changes made', 'check');
  },
  'wo-discard': async () => {
    if (!(await confirmBox('Throw away this workout? Nothing will be saved.', 'Discard workout', 'Discard'))) return;
    S.workouts = S.workouts.filter((x) => x.id !== S.activeId);
    S.activeId = null; rpeAsk = null; save(true); stopRest(); go('#/gym');
  },
  'wo-finish': async () => {
    const w = activeWorkout(); if (!w) return;
    // capture any typed-but-not-blurred values
    document.querySelectorAll('[data-change="set-val"]').forEach((inp) => { w.ex[inp.dataset.i].sets[inp.dataset.j][inp.dataset.k] = inp.value; });
    const doneSets = w.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
    if (w.edit) {   // editing a finished workout: keep its date, time and length; unchecked sets drop out
      if (!doneSets) {
        if (await confirmBox('No sets are checked off. Delete this workout?', 'Save changes', 'Delete')) {
          S.workouts = S.workouts.filter((x) => x.id !== w.id); S.activeId = null; rpeAsk = null; save(true); go('#/gym');
          toast('Workout deleted', 'trash');
        }
        return;
      }
      w.ex.forEach((e) => { e.sets = e.sets.filter((s) => s.done); });
      w.ex = w.ex.filter((e) => e.sets.length);
      delete w.edit;
      S.activeId = null; rpeAsk = null;
      save(true); stopRest(); buzz(HAPTIC.success);
      go('#/gym'); openWorkoutDetail(w.id);
      toast('Changes saved', 'check');
      return;
    }
    if (!doneSets) {
      if (await confirmBox('No sets are checked off. Discard this workout?', 'Finish', 'Discard')) {
        S.workouts = S.workouts.filter((x) => x.id !== w.id); S.activeId = null; save(true); go('#/gym');
      }
      return;
    }
    const prs = findPRs(w);
    const before = Object.fromEntries(exerciseRanks(w.id).map((x) => [x.exId, x.score]));
    w.end = w.past ? w.start + w.past.len * 60000 : Date.now();
    // drop unchecked sets so history stays clean
    w.ex.forEach((e) => { e.sets = e.sets.filter((s) => s.done); });
    w.ex = w.ex.filter((e) => e.sets.length);
    if (w.plan && S.lift && S.lift.wo) { delete S.lift.wo[w.plan]; delete w.plan; }   // the pasted plan for today is done
    S.activeId = null; rpeAsk = null;
    save(true); stopRest();
    // rank-ups: a lift that moved up a division (or more) because of this workout
    const step = (sc) => (sc >= 6 ? 18 : Math.floor(sc * 3));
    const ups = exerciseRanks().filter((x) => w.ex.some((e) => e.ex === x.exId) && step(x.score) > step(before[x.exId] ?? -1));
    go('#/gym');
    const fp = msgBox({
      buttons: [['Share card', 'share'], ['OK', true, 'primary']],
      title: w.past ? `Logged for ${prettyDay(w.date)}` : 'Workout complete',
      ico: prs.length ? 'trophy' : 'check',
      text: `<p><b>${esc(w.name)}</b></p>
        <p>Time ${fmtDuration(w.end - w.start)} · ${doneSets} sets · ${fmt(volume(w))} lb moved</p>
        ${ups.length ? `<p class="pr-line"><b>RANK UP!</b></p><ul class="rank-ups">${ups.map((x) => `<li>${badge(x.rank, 18)} ${exLink(x.exId, { inline: true })}: <b style="color:${x.rank.color}">${esc(x.rank.name)}</b></li>`).join('')}</ul>` : ''}
        ${prs.length ? `<p class="pr-line"><b>NEW PRs!</b></p><ul class="pr-list">${prs.map((p) => `<li>${exLink(p.id, { inline: true })}: ${p.w} x ${p.r} (est. max ${r0(p.e)} lb)</li>`).join('')}</ul>` : ups.length ? '' : '<p>Logged. Recover: protein + carbs within the next hour.</p>'}
        ${w.past ? '' : `<p class="fin-sleep">${icon('moon', 14)} <span>Lights out by <b>${fmtTime(tonightPlan().time)}</b> tonight for your ${Number(S.sleep.goal) || 9}h - sleep is when today's work turns into muscle.</span></p>`}`,
    });
    // the summary is the message; a burst, a chime and a buzz go with it (bigger for a PR or rank-up)
    if (w.past) buzz(HAPTIC.success); else cheerWorkout(!!(prs.length || ups.length));
    const fin = await fp;
    if (fin === 'share') shareWorkout(w.id);
  },
});

// "How hard was that?" - one tap under the set you just finished
function rpePicker(i, j, cur) {
  return `<div class="rpe-pick" role="group" aria-label="How hard was set ${j + 1}?">
    <span class="rpe-q">How hard was that set? (RPE)</span>
    ${[6, 7, 8, 9, 10].map((v) => `<button class="btn chip ${Number(cur) === v ? 'on' : ''}" data-act="rpe-set" data-i="${i}" data-j="${j}" data-v="${v}"><b>${v}</b><small>${v === 10 ? 'max' : v === 6 ? '4+ left' : `${10 - v} left`}</small></button>`).join('')}
    <button class="btn chip rpe-skip" data-act="rpe-skip" aria-label="Skip">${icon('close', 8)}</button>
  </div>`;
}

function deleteSet(i, j) {
  const w = activeWorkout(); if (!w || !w.ex[i] || !w.ex[i].sets[j]) return;
  rpeAsk = null;
  w.ex[i].sets.splice(j, 1);
  save(); rerender();   // no buzz: the swipe ticked when it passed the delete point
}

// swiping a set row left to delete it lives in swipe.js (same gesture as foods in the diary)

// Progressive overload: hit every rep last time -> go up. Missed reps -> repeat the weight.
const BIG_LOWER = new Set(['back-squat', 'front-squat', 'trap-dl', 'rdl', 'hip-thrust', 'sled-push']);
function overload(ex, e, last) {
  if (ex.type !== 'weight' || !last || !last.sets.length) return null;
  const target = firstNum(e.tr);
  if (isAssist(ex.id)) {   // assist machine: the "top" set is the one with the least help, and progress is less help
    if (!target) return null;
    const least = Math.min(...last.sets.map((s) => num(s.w)));
    const sets = last.sets.filter((s) => num(s.w) === least);
    if (sets.every((s) => num(s.r) >= target)) {
      const next = Math.max(0, least - (least > 20 ? 10 : 5));
      return { up: true, w: next, msg: least ? `You hit ${target} reps with ${least} assist - try ${next} today` : `${target} reps with no assist - time for real reps` };
    }
    return { up: false, w: least, msg: `Missed some reps at ${least} assist - stay there and own it` };
  }
  const top = Math.max(...last.sets.map((s) => num(s.w)));
  if (!target || !top) return null;
  const topSets = last.sets.filter((s) => num(s.w) === top);
  const hitAll = topSets.every((s) => num(s.r) >= target) && last.sets.length >= Math.min(3, e.sets.length);
  if (hitAll) {
    const inc = BIG_LOWER.has(ex.id) ? 10 : 5;
    return { up: true, w: top + inc, msg: `You hit ${top} x ${target} last time - try ${top + inc} today` };
  }
  return { up: false, w: top, msg: `Missed some reps at ${top} - stay there and own it` };
}

// Best estimated 1RM per exercise in all finished workouts before `w`
function bestBefore(exId, w) {
  let best = 0;
  for (const o of S.workouts) {
    if (!o.end || o.id === w.id || o.start >= w.start) continue;
    for (const e of o.ex) if (e.ex === exId) for (const s of e.sets) if (s.done) best = Math.max(best, setE1(exId, s));
  }
  return best;
}
export function findPRs(w) {
  const out = [];
  for (const e of w.ex) {
    if (getEx(e.ex).type !== 'weight') continue;
    let top = null;
    for (const s of e.sets) if (s.done) { const v = setE1(e.ex, s); if (v && (!top || v > top.e)) top = { e: v, w: wTxt(e.ex, s), r: num(s.r) }; }
    if (!top) continue;
    const prev = bestBefore(e.ex, w);
    if (prev && top.e > prev + 0.5) out.push({ id: e.ex, name: getEx(e.ex).name, ...top });
  }
  return out;
}

// ================= Rest timer (floats above the taskbar) =================
let rest = { end: 0, total: 0, timer: null };
export function startRest(sec) {
  unlockAudio();
  rest.total = sec; rest.end = Date.now() + sec * 1000;
  clearInterval(rest.timer);
  rest.timer = setInterval(tickRest, 250);
  tickRest();
}
// Away from the workout screen the bar would cover other pages, so the countdown moves onto the Gym tab instead
const gymTabLabel = () => document.querySelector('.task[data-to="#/workout"] span, .task[data-to="#/gym"] span');
function stopRest() {
  clearInterval(rest.timer); rest.end = 0;
  const el = document.getElementById('restbar'); if (el) el.classList.remove('show');
  document.body.classList.remove('resting');
  const t = gymTabLabel(); if (t) { t.textContent = 'Gym'; t.parentElement.classList.remove('rest-count'); }
}
function tickRest() {
  const el = document.getElementById('restbar');
  if (!el) return;
  const left = rest.end - Date.now();
  if (left <= 0) {
    stopRest();
    if (S.settings.sound) beep();
    buzz([200, 100, 200]);
    toast('Rest over - next set!', 'dumbbell');
    return;
  }
  const tab = gymTabLabel();
  if (!/^#\/workout/.test(location.hash)) {
    el.classList.remove('show');
    document.body.classList.remove('resting');
    if (tab) { tab.textContent = fmtDuration(left + 999); tab.parentElement.classList.add('rest-count'); }
    return;
  }
  if (tab) { tab.textContent = 'Gym'; tab.parentElement.classList.remove('rest-count'); }
  el.classList.add('show');
  document.body.classList.add('resting');
  const pct = 100 - (left / (rest.total * 1000)) * 100;
  el.innerHTML = `<span class="rest-ico">${icon('hourglass', 16)}</span><span class="rest-lbl">REST</span><b class="vt rest-time">${fmtDuration(left + 999)}</b>
    <div class="progress thin rest-bar"><div class="fill" style="width:${pct}%"></div></div>
    <button class="btn sq" data-act="rest-add" data-s="-15">-15</button><button class="btn sq" data-act="rest-add" data-s="15">+15</button><button class="btn" data-act="rest-skip">Skip</button>`;
}
on({
  'rest-start': (el) => startRest(Number(el.dataset.s) || 90),
  'rest-add': (el) => { rest.end += Number(el.dataset.s) * 1000; rest.total = Math.max(rest.total, (rest.end - Date.now()) / 1000); tickRest(); },
  'rest-skip': () => stopRest(),
});

// ================= Exercise picker / library =================
// One search box, Equipment and Muscle filters, a sort button, your recent exercises up top, then the rest.
// Each row: a still from the exercise's demo, its name, its main muscle, your rank badge, and an info button.
// onPick(ids) gets every exercise picked, in the order they were picked (tap rows to pick several, then Add)
const xp = { q: '', eq: [], mus: [], onPick: null, sel: [], single: false, replaceOf: null, title: '' };
// opts.single: one tap picks (used by Replace); opts.replaceOf: the exercise being swapped out (similar ones
// are shown first); opts.title: window title
export function openExPicker(onPick, opts = {}) {
  Object.assign(xp, { q: '', eq: [], mus: [], onPick, sel: [], single: !!opts.single, replaceOf: opts.replaceOf || null, title: opts.title || '' });
  openModal(renderExPicker, { full: true });
}
const shortName = (id) => getEx(id).name.replace(/\s*\([^)]*\)/g, '');   // "Assisted Dip (machine)" -> "Assisted Dip"
function xpBar() {
  const n = xp.sel.length;
  const names = xp.sel.map((id, i) => `${i + 1}. ${shortName(id)}`);
  return `<div class="xp-sel small">${n ? `<b>${n} picked:</b> ${esc(names.join(', '))}` : '<span class="muted">Tap exercises to pick one or several</span>'}</div>
    <div class="btn-row">${btn(n ? `Add ${n} exercise${n > 1 ? 's' : ''}` : 'Add', 'xp-add', { cls: 'primary grow', disabled: !n })}${n ? btn('Clear', 'xp-clear') : ''}</div>`;
}
// Search is forgiving (search.js): every word in any order, typos, doubled letters ("dumbell"), joined words
// ("pushups"), short forms (db, bb, kb, ez, ohp, rdl ...) and each exercise's other names (exmore.js ALIASES),
// with its muscles, equipment and category as weaker keywords.
const musclesOf = (e) => (EX_META[e.id] ? EX_META[e.id].m : e.muscle ? [e.muscle] : []);
const eqOf = (e) => (EX_META[e.id] && EX_META[e.id].eq) || 'other';
const MUSCLE_ORDER = ['Chest', 'Shoulders', 'Back', 'Arms', 'Core', 'Legs'];
const XP_SORTS = [['az', 'A to Z'], ['used', 'Most used'], ['rank', 'Best rank first'], ['type', 'By type']];
const xpSort = () => (XP_SORTS.some((s) => s[0] === S.settings.xpSort) ? S.settings.xpSort : 'az');
const passEq = (e) => !xp.eq.length || xp.eq.includes(eqOf(e));
const passMus = (e) => !xp.mus.length || musclesOf(e).some((m) => xp.mus.includes(m));
// Exercises that work the same muscles the same way - shown first when replacing one
function similarTo(id, pool) {
  const a = EX_META[id]; const ex = getEx(id);
  if (!a) return [];
  const kind = (m) => (m.stretch ? 1 : 0) + (m.warm ? 2 : 0) + (m.cardio ? 4 : 0);
  const score = (e) => {
    const b = EX_META[e.id];
    if (!b || e.id === id || kind(b) !== kind(a)) return 0;
    let v = 0;
    for (const m of b.m) v += a.m.includes(m) ? 3 : a.s.includes(m) ? 1 : -0.5;
    for (const m of b.s) if (a.m.includes(m)) v += 0.5;
    if (a.m[0] && b.m[0] === a.m[0]) v += 2;
    if (e.cat === ex.cat) v += 1;
    if (e.type === ex.type) v += 1;
    if (b.eq === a.eq) v += 0.5;
    return v;
  };
  return pool.map((e) => [e, score(e)]).filter((x) => x[1] >= 5).sort((x, y) => y[1] - x[1]).slice(0, 8).map((x) => x[0]);
}
// how often each exercise was done, and the ones done most recently (newest first)
function xpUsage() {
  const n = {}; const recent = [];
  for (const w of doneWorkouts()) {
    for (const x of w.ex) {
      if (!x.sets.some((s) => s.done)) continue;
      n[x.ex] = (n[x.ex] || 0) + 1;
      if (!recent.includes(x.ex)) recent.push(x.ex);
    }
  }
  return { n, recent };
}
const titleCase = (t) => t.replace(/\b[a-z]/g, (c) => c.toUpperCase());
function xpRow(e, ranks, via = null) {
  const k = xp.sel.indexOf(e.id);
  const m0 = musclesOf(e)[0];
  const sub = via ? `aka: ${titleCase(via)}` : (MUSCLES[m0] && MUSCLES[m0].name) || EQUIPMENT[eqOf(e)] || e.cat || '';
  const pick = !!xp.onPick;
  const r = ranks[e.id];
  const label = pick ? (xp.single ? `Swap in ${e.name}` : `${k >= 0 ? 'Picked' : 'Pick'} ${e.name}`) : `${e.name}, exercise info`;
  return `
      <div class="row static xp-row ${k >= 0 ? 'xp-on' : ''}">
        <button class="row-main link-row xp-main" data-act="${pick ? 'xp-toggle' : 'ex-info'}" data-id="${e.id}" aria-label="${esc(label)}" ${pick && !xp.single ? `aria-pressed="${k >= 0}"` : ''}>
          ${thumbHtml(e.id, k >= 0 ? `<span class="xp-n">${k + 1}</span>` : '')}
          <span class="xp-txt"><span class="row-name">${esc(e.name)}</span><span class="row-sub${via ? ' xp-aka' : ''}">${esc(sub)}</span></span>
        </button>
        ${r ? `<span class="xp-rank" title="${esc(r.rank.name)}">${badge(r.rank, 26)}</span>` : ''}
        ${pick ? `<button type="button" class="xp-info" data-act="ex-info" data-id="${e.id}" aria-label="${esc(e.name)}, exercise info"><span>${icon('info', 14)}</span></button>` : ''}
      </div>`;
}
const xpHead = (t, n) => `<div class="sub-head xp-head">${esc(t)}${n != null ? ` <span class="xp-hn">${n}</span>` : ''}</div>`;
function xpList() {
  const base = allExercises().filter((e) => passEq(e) && passMus(e));
  const ranks = Object.fromEntries(exerciseRanks().map((x) => [x.exId, x]));
  const rows = (list) => list.map((e) => xpRow(e, ranks)).join('');
  if (xp.q.trim()) {
    const u = xpUsage();
    const r = rank(base, exSearchDoc, xp.q, { bonus: (e) => (u.n[e.id] ? 0.12 : 0), limit: 120 });
    if (!r.list.length) {
      return `<div class="empty">No exercises match "${esc(xp.q.trim())}"${xp.eq.length || xp.mus.length ? ' with these filters' : ''}.<br><span class="small">Try fewer words${xp.eq.length || xp.mus.length ? ' or clear a filter' : ''}.</span>
        <div class="btn-row center">${btn(`Create "${xp.q.trim().slice(0, 30)}"`, 'xp-create')}</div></div>`;
    }
    const head = r.close ? xpHead(`Closest matches for "${xp.q.trim()}"`) : xpHead(r.list.length === 120 ? 'Top 120 matches' : `${r.list.length} match${r.list.length === 1 ? '' : 'es'}`);
    return head + r.list.map((x) => xpRow(x.item, ranks, x.via)).join('');
  }
  if (!base.length) return '<p class="empty">No exercises match these filters.</p>';
  const u = xpUsage();
  const byId = new Map(base.map((e) => [e.id, e]));
  let html = '';
  const sim = xp.replaceOf ? similarTo(xp.replaceOf, base) : [];
  if (sim.length) html += xpHead(`Similar to ${shortName(xp.replaceOf)}`) + rows(sim);
  const recent = u.recent.filter((id) => byId.has(id) && id !== xp.replaceOf).slice(0, 5).map((id) => byId.get(id));
  if (recent.length) html += xpHead('Recent exercises') + rows(recent);
  const az = (a, b) => a.name.localeCompare(b.name);
  const sort = xpSort();
  if (sort === 'type') {
    const cats = [...EX_CATS, 'Other'];
    const catOf = (e) => (EX_CATS.includes(e.cat) ? e.cat : 'Other');
    for (const c of cats) {
      const items = base.filter((e) => catOf(e) === c).sort(az);
      if (items.length) html += xpHead(c, items.length) + rows(items);
    }
    return html;
  }
  const sorted = base.slice().sort(sort === 'used' ? (a, b) => (u.n[b.id] || 0) - (u.n[a.id] || 0) || az(a, b)
    : sort === 'rank' ? (a, b) => ((ranks[b.id] ? ranks[b.id].score : -1e9) - (ranks[a.id] ? ranks[a.id].score : -1e9)) || az(a, b)
      : az);
  return html + xpHead(xp.eq.length || xp.mus.length ? 'Matching exercises' : 'All exercises', sorted.length) + rows(sorted);
}
// the label on a filter button: "Equipment", one pick's name, or "Equipment · 2"
function xpChip(kind) {
  const cur = xp[kind];
  const word = kind === 'eq' ? 'Equipment' : 'Muscle';
  const name = cur.length === 1 ? (kind === 'eq' ? EQUIPMENT[cur[0]] : MUSCLES[cur[0]].name) : cur.length ? `${word} · ${cur.length}` : word;
  return `<button type="button" class="btn xp-chip ${cur.length ? 'on' : ''}" data-act="xpf-open" data-k="${kind}" aria-haspopup="dialog" aria-label="${word} filter${cur.length ? `: ${esc(name)}` : ''}">${esc(name)}</button>`;
}
function renderExPicker() {
  const title = xp.title || (xp.onPick ? 'Add Exercise' : 'Exercise Library');
  const sortName = XP_SORTS.find((s) => s[0] === xpSort())[1];
  return win(esc(title), `<div class="xp-wrap">
    ${xp.single && xp.replaceOf ? hint('replace', 'Tap the exercise to swap in. It takes the same spot, sets and reps.') : ''}
    <label class="xp-search">${icon('search', 18)}<input id="xp-q" type="search" placeholder="Search exercises" aria-label="Search ${allExercises().length} exercises" value="${esc(xp.q)}" data-input="xp-q" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label>
    <div class="xp-filters">${xpChip('eq')}${xpChip('mus')}<button type="button" class="btn xp-sort" data-act="xps-open" aria-haspopup="dialog" aria-label="Sort: ${esc(sortName)}">${icon('sort', 18)}</button></div>
    <div class="list xp-list" id="xp-list">${xpList()}</div>
    ${xp.onPick && !xp.single ? `<div class="xp-bar" id="xp-bar">${xpBar()}</div>`
    : `<div class="btn-row sheet-foot">${btn('Done', 'modal-close', { cls: 'sheet-done' })}</div>`}</div>
  `, { cls: 'full-win', close: 'modal-close', ico: 'book' });
}
// Typing only refreshes the list - the search box is never redrawn, so fast typing can't drop letters
let xpTimer;
function refreshXp() {
  const l = document.getElementById('xp-list');
  if (l) l.innerHTML = xpList(); else drawModals();
}
// Equipment / Muscle pick lists: tap to tick as many as you like; the counts say how many exercises each leaves
function filterSheet(kind) {
  const word = kind === 'eq' ? 'Equipment' : 'Muscle';
  const pool = allExercises().filter(kind === 'eq' ? passMus : passEq);
  const has = (k) => (kind === 'eq' ? (e) => eqOf(e) === k : (e) => musclesOf(e).includes(k));
  const opt = ([k, name]) => {
    const on_ = xp[kind].includes(k);
    const n = pool.filter(has(k)).length;
    return `<button type="button" class="row xp-opt ${on_ ? 'on' : ''}${n || on_ ? '' : ' none'}" data-act="xpf-toggle" data-k="${kind}" data-v="${k}" aria-pressed="${on_}">
      <span class="xp-chk">${on_ ? icon('check', 16) : ''}</span><span class="row-name">${esc(name)}</span><span class="xp-cnt">${n}</span></button>`;
  };
  const body = kind === 'eq'
    ? Object.entries(EQUIPMENT).map(opt).join('')
    : MUSCLE_ORDER.flatMap((g) => Object.entries(MUSCLES).filter(([, m]) => m.region === g).map(([k, m]) => opt([k, m.name]))).join('');
  const shown = allExercises().filter((e) => passEq(e) && passMus(e)).length;
  return win(word, `<div class="xp-opts">${body}</div>
    <div class="btn-row">${btn(`Show ${shown} exercise${shown === 1 ? '' : 's'}`, 'modal-close', { cls: 'primary grow' })}${xp[kind].length ? btn('Clear', 'xpf-clear', { data: `data-k="${kind}"` }) : ''}</div>`,
  { cls: 'dialog xp-sheet', close: 'modal-close' });
}
function sortSheet() {
  const cur = xpSort();
  return win('Sort exercises', `<div class="xp-opts">${XP_SORTS.map(([k, name]) => `<button type="button" class="row xp-opt ${k === cur ? 'on' : ''}" data-act="xps-pick" data-v="${k}" role="radio" aria-checked="${k === cur}">
      <span class="xp-chk">${k === cur ? icon('check', 16) : ''}</span><span class="row-name">${esc(name)}</span></button>`).join('')}</div>
    <p class="muted small">Recent exercises stay on top either way.</p>`, { cls: 'dialog xp-sheet', close: 'modal-close' });
}
on({
  'xp-q': (el) => {
    xp.q = el.value; clearTimeout(xpTimer);
    xpTimer = setTimeout(refreshXp, 60);
  },
  'xpf-open': (el) => { const k = el.dataset.k; openModal(() => filterSheet(k)); },
  'xpf-toggle': (el) => {
    const list = xp[el.dataset.k]; const v = el.dataset.v; const i = list.indexOf(v);
    if (i >= 0) list.splice(i, 1); else list.push(v);
    buzz(HAPTIC.press); drawModals();
  },
  'xpf-clear': (el) => { xp[el.dataset.k] = []; drawModals(); },
  'xps-open': () => openModal(sortSheet),
  'xps-pick': (el) => { S.settings.xpSort = el.dataset.v; save(); buzz(HAPTIC.press); closeModal(); },
  'xp-toggle': (el) => {
    const id = el.dataset.id;
    if (xp.single) { if (xp.onPick) { buzz(HAPTIC.press); xp.onPick([id]); } return; }
    const k = xp.sel.indexOf(id);
    if (k >= 0) xp.sel.splice(k, 1); else xp.sel.push(id);
    buzz(HAPTIC.press);
    refreshXp();
    const bar = document.getElementById('xp-bar'); if (bar) bar.innerHTML = xpBar();
  },
  'xp-clear': () => { xp.sel = []; refreshXp(); const bar = document.getElementById('xp-bar'); if (bar) bar.innerHTML = xpBar(); },
  'xp-add': () => { if (xp.onPick && xp.sel.length) { const ids = xp.sel.slice(); xp.sel = []; xp.onPick(ids); } },
  'xp-create': () => openModal(() => win('Create Exercise', `
    <form id="xc" onsubmit="return false">
      ${field('Name', `<input class="inp" name="name" placeholder="e.g. Sumo Deadlift" value="${esc(xp.q.trim())}">`)}
      ${field('Category', select('cat', [...EX_CATS, 'Custom'].map((c) => [c, c]), 'Custom'))}
      ${field('What you log', select('type', [['weight', 'Weight x reps'], ['body', 'Bodyweight reps (+ optional weight)'], ['time', 'Time (seconds)'], ['dist', 'Distance (yards)']], 'weight'))}
      ${field('Main muscle (for the muscle map)', select('muscle', [['', 'None'], ...Object.entries(MUSCLES).map(([k, m]) => [k, m.name])], ''))}
      ${field('Rest timer (sec)', '<input class="inp" name="rest" type="number" inputmode="numeric" value="90">')}
      ${field('Coaching cues (one per line)', '<textarea class="inp" name="cues" rows="3"></textarea>')}
      <div class="btn-row">${btn('Save', 'xc-save', { cls: 'primary grow', type: 'submit' })}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close' })),
  'xc-save': () => {
    const v = formData(document.getElementById('xc'));
    if (!v.name.trim()) { toast('Name it', 'warn'); return; }
    S.customEx.push({ id: 'x' + uid(), name: v.name.trim(), cat: v.cat, type: v.type, rest: num(v.rest, 90), cues: v.cues.split('\n').map((s) => s.trim()).filter(Boolean), why: '', ...(v.muscle ? { muscle: v.muscle } : {}) });
    save(); closeModal(); drawModals();
  },
  'ex-info': (el) => openExInfo(el.dataset.id),
});

export const setTxt = (s, exId) => `${exId && isAssist(exId) ? `${num(s.w)}a x${s.r}` : num(s.w) ? `${s.w}x${s.r}` : s.r}${s.rpe ? `@${s.rpe}` : ''}`;

function exHistory(exId) {
  const out = [];
  for (const w of doneWorkouts()) {
    const e = w.ex.find((x) => x.ex === exId);
    if (e) out.push({ date: w.date, sets: e.sets.filter((s) => s.done) });
  }
  return out;
}

// the how-to guide for every exercise is big, so it loads the first time you open one (then it's cached offline)
let GUIDE = null; let GUIDE_EQ = {};
let guideLoad = null;
const loadGuide = () => guideLoad || (guideLoad = import('./exguide.js').then((m) => { GUIDE = m.GUIDE; GUIDE_EQ = m.EQ; }).catch(() => { guideLoad = null; }));
const EQ_ICO = { barbell: 'plate', dumbbell: 'dumbbell', kettlebell: 'dumbbell', machine: 'gear', cable: 'gear', band: 'gear', body: 'flame', other: 'gear', balance: 'gear' };
function guideHtml(id) {
  if (!GUIDE) return `<div class="ex-guide" aria-busy="true">${skLine(70)}${skLine(92)}${skLine(84)}${skLine(60)}</div>`;
  const g = GUIDE[id];
  if (!g) return '';
  const [eq, steps, watch] = g;
  const meta = EX_META[id] || {};
  return `<div class="ex-guide">
    <p class="eq-line">${icon(EQ_ICO[meta.eq] || 'gear', 16)}<span><b>Equipment:</b> ${esc(GUIDE_EQ[eq] || eq)}</span></p>
    <div class="sub-head">How to do it</div>
    <ol class="cues how">${steps.split('|').map((x) => `<li>${esc(x.trim())}</li>`).join('')}</ol>
    <p class="caution-note watch"><b>Watch out:</b> ${esc(watch)}</p>
  </div>`;
}
function openExInfo(id) {
  const ex = getEx(id);
  if (!GUIDE) loadGuide().then(() => { if (document.querySelector('.ex-guide[aria-busy]')) drawModals(); });
  const hist = exHistory(id);
  let best = null;
  for (const h of hist) for (const s of h.sets) { const v = setE1(id, s); if (v && (!best || v > best.e)) best = { e: v, w: wTxt(id, s), r: s.r, date: h.date }; }
  const meta = EX_META[id];
  const mus = meta ? `<p class="small"><b>Works:</b> ${esc(meta.m.map((k) => MUSCLES[k].name).join(', '))}${meta.s.length ? ` <span class="muted">· helps: ${esc(meta.s.map((k) => MUSCLES[k].name).join(', '))}</span>` : ''}</p>` : '';
  const rk = exerciseRanks().find((x) => x.exId === id);
  const aka = (ALIASES[id] || '').split('|').filter(Boolean).slice(0, 4).map(titleCase);
  // the guide's gear code (one dumbbell or two, EZ bar...) sharpens the demo once the guide has loaded
  const code = () => { const g = GUIDE && GUIDE[id]; return g && g[0] && g[0].length < 6 ? g[0] : null; };
  openModal(() => win(esc(ex.name), `
    ${exAnimHtml(id, code())}
    ${mus}
    ${aka.length ? `<p class="small muted">Also called: ${esc(aka.join(', '))}</p>` : ''}
    ${guideHtml(id)}
    ${rk ? `<button class="row rk-row" data-act="rk-open" data-id="${esc(id)}">${badge(rk.rank, 26)}<span class="row-main"><span class="row-name" style="color:${rk.rank.color}">${esc(rk.rank.name)}</span><span class="row-sub">Tap for your rank graph and standards</span></span></button>` : isRanked(id) ? '<p class="muted small">Ranked lift - log a set to get your rank.</p>' : ''}
    ${ex.why ? `<p class="why">${esc(ex.why)}</p>` : ''}
    ${ex.cues && ex.cues.length ? group('Coaching cues', `<ol class="cues">${ex.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>`) : ''}
    ${best ? group('Personal best', `<p>${icon('trophy', 16)} <b>${best.w} x ${best.r}</b> on ${esc(prettyDay(best.date))}</p><p>Estimated 1-rep max: <b class="vt">${r0(best.e)}</b> lb</p>`) : ''}
    ${group('History', hist.length ? hist.slice(0, 8).map((h) => `<div class="hist-line"><span>${esc(prettyDay(h.date, { short: true }))}</span><span>${h.sets.map((x) => setTxt(x, id)).join(', ')}</span></div>`).join('') : '<p class="empty">No history yet.</p>')}
    <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'book' }));
  startExAnim();
}

// ================= PRs =================
function openPRs() {
  const best = {};
  for (const w of doneWorkouts()) for (const e of w.ex) {
    if (getEx(e.ex).type !== 'weight') continue;
    for (const s of e.sets) {
      const v = setE1(e.ex, s);
      if (v && (!best[e.ex] || v > best[e.ex].e)) best[e.ex] = { e: v, w: wTxt(e.ex, s), r: s.r, date: w.date };
    }
  }
  const rows = Object.entries(best).sort((a, b) => b[1].e - a[1].e).map(([id, b]) => `
    <div class="row static"><button class="row-main link-row" data-act="ex-info" data-id="${esc(id)}"><span class="row-name">${esc(getEx(id).name)}</span><span class="row-sub">${b.w} x ${b.r} · ${esc(prettyDay(b.date, { short: true }))}</span></button><span class="row-num">${r0(b.e)}<small> max</small></span></div>`).join('');
  openModal(() => win('Personal Records', `
    <p class="muted small">Estimated 1-rep max from your best set (Epley formula). Big 3 for linemen: squat, bench, clean.</p>
    <div class="list">${rows || '<p class="empty">Finish some workouts to see PRs.</p>'}</div>
    <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>`, { cls: 'dialog', close: 'modal-close', ico: 'trophy' }));
}

// ================= Workout details (history, calendar) =================
// Full screen: when + stats, the muscles it hit (front/back map), each exercise as a card with its sets,
// muscle focus by body region, then Edit / Copy / Change date / Delete.
const agoText = (key) => {
  const n = Math.round((parseDay(dayKey()) - parseDay(key)) / 864e5);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 7) return `${n} days ago`;
  if (n < 30) return `${Math.floor(n / 7)} week${n < 14 ? '' : 's'} ago`;
  if (n < 365) return `${Math.floor(n / 30)} month${n < 60 ? '' : 's'} ago`;
  return `${Math.floor(n / 365)} year${n < 730 ? '' : 's'} ago`;
};
// Weeks in a row (Mon-Sun) with at least one workout, up to the week of this one
const weekOf = (key) => addDays(key, -((parseDay(key).getDay() + 6) % 7));
function weekStreak(key) {
  const weeks = new Set(doneWorkouts().map((w) => weekOf(w.date)));
  let n = 0;
  for (let wk = weekOf(key); weeks.has(wk); wk = addDays(wk, -7)) n++;
  return n;
}
function setCols(exId) {
  const ex = getEx(exId);
  let [l1, l2] = SET_LABELS[ex.type] || SET_LABELS.weight;
  if (ex.type === 'weight' && EX_META[exId] && EX_META[exId].db) l1 = 'lb each';
  if (isAssist(exId)) l1 = 'assist';
  if (ex.type === 'body' && ex.cat === 'Power') l1 = '';
  return [l1, l2];
}
let detId = null;
// Share card for a finished workout: the best set of each lift, with its rank, and PRs called out
function setLabel(exId, s) {
  const ex = getEx(exId);
  if (ex.type === 'time') return `${num(s.r)} s`;
  if (ex.type === 'dist') return `${num(s.r)} yd`;
  if (isAssist(exId)) return `${num(s.w)} assist x ${s.r}`;
  if (ex.type === 'weight' && !num(s.w)) return `${num(s.r)} reps`;
  return fmtSet(s, ex.type === 'body');
}
export function shareWorkout(id) {
  const w = S.workouts.find((x) => x.id === id); if (!w || !w.end) return;
  const prNames = new Set(findPRs(w).map((p) => p.name));
  const ranks = Object.fromEntries(exerciseRanks().map((x) => [x.exId, x]));
  const score = (exId, s) => setE1(exId, s) || num(s.r);
  const rows = w.ex.map((e) => {
    const done = e.sets.filter((s) => s.done); if (!done.length) return null;
    const best = done.reduce((b, s) => (score(e.ex, s) > score(e.ex, b) ? s : b), done[0]);
    const rk = ranks[e.ex];
    return { name: getEx(e.ex).name, set: setLabel(e.ex, best), rank: rk ? { name: rk.rank.name, color: rk.rank.color } : null, pr: prNames.has(getEx(e.ex).name) };
  }).filter(Boolean);
  const sets = w.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  openShare({
    kind: 'workout', seed: w.id, title: w.name, when: prettyDay(w.date, { abs: true }),
    banner: prNames.size ? (prNames.size > 1 ? `${prNames.size} new PRs!` : 'New PR!') : 'Workout complete', icon: prNames.size ? 'trophy' : 'dumbbell',
    stats: [['Time', fmtLength(w.end - w.start)], ['Sets', sets], ['Lb moved', volume(w) ? fmt(volume(w)) : '-']],
    rows, foot: rows.length > 6 ? `+ ${rows.length - 6} more exercise${rows.length - 6 > 1 ? 's' : ''}` : '',
  });
}

export function openWorkoutDetail(id) {
  if (!S.workouts.some((x) => x.id === id)) return;
  detId = id;
  openModal(renderWorkoutDetail, { full: true });
}
function renderWorkoutDetail() {
  const w = S.workouts.find((x) => x.id === detId);
  if (!w) return win('Workout', '<p class="empty">This workout was deleted.</p>', { close: 'modal-close', ico: 'dumbbell' });
  const mv = workoutMuscles(w);
  const sets = w.ex.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const yds = w.ex.reduce((a, e) => a + (getEx(e.ex).type === 'dist' ? e.sets.filter((s) => s.done).reduce((b, s) => b + num(s.r), 0) : 0), 0);
  const streak = weekStreak(w.date);
  const prs = new Set(findPRs(w).map((p) => p.name));
  const stat = (label, value) => `<div class="wd-stat"><span>${label}</span><b>${value}</b></div>`;
  let anyPR = false;
  const cards = w.ex.map((e) => {
    const ex = getEx(e.ex);
    const done = e.sets.filter((s) => s.done);
    if (!done.length) return '';
    let [l1, l2] = setCols(e.ex);
    if (l1 && ex.type !== 'body' && !done.some((s) => num(s.w))) l1 = '';   // nothing in that column (hand fighting, carries without weight)
    const best = prs.has(ex.name) ? done.reduce((b, s) => (setE1(e.ex, s) > setE1(e.ex, b) ? s : b), done[0]) : null;
    if (best) anyPR = true;
    const mus = mainMuscles(e.ex);
    const help = helperMuscles(e.ex).filter((m) => !mus.includes(m));
    return `<section class="wd-ex">
      <button class="wd-ex-head" data-act="ex-info" data-id="${esc(e.ex)}">
        <span class="wd-ex-name">${esc(ex.name)}</span>
        ${mus.length ? `<span class="wd-ex-mus">${esc(mus.slice(0, 3).join(' · '))}${help.length ? `<span class="wd-ex-help"> + ${esc(help.join(', '))}</span>` : ''}</span>` : ''}
        ${best ? `<span class="wd-pr">${icon('trophy', 12)} PR</span>` : ''}
      </button>
      <table class="wd-sets"><thead><tr><th>Set</th><th>${esc(l1)}</th><th>${esc(l2)}</th><th>RPE</th></tr></thead><tbody>
        ${done.map((s, j) => `<tr class="${s === best ? 'pr' : ''}"><td>${j + 1}${s === best ? '<span class="wd-star" aria-label="best set">★</span>' : ''}</td><td>${l1 ? (num(s.w) ? esc(s.w) : ex.type === 'body' ? 'BW' : '-') : ''}</td><td>${esc(s.r)}</td><td>${s.rpe ? esc(s.rpe) : '-'}</td></tr>`).join('')}
      </tbody></table>
    </section>`;
  }).join('');
  return win(esc(w.name), `
    <div class="wd-head">
      <p class="wd-when">${icon('calendar', 14)} <b>${esc(prettyDay(w.date))}</b>${/^(Today|Yesterday)$/.test(prettyDay(w.date)) ? '' : ` <span class="muted">· ${agoText(w.date)}</span>`} <span class="muted">· ${fmtTime(hhmmOf(w.start))}</span></p>
      <div class="wd-stats">
        ${stat('Duration', fmtLength(w.end - w.start))}
        ${stat('Volume', volume(w) ? `${fmt(volume(w))}<small> lb</small>` : '<small>no weights</small>')}
        ${stat('Sets', sets)}
        ${yds ? stat('Distance', `${fmt(yds)}<small> yd</small>`) : ''}
        ${stat('Streak', `${icon('flame', 14)}${streak}<small> wk</small>`)}
      </div>
    </div>
    <div class="mu-bodies wd-bodies">
      <figure>${bodySvg('front', mv.vol, 2.6)}<figcaption>Front</figcaption></figure>
      <figure>${bodySvg('back', mv.vol, 2.6)}<figcaption>Back</figcaption></figure>
    </div>
    <div class="mu-legend">${HEAT.slice(1).map((h) => `<span><i style="background:${h.color}"></i>${h.label}</span>`).join('')}<span class="muted">sets</span></div>
    <div class="btn-row">${btn(w.edit ? 'Keep editing' : 'Edit workout', 'wo-edit', { cls: 'primary grow', ico: 'dumbbell', data: `data-id="${w.id}"` })}${btn('Copy', 'wo-copy', { ico: 'copy', data: `data-id="${w.id}"` })}</div>
    ${w.end && !w.edit ? `<div class="btn-row">${btn('Share card', 'wo-share', { cls: 'grow', ico: 'phone', data: `data-id="${w.id}"` })}</div>` : ''}
    <h3 class="wd-h">Exercises</h3>
    ${cards || '<p class="empty">No sets were checked off.</p>'}
    ${anyPR ? '<p class="muted small wd-key"><span class="wd-star">★</span> best set · PR = a new best for that lift</p>' : ''}
    ${w.notes ? `<p class="why">"${esc(w.notes)}"</p>` : ''}
    <h3 class="wd-h">Muscle focus</h3>
    <div class="mu-radar wd-radar">${radarSvg(mv.regions, 230)}</div>
    <p class="muted small wd-key">Sets per area: a set counts once for each area it works - 1 if it's a main muscle there, ½ if it only helps.</p>
    <div class="btn-row">${btn('Change date', 'past-edit', { ico: 'calendar', data: `data-id="${w.id}"` })}${btn('Delete', 'wd-del', { cls: 'danger', data: `data-id="${w.id}"` })}${btn('Close', 'modal-close', { cls: 'grow' })}</div>
  `, { cls: 'wd-win', close: 'modal-close', ico: 'dumbbell' });
}
// ---- editing a finished workout ----
// Opens it in the logger (same set rows) with Save changes / Cancel; the original is kept until you save.
function editWorkout(id) {
  const act = activeWorkout();
  if (act && act.id !== id) { toast('Finish or discard the workout you have going first', 'warn'); go('#/workout'); return; }
  const w = S.workouts.find((x) => x.id === id); if (!w || !w.end) return;
  if (!w.edit) w.edit = { orig: JSON.parse(JSON.stringify(w)) };
  S.activeId = w.id; rpeAsk = null;
  save(true); go('#/workout');
}
on({ 'wo-edit': (el) => editWorkout(el.dataset.id) });

// ---- logging a past workout / moving one to another day ----
export const hhmmOf = (ts) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const atTime = (key, hhmm) => { const d = parseDay(key); const m = toMin(hhmm || '15:45'); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d.getTime(); };
// one duration format everywhere: "45 min", "1h 15m" (same as fmtLength)
export const LENGTHS = [20, 30, 45, 60, 75, 90, 105, 120].map((m) => [m, fmtLength(m * 60000)]);
export const lenOptions = (len) => (LENGTHS.some(([v]) => v === len) ? LENGTHS : [...LENGTHS, [len, fmtLength(len * 60000)]].sort((a, b) => a[0] - b[0]));

// "Sun, Dec 13 (yesterday)" - the picked day in words, since the date box shows it as numbers
const dayHint = (k) => { const p = prettyDay(k); return /^(Today|Yesterday)$/.test(p) ? `${prettyDay(k, { abs: true })} (${p.toLowerCase()})` : p; };
on({ 'past-date': (el) => { const h = document.getElementById('past-hint'); if (h && el.value) h.textContent = dayHint(el.value); } });
function pastForm({ date, time, len, tid, withTpl }) {
  const next = nextTemplate();
  return `<form id="past-f" onsubmit="return false">
    ${field('Day', `<input class="inp" type="date" name="date" value="${date}" max="${dayKey()}" data-change="past-date">`, { hint: `<span id="past-hint">${esc(dayHint(date))}</span>` })}
    ${withTpl ? field('Workout', select('tid', [...S.templates.map((t) => [t.id, t.name]), ['empty', 'Empty workout (add exercises)']], tid || (next ? next.id : 'empty'))) : ''}
    <div class="grid2">
      ${field('Started at', `<input class="inp" type="time" name="time" value="${time}">`)}
      ${field('Took about', select('len', lenOptions(len), len))}
    </div>
  </form>`;
}
function readPast() {
  const f = document.getElementById('past-f'); if (!f) return null;
  const date = f.elements.date.value;
  if (!date || date > dayKey()) { toast('Pick a day up to today', 'warn'); return null; }
  const start = atTime(date, f.elements.time.value);
  if (start > Date.now()) { toast("That time hasn't happened yet", 'warn'); return null; }
  return { date, start, len: Number(f.elements.len.value) || 60, tid: f.elements.tid ? f.elements.tid.value : null };
}
export function openPast(date = addDays(dayKey(), -1)) {
  if (activeWorkout()) { toast('Finish or discard the workout you have going first', 'warn'); go('#/workout'); return; }
  openModal(() => win('Log a past workout', `
    <p class="muted small">Forgot to log a session? Pick the day and fill in your sets like normal - it counts for that day (training-day calories, history, PRs and ranks).</p>
    ${pastForm({ date, time: plannedLift(date) || '15:45', len: 60, withTpl: true })}
    <div class="btn-row">${btn('Start logging', 'past-start', { cls: 'primary grow', ico: 'dumbbell' })}${btn('Cancel', 'modal-close')}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'calendar' }));
}
function openPastEdit(id) {
  const w = S.workouts.find((x) => x.id === id); if (!w) return;
  const len = w.end ? Math.max(1, Math.round((w.end - w.start) / 60000)) : (w.past ? w.past.len : 60);
  openModal(() => win(`Change date - ${esc(w.name)}`, `
    ${pastForm({ date: w.date, time: hhmmOf(w.start), len, withTpl: false })}
    <div class="btn-row">${btn('Save', 'past-update', { cls: 'primary grow', data: `data-id="${w.id}"` })}${btn('Cancel', 'modal-close')}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'calendar' }));
}

on({
  'past-edit': (el) => openPastEdit(el.dataset.id),
  'wd-del': async (el) => {
    if (!(await confirmBox('Delete this workout from history?'))) return;
    S.workouts = S.workouts.filter((w) => w.id !== el.dataset.id); save(); closeAllModals(); rerender();
  },
});

// ================= Template editor =================
let te = null;
function openTplEditor(id) {
  const t = S.templates.find((x) => x.id === id);
  if (!t) return;
  te = JSON.parse(JSON.stringify(t));
  openModal(renderTplEditor, { full: true });
}
function renderTplEditor() {
  return win('Edit Program Day', `
    ${field('Name', `<input class="inp" id="te-name" value="${esc(te.name)}" data-change="te-name">`)}
    <div class="te-list">
      ${te.items.map((it, i) => `
        <div class="te-row">
          <div class="te-head"><span class="te-num">${i + 1}.</span>${exLink(it.ex, { cls: 'te-name' })}<button class="btn te-swap" data-act="te-swap" data-i="${i}" aria-label="Replace ${esc(getEx(it.ex).name)}">⇄ Replace</button></div>
          <div class="te-ctl">
            <input class="inp te-sets" type="number" inputmode="numeric" value="${it.sets}" data-change="te-val" data-i="${i}" data-k="sets" aria-label="Sets">
            <span>x</span>
            <input class="inp te-reps" type="text" value="${esc(it.reps)}" data-change="te-val" data-i="${i}" data-k="reps" aria-label="Reps">
            <span></span>
            <button class="btn sq" data-act="te-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${icon('up', 10)}</button>
            <button class="btn sq" data-act="te-down" data-i="${i}" ${i === te.items.length - 1 ? 'disabled' : ''} aria-label="Move down">${icon('down', 10)}</button>
            <button class="btn sq" data-act="te-del" data-i="${i}" aria-label="Remove">${icon('close', 8)}</button>
          </div>
        </div>`).join('') || '<p class="empty">No exercises yet.</p>'}
    </div>
    <div class="btn-row">${btn('+ Add exercise', 'te-add', { cls: 'wide' })}</div>
    <div class="btn-row mb-pair">${btn('Cancel', 'modal-close')}${btn('Delete day', 'te-remove', { cls: 'danger-fill' })}${btn('Save', 'te-save', { cls: 'primary' })}</div>
  `, { cls: 'full-win', close: 'modal-close', ico: 'dumbbell' });
}
on({
  'te-name': (el) => { te.name = el.value; },
  'te-val': (el) => { const it = te.items[el.dataset.i]; it[el.dataset.k] = el.dataset.k === 'sets' ? Math.max(1, Math.min(20, num(el.value, 3))) : el.value; },
  'te-up': (el) => { const i = Number(el.dataset.i); if (i > 0) [te.items[i - 1], te.items[i]] = [te.items[i], te.items[i - 1]]; drawModals(); },
  'te-down': (el) => { const i = Number(el.dataset.i); if (i < te.items.length - 1) [te.items[i + 1], te.items[i]] = [te.items[i], te.items[i + 1]]; drawModals(); },
  'te-del': (el) => { te.items.splice(Number(el.dataset.i), 1); drawModals(); },
  'te-swap': (el) => {
    const it = te.items[Number(el.dataset.i)]; if (!it) return;
    openExPicker(([id]) => { it.ex = id; closeModal(); drawModals(); }, { single: true, replaceOf: it.ex, title: `Replace ${getEx(it.ex).name}` });
  },
  'te-add': () => openExPicker((ids) => { for (const id of ids) te.items.push({ ex: id, sets: 3, reps: '8' }); closeModal(); drawModals(); }),
  'te-save': () => {
    const n = document.getElementById('te-name'); if (n) te.name = n.value.trim() || te.name;
    S.templates = S.templates.map((t) => (t.id === te.id ? te : t));
    save(); closeModal(); rerender(); toast('Program saved');
  },
  'te-remove': async () => {
    if (!(await confirmBox(`Delete "${esc(te.name)}" from your program?`))) return;
    S.templates = S.templates.filter((t) => t.id !== te.id); save(); closeAllModals(); rerender();
  },
});

export function resetProgram() {
  S.templates = JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
  save();
}

// ================= Plate calculator =================
// Barbells, or the adjustable dumbbell handle ('db': its weight and plate sizes are in Settings - default a
// 5.5 lb handle with 5 / 2.5 / 1.5 lb plates). Type a target to see what to load, or tap plates to build a total.
const pc = { w: 225, dw: 15.5, bar: '45', target: null };
const PLATE_CLS = { 45: 'p45', 35: 'p35', 25: 'p25', 10: 'p10', 5: 'p5', 2.5: 'p2', 1.5: 'p1', 1.25: 'p1' };
const lbTxt = (v) => String(Math.round(v * 100) / 100);
function openPlates(w, bar) {
  pc.target = null;   // opened on its own: just a calculator
  if (bar) pc.bar = String(bar);
  if (w > 0) { if (pc.bar === 'db') pc.dw = w; else pc.w = w; }
  openModal(renderPlates);
}
function pcCfg() {
  if (pc.bar === 'db') { const d = dbSet(S.settings); return { db: true, base: d.w, plates: d.plates, set: d, total: pc.dw }; }
  return { db: false, base: Number(pc.bar) || 45, plates: BAR_PLATES, total: pc.w };
}
function renderPlates() {
  const c = pcCfg();
  const { plates, leftover } = platesFor(c.total, c.base, c.plates);
  const made = Math.round((c.base + 2 * plates.reduce((a, p) => a + p, 0)) * 100) / 100;
  // the left-side copy of each plate is a mirror image: still tappable, but screen readers and Tab hear one of each
  const plateBtn = (p, mirror) => `<button class="pl ${PLATE_CLS[p] || 'p1'}" data-act="pc-rm" data-p="${p}" ${mirror ? 'tabindex="-1" aria-hidden="true"' : `aria-label="Take off a pair of ${p} lb plates"`}>${lbTxt(p)}</button>`;
  const vis = plates.map((p) => plateBtn(p)).join('');
  const thing = c.db ? 'handle' : 'bar';
  // quick totals: barbell classics, or a spread of weights the dumbbell set can actually make
  let quick;
  if (c.db) {
    const lad = ladder(c.base, c.plates, c.set.max > 0 ? c.set.max : c.base + 50);
    const picks = [];
    for (let k = 1; k <= 7; k++) { const t = c.base + 5 * k; const x = lad.reduce((b, v) => (Math.abs(v - t) < Math.abs(b - t) ? v : b), lad[0]); if (x > c.base && !picks.includes(x)) picks.push(x); }
    quick = picks;
  } else quick = [135, 185, 225, 275, 315, 365, 405];
  const near = leftover ? nearestTotals(c) : null;
  const sum = plates.length ? `${lbTxt(c.base)} ${thing} + 2 × (${plates.map(lbTxt).join(' + ')}) = <b>${lbTxt(made)} lb</b>` : `Just the ${thing}: <b>${lbTxt(c.base)} lb</b>`;
  return win(c.db ? 'Dumbbell Plates' : 'Plate Calculator', `
    <div class="grid2">
      ${field(c.db ? 'One dumbbell (lb)' : 'Total weight (lb)', `<input class="inp" id="pc-total" type="number" inputmode="decimal" step="0.5" value="${lbTxt(c.total)}" data-change="pc-w">`)}
      ${field('Bar', select('bar', BARS.map(([v, l]) => [v, v === 'db' ? `Dumbbell ${lbTxt(dbSet(S.settings).w)}` : l]), pc.bar, { data: 'data-change="pc-bar"' }))}
    </div>
    <div class="chips pc-quick">${quick.map((v) => `<button class="btn chip ${Math.abs(c.total - v) < 0.01 ? 'on' : ''}" data-act="pc-set" data-v="${v}">${lbTxt(v)}</button>`).join('')}</div>
    ${c.db ? `<div class="bar-vis sunken db-vis" aria-label="The dumbbell: plates on both sides of the handle">${plates.length ? '' : '<span class="db-empty muted small">just the handle</span>'}<span class="db-side db-left">${[...plates].reverse().map((p) => plateBtn(p)).join('')}</span><span class="db-collar"></span><span class="db-grip"></span><span class="db-collar"></span><span class="db-side">${vis}</span></div>`
      : `<div class="bar-vis sunken bar2 k-${BAR_KIND[pc.bar] || 'straight'}${plates.length > 4 ? ' many' : ''}" role="group" aria-label="${esc(barName(pc.bar))}${plates.length ? `, ${plates.map(lbTxt).join(' + ')} on each side` : ', empty'}">
          <span class="b-sleeve b-l">${[...plates].reverse().map((p) => plateBtn(p, true)).join('')}</span><span class="b-stop"></span>${barArt(BAR_KIND[pc.bar] || 'straight')}<span class="b-stop"></span><span class="b-sleeve b-r">${vis}</span>
          ${plates.length ? '' : `<span class="db-empty muted small">just the ${thing}</span>`}</div>`}
    <p class="big-cal">Each side: <b class="vt">${plates.length ? plates.map(lbTxt).join(' + ') : '0'}</b></p>
    <p class="small pc-sum">${sum}${c.db ? ` <span class="muted">· pair ${lbTxt(made * 2)} lb</span>` : ''}</p>
    ${c.total < c.base ? `<p class="muted small">That's lighter than the ${thing} (${lbTxt(c.base)} lb).</p>`
      : leftover ? `<p class="small pc-warn">Can't make exactly ${lbTxt(c.total)} with these plates.${near.below != null || near.above != null ? ' Closest:' : ''}</p>
        <div class="chips">${[near.below, near.above].filter((v) => v != null).map((v) => `<button class="btn chip" data-act="pc-set" data-v="${v}">${lbTxt(v)} lb</button>`).join('')}</div>` : ''}
    <div class="sub-head">Tap to add a pair</div>
    <div class="chips pc-add">${c.plates.map((p) => `<button class="btn chip" data-act="pc-add" data-p="${p}" aria-label="Add a pair of ${p} lb plates">+${lbTxt(p)}</button>`).join('')}${btn('Clear', 'pc-clear', { cls: 'chip' })}</div>
    <p class="muted small">Tap a plate on the ${thing} to take that pair off.</p>
    ${useLine(made)}
    <div class="btn-row">${c.db ? btn('My dumbbell set', 'db-set-edit', { ico: 'gear' }) : ''}${btn('Close', 'modal-close', { cls: 'grow' })}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'plate' });
}
const barName = (v) => { const b = BARS.find(([k]) => k === String(v)); return b ? b[1] : `${v} lb bar`; };
// Opened from an exercise: where "Use" puts the weight - the first set you haven't checked off, or a new set
function pcAim() {
  const t = pc.target; const w = activeWorkout();
  if (!t || !w || w.id !== t.wid) return null;
  const i = w.ex[t.i] && w.ex[t.i].ex === t.ex ? t.i : w.ex.findIndex((x) => x.ex === t.ex);
  if (i < 0) return null;
  const e = w.ex[i]; const j = e.sets.findIndex((x) => !x.done);
  return { w, i, e, j, name: t.name };
}
function useLine(made) {
  const a = pcAim(); if (!a || !(made > 0)) return '';
  const each = pc.bar === 'db' ? ' each' : '';
  const label = a.j >= 0 ? `Use ${lbTxt(made)} lb${each} for set ${a.j + 1}` : `Add set ${a.e.sets.length + 1} at ${lbTxt(made)} lb${each}`;
  return `<p class="muted small pc-for">For ${esc(a.name)}:</p>
    <div class="btn-row pc-use-row">${btn(label, 'pc-use', { cls: 'primary wide', ico: 'check', data: `data-v="${lbTxt(made)}"` })}</div>`;
}
function nearestTotals(c) {
  return nearest(c.total, c.base, c.plates, c.db && c.set.max > 0 ? c.set.max : undefined);
}
const pcSetTotal = (v) => { if (pc.bar === 'db') pc.dw = Math.max(0, v); else pc.w = Math.max(0, v); };
on({
  'pc-w': (el) => { pcSetTotal(num(el.value, pcCfg().total)); drawModals(); },
  'pc-bar': (el) => {
    const was = pc.bar; pc.bar = el.value;
    const kind = BAR_KIND[pc.bar];
    if (kind === 'hex' || kind === 'ez') { S.settings.barPick = { ...(S.settings.barPick || {}), [kind]: pc.bar }; save(); }
    // an empty bar stays empty on the new bar; a total you typed stays the total
    if (pc.bar !== 'db' && was !== 'db' && pc.w === Number(was)) pc.w = Number(pc.bar);
    if (pc.bar === 'db' && was !== 'db' && !(pc.dw > 0)) pc.dw = dbSet(S.settings).w + 10;
    drawModals();
  },
  'pc-set': (el) => { pcSetTotal(Number(el.dataset.v)); buzz(HAPTIC.press); drawModals(); },
  'pc-add': (el) => {
    const c = pcCfg();
    const { plates } = platesFor(c.total, c.base, c.plates);
    const now = c.base + 2 * plates.reduce((a, p) => a + p, 0);   // start from what's really on the bar
    pcSetTotal(Math.round((now + 2 * Number(el.dataset.p)) * 100) / 100);
    buzz(HAPTIC.press); drawModals();
  },
  'pc-rm': (el) => {
    const c = pcCfg();
    const { plates } = platesFor(c.total, c.base, c.plates);
    const now = c.base + 2 * plates.reduce((a, p) => a + p, 0);
    pcSetTotal(Math.round(Math.max(c.base, now - 2 * Number(el.dataset.p)) * 100) / 100);
    buzz(HAPTIC.press); drawModals();
  },
  'pc-clear': () => { pcSetTotal(pcCfg().base); drawModals(); },
  'pc-use': (el) => {
    const a = pcAim(); const v = el.dataset.v; if (!a || !(Number(v) > 0)) return;
    let j = a.j;
    if (j < 0) { const last = a.e.sets[a.e.sets.length - 1] || { r: '' }; a.e.sets.push({ w: v, r: last.r, done: false }); j = a.e.sets.length - 1; }
    else a.e.sets[j].w = v;
    save(); buzz(HAPTIC.press);
    closeModal(); drawModals(); rerender();
    const inp = document.querySelector(`input[data-k="w"][data-i="${a.i}"][data-j="${j}"]`);
    if (inp) {
      inp.closest('.set')?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      inp.classList.add('pc-filled'); setTimeout(() => inp.classList.remove('pc-filled'), 1400);
    }
  },
  // the adjustable dumbbell set: handle weight, plate sizes, heaviest it loads to, and whether the coach uses it
  'db-set-edit': () => openModal(renderDbSet),
  'db-set-save': () => {
    const f = document.getElementById('dbs'); if (!f) return;
    const w = num(f.elements.w.value, 0);
    const plates = String(f.elements.plates.value).split(/[,\s/]+/).map(Number).filter((p) => p > 0 && p < 100);
    if (!(w > 0 && w < 100)) { toast('Enter the handle weight in lb', 'warn'); return; }
    if (!plates.length) { toast('Enter at least one plate size', 'warn'); return; }
    S.settings.dbHandle = { w, plates: [...new Set(plates)].sort((a, b) => b - a), max: Math.max(0, num(f.elements.max.value, 0)), coach: f.elements.coach.checked };
    save(); closeModal(); drawModals(); rerender();
    toast('Dumbbell set saved', 'check');
  },
  'db-set-reset': () => { delete S.settings.dbHandle; save(); closeModal(); drawModals(); rerender(); },
});
function renderDbSet() {
  const d = dbSet(S.settings);
  const lad = ladder(d.w, d.plates, d.max > 0 ? d.max : d.w + 30).slice(0, 12);
  return win('My Dumbbell Set', `
    <form id="dbs" onsubmit="return false">
      <p class="small muted">For an adjustable dumbbell: the empty handle plus the plates that fit on it.</p>
      <div class="grid2">
        ${field('Handle weight (lb)', `<input class="inp" name="w" type="number" inputmode="decimal" step="0.1" value="${lbTxt(d.w)}">`)}
        ${field('Heaviest per dumbbell (lb, optional)', `<input class="inp" name="max" type="number" inputmode="decimal" step="0.5" value="${d.max || ''}" placeholder="no limit">`)}
      </div>
      ${field('Plate sizes (lb, comma between)', `<input class="inp" name="plates" inputmode="decimal" value="${esc(d.plates.map(lbTxt).join(', '))}">`)}
      <label class="check"><input type="checkbox" name="coach" ${d.coach ? 'checked' : ''}><span>Auto weight &amp; reps uses this set: dumbbell exercises only suggest weights it can make</span></label>
      <p class="small">Weights it makes: <span class="vt">${lad.map(lbTxt).join(', ')}${lad.length === 12 ? ' ...' : ''}</span></p>
      <div class="btn-row">${btn('Save', 'db-set-save', { cls: 'primary grow', type: 'submit' })}${btn('Reset', 'db-set-reset')}${btn('Cancel', 'modal-close')}</div>
    </form>
  `, { cls: 'dialog', close: 'modal-close', ico: 'dumbbell' });
}
// Clock tick for the workout screen
export function tickWorkoutClock() {
  const el = document.getElementById('wo-clock');
  const w = activeWorkout();
  if (el && w) el.textContent = fmtDuration(Date.now() - w.start);
}

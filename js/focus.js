// Focus & weekends: a plan for the day (your must-dos, as many as you need, + when your break starts), a focus timer, a break bank that
// fills as you work, a Sunday check-in and a private quit streak.
//
// The idea: rest you planned feels earned; rest that just happens feels wasted. So the weekend gets a tiny plan,
// the must-dos go first (before the phone), and the fun is unlocked by doing them - not by willpower.
import { S, save, plannedLift } from './store.js';
import { setLiftDay } from './lift.js';
import { dayKey, addDays, parseDay, fmtTime, toMin, esc, uid, buzz, HAPTIC, DOW, prettyDay } from './util.js';
import { win, group, btn, field, on, openModal, closeModal, drawModals, rerender, toast, confirmBox, go, beep } from './ui.js';
import { icon } from './icons.js';

const EARN_BLOCK = 15;   // minutes of guilt-free break per finished focus block
const EARN_TASK = 30;    // ...and per must-do checked off
const LENGTHS = [15, 25, 45];
const FEEL = ['', 'Rough', 'Meh', 'OK', 'Good', 'Great'];
const DID = ['None', 'Some', 'Most', 'All'];
const URGE_MIN = 10;

export const F = () => {
  if (!S.focus) S.focus = { plans: {}, blocks: {}, active: null, checkins: {}, quit: null, len: 25, todo: [] };
  return S.focus;
};
const isWeekend = (key) => [0, 6].includes(parseDay(key).getDay());
export const planFor = (key = dayKey()) => F().plans[key] || null;
const tasksLeft = (p) => (p ? p.tasks.filter((t) => !t.done).length : 0);

// Which day the plan card is about: Friday evening plans Saturday, Saturday evening plans Sunday, otherwise today
export function planDay(now = new Date()) {
  const k = dayKey(now);
  const dow = now.getDay();
  if ((dow === 5 || dow === 6) && now.getHours() >= 17) return addDays(k, 1);
  return k;
}

// Break bank: minutes of guilt-free break earned today
export function bank(key = dayKey()) {
  const blocks = (F().blocks[key] || []).length;
  const p = planFor(key);
  const done = p ? p.tasks.filter((t) => t.done).length : 0;
  const all = !!(p && p.tasks.length && !tasksLeft(p));
  return { blocks, done, mins: blocks * EARN_BLOCK + done * EARN_TASK, free: all };
}
const breakText = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`);

// Is it "must-dos first" time? (a weekend morning with something left and the break not started yet)
export function funGate() {
  const k = dayKey();
  const p = planFor(k);
  if (!p || !tasksLeft(p)) return null;
  if (bank(k).mins > 0) return null;   // break time already earned - it's yours to spend
  const now = new Date();
  if (p.breakAt && now.getHours() * 60 + now.getMinutes() >= toMin(p.breakAt)) return null;
  return { left: tasksLeft(p), breakAt: p.breakAt };
}

// ---------------- the card on Today (weekends, and Friday evening for Saturday) ----------------
export function planCard() {
  const now = new Date();
  const k = planDay(now);
  const dow = parseDay(k).getDay();
  const today = k === dayKey(now);
  const sunday = now.getDay() === 0;
  const showCheckin = sunday && now.getHours() >= 17 && !F().checkins[dayKey(now)];
  if (!isWeekend(k) && !showCheckin) return '';
  const p = planFor(k);
  const dayName = today ? 'Today' : DOW[dow] === 'Sat' ? 'Saturday' : 'Sunday';
  let body;
  if (!p || !p.tasks.length) {
    body = `<p>${today ? 'Weekend day with no plan yet.' : `Plan ${dayName.toLowerCase()} before it starts.`} List your must-dos (as many as you need) and when your break starts - then the rest is yours, guilt-free.</p>
      ${quickAdd(k)}
      <div class="btn-row">${btn(`Plan ${dayName.toLowerCase()}`, 'fp-edit', { cls: 'primary grow', ico: 'calendar', data: `data-k="${k}"` })}</div>`;
  } else {
    const b = bank(k);
    const left = tasksLeft(p);
    const mins = now.getHours() * 60 + now.getMinutes();
    const breakNow = today && (b.free || (p.breakAt && mins >= toMin(p.breakAt)));
    body = `${taskList(k, p)}
      <p class="fp-status">${left ? `${left} to go${p.breakAt ? ` · break at <b>${fmtTime(p.breakAt)}</b>` : ''}` : `${icon('check', 14)} Must-dos done - the rest of ${today ? 'today' : dayName.toLowerCase()} is yours.`}</p>
      ${today ? `<p class="fp-bank">${icon('hourglass', 14)} Break bank: <b>${b.free ? 'free day unlocked' : breakText(b.mins)}</b>${b.free ? '' : ` <span class="muted small">(+${EARN_BLOCK} per focus block, +${EARN_TASK} per must-do)</span>`}</p>` : ''}
      ${breakNow && left === 0 ? '' : today ? `<div class="btn-row">${btn(F().active ? 'Focus block running' : `Start a ${F().len || 25}-min block`, F().active ? 'nav' : 'fx-start', { cls: 'primary grow', ico: 'hourglass', data: F().active ? 'data-to="#/focus"' : '' })}${btn('Edit', 'fp-edit', { data: `data-k="${k}"` })}</div>`
        : `<div class="btn-row">${btn('Edit plan', 'fp-edit', { data: `data-k="${k}"` })}</div>`}`;
  }
  const checkin = showCheckin ? `<div class="alert soft fp-check">${icon('trophy', 16)}<span>Weekend check-in: 2 quick questions.</span>${btn('Check in', 'fc-open', { cls: 'primary' })}</div>` : '';
  if (!isWeekend(k)) return win('Weekend', checkin, { ico: 'calendar' });
  return win(`${dayName}'s plan`, body + checkin, { ico: 'calendar', cls: 'fp-win' });
}

function taskList(k, p) {
  return `<div class="fp-tasks">${p.tasks.map((t) => `
    <label class="check fp-task ${t.done ? 'done' : ''}"><input type="checkbox" data-change="fp-done" data-k="${k}" data-id="${t.id}" ${t.done ? 'checked' : ''}><span>${esc(t.text)}</span></label>`).join('')}</div>
    ${quickAdd(k)}`;
}
// Add a task straight from the card - no limit on how many
function quickAdd(k) {
  return `<form class="fp-add" onsubmit="return false">
    <input class="inp" id="fp-new-${k}" maxlength="60" placeholder="Add a task" autocomplete="off" aria-label="New task">
    ${btn('+ Add', 'fp-add-task', { type: 'submit', data: `data-k="${k}"` })}
  </form>`;
}

// ---------------- this week's tasks ----------------
// General to-dos for the week (Mon-Sun): add as many as you like, check them off, remove them. Weekend must-dos
// you didn't get to move in on Monday so they don't vanish; finished ones clear out when a new week starts.
const weekStart = (key = dayKey()) => addDays(key, -((parseDay(key).getDay() + 6) % 7));
const WT = () => { if (!Array.isArray(F().todo)) F().todo = []; return F().todo; };
export function syncWeek(now = new Date()) {
  const k = dayKey(now);
  const mon = weekStart(k);
  let changed = false;
  const start = parseDay(mon).getTime();
  const keep = WT().filter((t) => !(t.done && (t.doneAt || 0) < start));
  if (keep.length !== WT().length) { F().todo = keep; changed = true; }
  if (!isWeekend(k)) {   // Mon-Fri: last weekend's leftovers (once each)
    for (const wk of [addDays(mon, -2), addDays(mon, -1)]) {
      const p = planFor(wk); if (!p) continue;
      for (const t of p.tasks) {
        if (t.done || t.moved) continue;
        t.moved = true; changed = true;
        if (WT().some((x) => !x.done && x.text.toLowerCase() === t.text.toLowerCase())) continue;
        WT().push({ id: uid(), text: t.text, done: false, from: wk });
      }
    }
  }
  if (changed) save();
}
const weekLeft = () => WT().filter((t) => !t.done).length;
function weekList() {
  const list = WT();
  const left = weekLeft();
  return `<div class="fp-tasks wk-tasks">${list.map((t) => `
    <div class="wk-task">
      <label class="check fp-task ${t.done ? 'done' : ''}"><input type="checkbox" data-change="wk-done" data-id="${t.id}" ${t.done ? 'checked' : ''}><span>${esc(t.text)}${t.from ? ` <small class="wk-from">from ${DOW[parseDay(t.from).getDay()]}</small>` : ''}</span></label>
      <button type="button" class="btn sq" data-act="wk-del" data-id="${t.id}" aria-label="Remove ${esc(t.text)}">${icon('close', 8)}</button>
    </div>`).join('')}</div>
    <form class="fp-add" onsubmit="return false">
      <input class="inp" id="wk-new" maxlength="60" placeholder="Add a task for this week" autocomplete="off" aria-label="New task for this week">
      ${btn('+ Add', 'wk-add', { type: 'submit' })}
    </form>
    <p class="fp-status">${list.length ? (left ? `${left} to go this week` : `${icon('check', 14)} All done for the week.`) : '<span class="muted">Anything to get done this week - homework, forms, errands. Weekend must-dos you don\'t finish land here on Monday.</span>'}</p>`;
}
// Today: every weekday; on the weekend (the day's plan comes first) only while something's left
export function weekCard() {
  syncWeek();
  if (isWeekend(dayKey()) && !weekLeft()) return '';
  return win('This week', weekList(), { ico: 'check', cls: 'wk-win' });
}

// ---------------- plan editor ----------------
// the editor works on a draft so "+ Add task" can redraw without losing what's typed
const fpd = { k: null, rows: [], breakAt: '14:00', lift: '' };
const HINTS = ['e.g. Finish history reading', 'e.g. 30-min lift or run', 'e.g. Clean room', 'e.g. Text coach back', 'e.g. Laundry'];
function syncDraft() {
  const f = document.getElementById('fp-f'); if (!f) return;
  fpd.rows = [...f.querySelectorAll('input[name="task"]')].map((el) => el.value);
  fpd.breakAt = f.elements.breakAt.value; fpd.lift = f.elements.lift.value;
}
function openPlan(k) {
  const p = planFor(k) || { tasks: [], breakAt: '14:00' };
  fpd.k = k; fpd.breakAt = p.breakAt || '14:00'; fpd.lift = plannedLift(k) || '';
  fpd.rows = p.tasks.map((t) => t.text);
  while (fpd.rows.length < 3) fpd.rows.push('');
  openModal(renderPlanEditor);
}
// an example for an empty row that isn't already one of the tasks ("e.g. Laundry" under a row that says Laundry)
function hintFor(i) {
  const have = new Set(fpd.rows.map((r) => r.trim().toLowerCase()));
  const free = HINTS.filter((h) => !have.has(h.replace(/^e\.g\.\s*/i, '').toLowerCase()));
  return (free.length ? free : HINTS)[i % (free.length || HINTS.length)];
}
function renderPlanEditor() {
  const k = fpd.k;
  return win(`Plan ${esc(prettyDay(k))}`, `
    <form id="fp-f" onsubmit="return false">
      <p class="muted small">What makes the day a win: homework, a workout, chores. Most important first, and add as many as you need. Small and specific ("finish history reading") beats big and vague ("do homework").</p>
      <div class="fp-rows">${fpd.rows.map((v, i) => `
        <div class="fp-row"><span class="fp-n">${i + 1}.</span><input class="inp" name="task" value="${esc(v)}" maxlength="60" placeholder="${v ? '' : hintFor(i)}" aria-label="Task ${i + 1}">${fpd.rows.length > 1 ? `<button type="button" class="btn sq" data-act="fp-row-del" data-i="${i}" aria-label="Remove task ${i + 1}">${icon('close', 8)}</button>` : ''}</div>`).join('')}
      </div>
      <div class="btn-row">${btn('+ Add task', 'fp-row-add', { cls: 'wide' })}</div>
      ${field('Break starts at', `<input class="inp" type="time" name="breakAt" value="${esc(fpd.breakAt)}">`, { hint: 'Before then: must-dos first, phone and games after. Tip: in iPhone Settings → Screen Time, set App Limits on YouTube and games until this time.' })}
      ${field('Lifting? <span class="muted">(leave empty for a rest day)</span>', `<input class="inp" type="time" name="lift" value="${esc(fpd.lift)}">`)}
      <div class="btn-row">${btn('Save plan', 'fp-save', { cls: 'primary grow', type: 'submit', data: `data-k="${k}"` })}${planFor(k) ? btn('Clear', 'fp-clear', { cls: 'danger', data: `data-k="${k}"` }) : ''}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'calendar' });
}

// ---------------- focus timer ----------------
export function focusLeft() {
  const a = F().active;
  return a ? a.end - Date.now() : null;
}
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// called every second by the app; returns the tray text while a block runs (or null)
export function tickFocus() {
  const a = F().active;
  if (!a) return null;
  const left = a.end - Date.now();
  const big = document.getElementById('fx-time');
  if (big) big.textContent = mmss(left);
  const bar = document.getElementById('fx-fill');
  if (bar) bar.style.width = `${Math.min(100, ((Date.now() - a.start) / (a.end - a.start)) * 100)}%`;
  if (left <= 0) { finishBlock(); return null; }
  return mmss(left);
}

function startBlock(mins, task = '') {
  const now = Date.now();
  F().active = { start: now, end: now + mins * 60000, mins, task };
  save(true); buzz(HAPTIC.press);
  toast(`${mins}-minute block started. Phone face down.`, 'hourglass');
}

function finishBlock() {
  const a = F().active;
  if (!a) return;
  const k = dayKey(new Date(a.start));
  (F().blocks[k] = F().blocks[k] || []).push({ start: a.start, mins: a.mins, task: a.task || '' });
  F().active = null;
  save(true);
  if (S.settings.sound) beep([660, 880, 1100], 0.14);
  buzz(HAPTIC.success);
  toast(`Block done! +${EARN_BLOCK} min of break earned`, 'check');
  const p = planFor(k);
  const t = a.task && p ? p.tasks.find((x) => x.id === a.task && !x.done) : null;
  if (t) {
    openModal(() => win('Block done', `<p>Nice work. Did you finish <b>${esc(t.text)}</b>?</p>
      <div class="btn-row">${btn('Yes - check it off', 'fx-task-done', { cls: 'primary grow', data: `data-k="${k}" data-id="${t.id}"` })}${btn('Not yet', 'modal-close')}</div>`, { cls: 'dialog', close: 'modal-close', ico: 'check' }));
  }
  rerender();
}

// ---------------- quit streak (private: only shown on this screen) ----------------
// Every urge you beat and every slip can carry a note: what set it off (quick tags + your own words). After a
// few, the patterns show: which triggers keep coming back and what time of day they hit.
const DAY = 86400000;
const TRIGGERS = ['Bored', 'Stressed', 'Tired', 'Lonely', 'Upset', 'Late night', 'In bed', 'On my phone'];
const LOG_MAX = 500;
const streakDays = (q) => Math.max(0, Math.floor((Date.now() - q.start) / DAY));
const qlog = (q) => q.log || (q.log = []);
const clock = (t) => { const d = new Date(t); return fmtTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`); };
const when = (t) => `${prettyDay(dayKey(new Date(t)), { short: true })}, ${clock(t)}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function logRow(e) {
  const slip = e.kind === 'slip';
  const tags = (e.tags || []).map(esc).join(' · ');
  return `<button type="button" class="fq-entry ${slip ? 'slip' : 'urge'}" data-act="fq-open" data-id="${e.id}">
    <span class="fq-kind">${slip ? 'Slipped' : 'Resisted'}</span>
    <span class="fq-when muted small">${esc(when(e.t))}${slip && e.days != null ? ` · after ${plural(e.days, 'day')}` : ''}</span>
    ${tags ? `<span class="fq-tags small">${tags}</span>` : ''}
    ${e.why ? `<span class="fq-why">${esc(e.why)}</span>` : tags ? '' : '<span class="fq-why muted small">No note yet - tap to add what set it off</span>'}
  </button>`;
}

// What keeps setting it off, and when
const PARTS = [[5, 12, 'in the morning'], [12, 17, 'in the afternoon'], [17, 21, 'in the evening'], [21, 24, 'at night (9 PM - midnight)'], [0, 5, 'late at night (after midnight)']];
const partOf = (t) => { const h = new Date(t).getHours(); return PARTS.find(([a, b]) => h >= a && h < b)[2]; };
export function quitPatterns(log) {
  const tags = {};
  for (const e of log) {
    for (const t of e.tags || []) {
      tags[t] = tags[t] || { tag: t, urge: 0, slip: 0 };
      tags[t][e.kind === 'slip' ? 'slip' : 'urge']++;
    }
  }
  const top = Object.values(tags).map((x) => ({ ...x, n: x.urge + x.slip })).sort((a, b) => b.n - a.n || b.slip - a.slip).slice(0, 5);
  const busiest = (list) => {
    if (list.length < 3) return null;
    const c = {};
    for (const e of list) c[partOf(e.t)] = (c[partOf(e.t)] || 0) + 1;
    const [part, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    return n >= 2 && n / list.length >= 0.4 ? { part, n, of: list.length } : null;
  };
  const slips = log.filter((e) => e.kind === 'slip');
  return { top, time: busiest(log), slipTime: slips.length >= 3 ? busiest(slips) : null, urges: log.length - slips.length, slips: slips.length };
}

function quitGroup() {
  const q = F().quit;
  if (!q) {
    return group('Quit streak', `<p class="muted small">Trying to stop something? Track your days here. It stays private: the name you give it only shows on this screen - never in notifications or on the opening screen.</p>
      <div class="btn-row">${btn('Start a streak', 'fq-new', { ico: 'flame' })}</div>`);
  }
  const d = streakDays(q);
  const log = qlog(q);
  const pat = quitPatterns(log);
  const lead = pat.top[0] && pat.top[0].n >= 2 ? pat.top[0] : null;
  const notes = log.length
    ? `<div class="fq-log">${log.slice(-3).reverse().map(logRow).join('')}</div>
      ${lead ? `<p class="small fq-lead">Most common trigger so far: <b>${esc(lead.tag)}</b> (${lead.n} times)</p>` : ''}
      <div class="btn-row">${btn(`All notes & patterns (${log.length})`, 'fq-all')}</div>`
    : '<p class="muted small">Beat an urge or slip? Log it with what set it off. After a few, your patterns show up here - only on this screen.</p>';
  return group('Quit streak', `
    <div class="fq-head"><span class="fq-days"><b class="vt">${d}</b> day${d === 1 ? '' : 's'}</span>
      <span class="muted small">${esc(q.label || 'My streak')}<br>best ${Math.max(q.best || 0, d)} days${q.urges ? ` · ${q.urges} urge${q.urges === 1 ? '' : 's'} beaten` : ''}</span></div>
    <div class="btn-row">${btn('Having an urge', 'fq-urge', { cls: 'primary grow', ico: 'flame' })}${btn('I resisted one', 'fq-log')}</div>
    <div class="btn-row">${btn('I slipped', 'fq-slip', { cls: 'grow' })}${btn('Edit', 'fq-edit')}</div>
    ${notes}`);
}

// The note form for an urge or a slip. fqd keeps what's picked and typed, so a redraw never loses it.
let fqd = null;   // { kind, id, fresh, tags: Set, why }
function openQuitLog(kind, id = null, fresh = false) {
  const q = F().quit; if (!q) return;
  const e = id ? qlog(q).find((x) => x.id === id) : null;
  if (id && !e) return;
  fqd = { kind: e ? e.kind : kind, id: e ? e.id : null, fresh, tags: new Set(e ? e.tags || [] : []), why: e ? e.why || '' : '' };
  openModal(() => {
    const slip = fqd.kind === 'slip';
    const old = fqd.id && !fqd.fresh ? qlog(F().quit || { log: [] }).find((x) => x.id === fqd.id) : null;
    const title = old ? (slip ? 'Slip' : 'Urge beaten') : slip ? 'Reset to day 0' : 'Urge beaten';
    const intro = old ? `<p class="muted small">${slip ? 'Slipped' : 'Resisted'} ${esc(when(old.t))}${slip && old.days != null ? `, after ${plural(old.days, 'day')}` : ''}.</p>`
      : fqd.fresh ? '<p>You rode it out. What set it off? Writing it down helps you see the next one coming.</p>'
        : slip ? '<p>Slips happen - what counts is the next day. What led to it? Knowing the trigger is how you stop the next one.</p>'
          : '<p>Nice. What set it off? Writing it down helps you see the next one coming.</p>';
    const buttons = old ? btn('Save', 'fq-log-save', { cls: 'primary grow', type: 'submit' }) + btn('Delete', 'fq-log-del', { cls: 'danger' })
      : slip ? btn('Reset to day 0', 'fq-log-save', { cls: 'primary grow', type: 'submit' }) + btn('Cancel', 'modal-close')
        : btn('Save', 'fq-log-save', { cls: 'primary grow', type: 'submit' }) + btn(fqd.fresh ? 'Skip' : 'Cancel', 'modal-close');
    return win(title, `
      <form id="fq-lf" onsubmit="return false">
        ${intro}
        <p class="field-label">${slip ? 'What led to it?' : 'What set it off?'} <span class="muted">(tap any that fit)</span></p>
        <div class="chips fq-chips">${TRIGGERS.map((t) => `<button type="button" class="btn chip ${fqd.tags.has(t) ? 'on' : ''}" data-act="fq-chip" data-t="${esc(t)}" aria-pressed="${fqd.tags.has(t)}">${esc(t)}</button>`).join('')}</div>
        ${field(slip ? 'The trigger or root cause, in your words' : 'What happened right before?',
    `<textarea class="inp" name="why" rows="3" maxlength="300" data-input="fq-why" placeholder="${slip ? 'e.g. kept my phone in my room past midnight after a stressful day' : 'e.g. scrolling in bed with nothing to do'}">${esc(fqd.why)}</textarea>`,
    { hint: 'Optional. Only you see this, only on this screen.' })}
        <div class="btn-row">${buttons}</div>
      </form>`, { cls: 'dialog', close: 'modal-close', ico: 'flame' });
  });
}

// Every note, newest first, with the patterns on top
function openQuitAll() {
  openModal(() => {
    const q = F().quit;
    const log = q ? qlog(q) : [];
    const pat = quitPatterns(log);
    const tagRows = pat.top.map((x) => `<li><b>${esc(x.tag)}</b> <span class="muted small">${[x.urge ? `${x.urge} resisted` : '', x.slip ? `${x.slip} slipped` : ''].filter(Boolean).join(' · ')}</span></li>`).join('');
    const timeLine = (t, what) => (t ? `<p class="small">${what} hit most <b>${esc(t.part)}</b> (${t.n} of ${t.of}).</p>` : '');
    const patterns = tagRows || pat.time
      ? `${tagRows ? `<p class="small">What sets it off most:</p><ul class="fq-pat">${tagRows}</ul>` : ''}${timeLine(pat.time, 'Urges and slips')}${timeLine(pat.slipTime, 'Slips')}`
      : '<p class="muted small">Tag a few urges or slips and your patterns show up here.</p>';
    return win('Urges & slips', `
      <p class="muted small">${plural(pat.urges, 'urge')} resisted · ${plural(pat.slips, 'slip')} logged. Tap one to change or delete it.</p>
      ${group('Patterns', patterns)}
      ${group('All notes', log.length ? `<div class="fq-log">${log.slice().reverse().map(logRow).join('')}</div>` : '<p class="muted small">Nothing logged yet.</p>')}
      <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>`, { cls: 'dialog', close: 'modal-close', ico: 'flame' });
  });
}

function addLog(q, entry) {
  const log = qlog(q);
  log.push({ id: uid(), t: Date.now(), tags: [], why: '', ...entry });
  if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
  return log[log.length - 1];
}

let urgeEnd = 0; let urgeTimer = null;
function openUrge() {
  urgeEnd = Date.now() + URGE_MIN * 60000;
  clearInterval(urgeTimer);
  urgeTimer = setInterval(() => {
    const el = document.getElementById('fq-urge-time');
    if (!el) { clearInterval(urgeTimer); return; }
    const left = urgeEnd - Date.now();
    el.textContent = mmss(left);
    if (left <= 0) { clearInterval(urgeTimer); el.textContent = '0:00'; const b = document.getElementById('fq-urge-done'); if (b) b.classList.add('primary'); }
  }, 500);
  openModal(() => win('Ride it out', `
    <p>Urges rise, peak and fade - usually within 10-15 minutes. You don't have to fight it, just wait it out somewhere else.</p>
    <div class="fx-big"><b class="vt" id="fq-urge-time">${mmss(urgeEnd - Date.now())}</b></div>
    <ul class="tips">
      <li>Change rooms. Phone stays behind.</li>
      <li>20 push-ups, or walk outside for 10 minutes.</li>
      <li>Cold water on your face.</li>
      <li>Text or call a friend.</li>
      <li>Start a focus block on one of your must-dos.</li>
    </ul>
    <div class="btn-row">${btn('I rode it out', 'fq-urge-done', { cls: 'grow', data: 'id="fq-urge-done"' })}${btn('Close', 'modal-close')}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'flame' }));
}

function openQuitEdit() {
  const q = F().quit || { label: '', start: Date.now(), best: 0, urges: 0 };
  openModal(() => win(F().quit ? 'Edit streak' : 'Start a streak', `
    <form id="fq-f" onsubmit="return false">
      ${field('Name it <span class="muted">(only you see this)</span>', `<input class="inp" name="label" value="${esc(q.label)}" maxlength="40" placeholder="e.g. No phone in bed">`)}
      ${field('Clean since', `<input class="inp" type="date" name="since" value="${dayKey(new Date(q.start))}" max="${dayKey()}">`)}
      <div class="btn-row">${btn('Save', 'fq-save', { cls: 'primary grow', type: 'submit' })}${F().quit ? btn('Remove', 'fq-del', { cls: 'danger' }) : ''}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'flame' }));
}

// ---------------- Sunday check-in ----------------
function openCheckin() {
  const k = dayKey();
  const c = F().checkins[k] || {};
  for (const key of Object.keys(fcPick)) delete fcPick[key];
  Object.assign(fcPick, c.did != null ? { did: c.did } : {}, c.feel ? { feel: c.feel } : {});
  openModal(() => win('Weekend check-in', `
    <p><b>Did you get your must-dos done this weekend?</b></p>
    <div class="chips fc-did">${DID.map((l, i) => `<button class="btn chip ${c.did === i ? 'on' : ''}" data-act="fc-pick" data-q="did" data-v="${i}">${l}</button>`).join('')}</div>
    <p><b>How do you feel about the weekend?</b></p>
    <div class="chips fc-feel">${FEEL.slice(1).map((l, i) => `<button class="btn chip ${c.feel === i + 1 ? 'on' : ''}" data-act="fc-pick" data-q="feel" data-v="${i + 1}">${l}</button>`).join('')}</div>
    <p class="muted small">Shows up in your weekly report so you can see what makes a good weekend.</p>
    <div class="btn-row">${btn('Save', 'fc-save', { cls: 'primary grow' })}${btn('Cancel', 'modal-close')}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'trophy' }));
}

// For the weekly report: the most recent check-in and this week's focus blocks
export function weekFocus(endKey = dayKey()) {
  let blocks = 0;
  for (let i = 0; i < 7; i++) blocks += (F().blocks[addDays(endKey, -i)] || []).length;
  const last = Object.keys(F().checkins).sort().pop();
  const c = last ? F().checkins[last] : null;
  return { blocks, checkin: c ? { key: last, did: DID[c.did] ?? '-', feel: FEEL[c.feel] || '-' } : null };
}

// ---------------- the Focus screen ----------------
export function renderFocus() {
  syncWeek();
  const k = dayKey();
  const a = F().active;
  const p = planFor(k);
  const b = bank(k);
  const len = F().len || 25;
  const timer = a
    ? `<div class="fx-big"><b class="vt" id="fx-time">${mmss(a.end - Date.now())}</b><span class="muted small">${a.task && p && p.tasks.find((t) => t.id === a.task) ? esc(p.tasks.find((t) => t.id === a.task).text) : 'Focus block'}</span></div>
       <div class="progress thin"><div class="fill" id="fx-fill" style="width:${Math.min(100, ((Date.now() - a.start) / (a.end - a.start)) * 100)}%"></div></div>
       <p class="muted small">Phone face down or in another room. The time is on the taskbar too.</p>
       <div class="btn-row">${btn('Stop early', 'fx-stop', { cls: 'danger' })}</div>`
    : `<div class="chips fx-len">${LENGTHS.map((m) => `<button class="btn chip ${len === m ? 'on' : ''}" data-act="fx-len" data-m="${m}">${m} min</button>`).join('')}</div>
       ${p && tasksLeft(p) ? `<div class="fx-pick">${p.tasks.filter((t) => !t.done).map((t) => btn(`Work on: ${esc(t.text)}`, 'fx-start', { cls: 'wide fx-task', ico: 'play', data: `data-task="${t.id}"` })).join('')}</div>` : ''}
       <div class="btn-row">${btn(`Start ${len}-min block`, 'fx-start', { cls: 'primary grow', ico: 'hourglass' })}</div>
       <p class="muted small">Each finished block adds ${EARN_BLOCK} min to your break bank (+${EARN_TASK} per must-do you check off). Short blocks are easier to start than "do homework".</p>`;
  const planHtml = p && p.tasks.length
    ? `${taskList(k, p)}<p class="fp-status">${tasksLeft(p) ? `${tasksLeft(p)} to go${p.breakAt ? ` · break at <b>${fmtTime(p.breakAt)}</b>` : ''}` : `${icon('check', 14)} All done - the rest of today is yours.`}</p>
       <div class="btn-row">${btn('Edit plan', 'fp-edit', { data: `data-k="${k}"` })}</div>`
    : isWeekend(k) ? `<p class="muted small">No plan for today. Weekends work best with your must-dos written down and a set break time.</p>${quickAdd(k)}<div class="btn-row">${btn('Plan today', 'fp-edit', { cls: 'primary', data: `data-k="${k}"` })}</div>`
    // weekdays: everyday to-dos go in This week below, so just the button (no second "Add a task" box)
    : `<p class="muted small">A must-do list and a break time - mostly for weekends. Everyday to-dos go in This week.</p><div class="btn-row">${btn('Plan today', 'fp-edit', { data: `data-k="${k}"` })}</div>`;
  const tomorrow = addDays(k, 1);
  const nextPlan = isWeekend(tomorrow) && new Date().getHours() >= 15
    ? `<div class="btn-row">${btn(planFor(tomorrow) ? `Edit ${DOW[parseDay(tomorrow).getDay()] === 'Sat' ? 'Saturday' : 'Sunday'}'s plan` : `Plan ${DOW[parseDay(tomorrow).getDay()] === 'Sat' ? 'Saturday' : 'Sunday'}`, 'fp-edit', { ico: 'calendar', data: `data-k="${tomorrow}"` })}</div>` : '';
  const wf = weekFocus();
  return win('Focus', `
    ${group(a ? 'Focus block running' : 'Focus timer', timer)}
    ${group('Break bank', `<p class="fp-bank">${icon('hourglass', 14)} ${b.free ? '<b>Free day unlocked</b> - must-dos are done.' : `<b>${breakText(b.mins)}</b> of guilt-free break earned today`}</p>
      <p class="muted small">${b.blocks} block${b.blocks === 1 ? '' : 's'} today · ${wf.blocks} this week, incl. today. Spend it on YouTube, games, whatever - it's earned.</p>`)}
    ${group("Today's plan", planHtml + nextPlan)}
    ${group('This week', weekList())}
    ${quitGroup()}
    ${group('Weekend check-in', `${wf.checkin ? `<p>Last one (${esc(prettyDay(wf.checkin.key))}): did <b>${esc(wf.checkin.did.toLowerCase())}</b> of the must-dos, felt <b>${esc(wf.checkin.feel.toLowerCase())}</b>.</p>` : '<p class="muted small">Sunday evening: 2 quick questions about the weekend.</p>'}
      <div class="btn-row">${btn('Check in', 'fc-open')}</div>`)}
  `, { ico: 'hourglass' });
}

// ---------------- actions ----------------
const fcPick = {};
on({
  'fp-edit': (el) => openPlan(el.dataset.k || dayKey()),
  'fp-save': (el) => {
    const f = document.getElementById('fp-f');
    const k = el.dataset.k;
    const old = planFor(k);
    const tasks = [...f.querySelectorAll('input[name="task"]')].map((x) => x.value.trim()).filter(Boolean)
      .map((text) => { const prev = old && old.tasks.find((t) => t.text === text); return { id: prev ? prev.id : uid(), text, done: prev ? prev.done : false }; });
    if (!tasks.length) { toast('Add at least one task', 'warn'); return; }
    F().plans[k] = { tasks, breakAt: f.elements.breakAt.value || '' };
    const lift = f.elements.lift.value || null;
    if (lift !== (plannedLift(k) || null)) setLiftDay(k, lift);   // the lift plan (and its reminders) follow
    save(true); buzz(HAPTIC.success); closeModal();
    toast(`Plan saved. ${tasks.length} task${tasks.length > 1 ? 's' : ''}, then it's yours.`, 'calendar');
    rerender();
  },
  'fp-row-add': () => {
    syncDraft(); fpd.rows.push(''); drawModals();
    const all = document.querySelectorAll('#fp-f input[name="task"]'); if (all.length) all[all.length - 1].focus();
  },
  'fp-row-del': (el) => { syncDraft(); fpd.rows.splice(Number(el.dataset.i), 1); if (!fpd.rows.length) fpd.rows.push(''); drawModals(); },
  'fp-add-task': (el) => {
    const k = el.dataset.k; const inp = document.getElementById(`fp-new-${k}`);
    const text = inp ? inp.value.trim() : '';
    if (!text) { if (inp) inp.focus(); return; }
    if (!F().plans[k]) F().plans[k] = { tasks: [], breakAt: '14:00' };
    F().plans[k].tasks.push({ id: uid(), text, done: false });
    save(true); buzz(HAPTIC.tap);
    rerender();
    const next = document.getElementById(`fp-new-${k}`); if (next) next.focus();   // ready for the next one
  },
  'fp-clear': async (el) => {
    if (!(await confirmBox('Clear this plan?', 'Clear plan', 'Clear'))) return;
    delete F().plans[el.dataset.k]; save(); closeModal(); rerender();
  },
  'fp-done': (el) => {
    const p = planFor(el.dataset.k); if (!p) return;
    const t = p.tasks.find((x) => x.id === el.dataset.id); if (!t) return;
    t.done = el.checked;
    save(); buzz(el.checked ? HAPTIC.success : HAPTIC.tap);
    if (el.checked) toast(tasksLeft(p) ? `+${EARN_TASK} min of break. ${tasksLeft(p)} to go.` : 'All must-dos done - the rest of the day is yours!', 'check');
    rerender();
  },
  'wk-add': () => {
    const inp = document.getElementById('wk-new');
    const text = inp ? inp.value.trim() : '';
    if (!text) { if (inp) inp.focus(); return; }
    WT().push({ id: uid(), text, done: false });
    save(true); buzz(HAPTIC.tap); rerender();
    const next = document.getElementById('wk-new'); if (next) next.focus();
  },
  'wk-done': (el) => {
    const t = WT().find((x) => x.id === el.dataset.id); if (!t) return;
    t.done = el.checked; t.doneAt = el.checked ? Date.now() : 0;
    save(); buzz(el.checked ? HAPTIC.success : HAPTIC.tap);
    if (el.checked) toast(weekLeft() ? `Done. ${weekLeft()} left this week.` : 'Everything for the week is done!', 'check');
    rerender();
  },
  'wk-del': (el) => { F().todo = WT().filter((x) => x.id !== el.dataset.id); save(); rerender(); },
  'fx-len': (el) => { F().len = Number(el.dataset.m); save(); rerender(); },
  'fx-start': (el) => {
    if (F().active) { go('#/focus'); return; }
    startBlock(F().len || 25, el.dataset.task || '');
    if (location.hash !== '#/focus') go('#/focus'); else rerender();
  },
  'fx-stop': async () => {
    if (!(await confirmBox('Stop this block? It won\'t count toward your break bank.', 'Stop early', 'Stop'))) return;
    F().active = null; save(true); rerender();
  },
  'fx-task-done': (el) => {
    const p = planFor(el.dataset.k); const t = p && p.tasks.find((x) => x.id === el.dataset.id);
    if (t) { t.done = true; save(); toast(tasksLeft(p) ? `+${EARN_TASK} min of break. ${tasksLeft(p)} to go.` : 'All must-dos done - the rest of the day is yours!', 'check'); }
    closeModal(); rerender();
  },
  'fq-new': () => openQuitEdit(),
  'fq-edit': () => openQuitEdit(),
  'fq-save': () => {
    const f = document.getElementById('fq-f');
    const since = f.elements.since.value ? parseDay(f.elements.since.value).getTime() : Date.now();
    const q = F().quit || { best: 0, urges: 0, slips: 0 };
    F().quit = { ...q, label: f.elements.label.value.trim(), start: Math.min(since, Date.now()) };
    save(true); closeModal(); rerender();
  },
  'fq-del': async () => {
    if (!(await confirmBox('Remove this streak?', 'Remove streak', 'Remove'))) return;
    F().quit = null; save(); closeModal(); rerender();
  },
  'fq-urge': () => openUrge(),
  'fq-urge-done': () => {
    // it counts the moment you say so; the note after is optional (Skip or closing keeps the urge counted)
    const q = F().quit;
    clearInterval(urgeTimer); closeModal(); buzz(HAPTIC.success);
    if (!q) return;
    q.urges = (q.urges || 0) + 1;
    const e = addLog(q, { kind: 'urge' });
    save(); rerender();
    openQuitLog('urge', e.id, true);
  },
  'fq-log': () => openQuitLog('urge'),
  'fq-slip': () => openQuitLog('slip'),
  'fq-open': (el) => { if (F().quit) openQuitLog(null, el.dataset.id); },
  'fq-all': () => openQuitAll(),
  'fq-chip': (el) => {
    if (!fqd) return;
    const t = el.dataset.t;
    if (fqd.tags.has(t)) fqd.tags.delete(t); else fqd.tags.add(t);
    el.classList.toggle('on', fqd.tags.has(t));
    el.setAttribute('aria-pressed', String(fqd.tags.has(t)));
  },
  'fq-why': (el) => { if (fqd) fqd.why = el.value; },
  'fq-log-save': () => {
    const q = F().quit; if (!q || !fqd) return;
    const f = document.getElementById('fq-lf');
    if (f) fqd.why = f.elements.why.value;
    const note = { tags: TRIGGERS.filter((t) => fqd.tags.has(t)), why: fqd.why.trim().slice(0, 300) };
    const e = fqd.id ? qlog(q).find((x) => x.id === fqd.id) : null;
    const { kind, fresh } = fqd;
    fqd = null;
    closeModal();
    if (e) {
      Object.assign(e, note);
      save(); rerender();
      toast(fresh ? 'Noted. That\'s how streaks are built.' : 'Saved', 'flame');
    } else if (kind === 'slip') {
      const days = streakDays(q);
      q.best = Math.max(q.best || 0, days);
      q.slips = (q.slips || 0) + 1;
      addLog(q, { kind: 'slip', days, ...note });
      q.start = Date.now();
      save(true); rerender();
      toast(`Day 0. Your best (${plural(q.best, 'day')}) still counts - go beat it.`, 'flame');
    } else {
      q.urges = (q.urges || 0) + 1;
      addLog(q, { kind: 'urge', ...note });
      save(); rerender(); buzz(HAPTIC.success);
      toast('Urge beaten - noted. That\'s how streaks are built.', 'flame');
    }
  },
  'fq-log-del': async () => {
    const q = F().quit; if (!q || !fqd || !fqd.id) return;
    const e = qlog(q).find((x) => x.id === fqd.id); if (!e) return;
    const slip = e.kind === 'slip';
    if (!(await confirmBox(slip ? 'Delete this slip and its note? Your streak stays as it is - to change the date it starts from, use Edit.' : 'Delete this urge and its note?', 'Delete', 'Delete'))) return;
    q.log = qlog(q).filter((x) => x !== e);
    if (slip) q.slips = Math.max(0, (q.slips || 0) - 1); else q.urges = Math.max(0, (q.urges || 0) - 1);
    fqd = null;
    save(); closeModal(); rerender();
  },
  'fc-open': () => openCheckin(),
  'fc-pick': (el) => {
    fcPick[el.dataset.q] = Number(el.dataset.v);
    el.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === el));
  },
  'fc-save': () => {
    const k = dayKey();
    const c = { ...(F().checkins[k] || {}), ...fcPick };
    if (c.did == null || !c.feel) { toast('Pick an answer for both', 'warn'); return; }
    F().checkins[k] = { did: c.did, feel: c.feel, at: Date.now() };
    save(true); closeModal(); buzz(HAPTIC.success);
    toast('Thanks - see you next weekend.', 'trophy'); rerender();
  },
});

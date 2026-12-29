// Lift plan: when you lift on each day of a usual week, plus changes for specific dates ("lift Saturday at 10",
// "skip Wednesday"). It decides lift day vs rest day (training-day calories and carbs follow) and drives the lift
// notifications (pre-lift fuel, then time to lift - see liftRems in reminders.js).
import { S, save, plannedLift, plannedWo, targets } from './store.js';
import { dayKey, addDays, parseDay, prettyDay, fmtTime, DOW, esc, buzz, HAPTIC, abbr } from './util.js';
import { win, group, btn, field, select, on, openModal, closeModal, drawModals, rerender, toast } from './ui.js';
import { syncPush } from './reminders.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const L = () => S.lift;
export const usualLift = (dow) => (L().week || {})[dow] || null;
const anyTime = () => Object.values(L().week || {}).find(Boolean) || '15:45';
const isChanged = (key) => Object.prototype.hasOwnProperty.call(L().dates, key);
const dayLabel = (key) => (key === dayKey() ? 'Today' : key === addDays(dayKey(), 1) ? 'Tomorrow' : prettyDay(key));

function changed() {
  // old one-off changes aren't needed any more; Control Panel's lift days follow the usual week
  const cut = addDays(dayKey(), -2);
  for (const k of Object.keys(L().dates)) if (k < cut) delete L().dates[k];
  S.settings.liftDays = Object.keys(L().week).map(Number).sort();
  const gym = S.reminders.find((r) => r.id === 'gym');
  if (gym && S.settings.liftDays.length) gym.days = [...S.settings.liftDays];
  save(true);
  if (S.notify.method === 'ntfy') { S.notify.lastSync = 0; syncPush({ force: true }).catch(() => {}); }
}

// Lift (t = 'HH:MM') or rest (t = null) on one date. Matching the usual week just drops the change.
export function setLiftDay(key, t) {
  t = t || null;
  if (t === usualLift(parseDay(key).getDay())) delete L().dates[key]; else L().dates[key] = t;
  const d = S.days[key];
  if (d && d.dayType) delete d.dayType;  // the plan decides now (older versions saved a choice on the day)
  changed();
}
// Today's Lift / Rest switch: lifting today uses the usual time for this weekday (or your usual lift time)
export function liftToday(lift) {
  const k = dayKey();
  setLiftDay(k, lift ? usualLift(parseDay(k).getDay()) || anyTime() : null);
}
function setWeek(dow, t) {
  if (t) L().week[dow] = t; else delete L().week[dow];
  changed();
}

// The next 7 days at a glance (Gym screen)
// A row of day chips: "Tue / 3:45 PM", "Thu* / rest" (* = changed for that date only)
function chipStrip(k0, n, wo = false) {
  const chips = Array.from({ length: n }, (_, i) => addDays(k0, i)).map((k) => {
    // a day you actually lifted is a lift day, whatever the plan said: it shows when you started
    const did = S.workouts.filter((w) => w.date === k).sort((a, b) => a.start - b.start)[0];
    const t = did ? `${new Date(did.start).getHours()}:${String(new Date(did.start).getMinutes()).padStart(2, '0')}` : plannedLift(k);
    // on the Gym screen, a pasted plan shows which workout ("D4")
    const pl = wo ? plannedWo(k) : null;
    const tm = t ? fmtTime(t).replace(':00 ', ' ') : '';
    const lbl = `${k === dayKey() ? 'Today' : DOW[parseDay(k).getDay()]}`;
    return `<button class="lp-chip ${t ? 'on' : ''} ${k === dayKey() ? 'today' : ''} ${isChanged(k) ? 'chg' : ''}" data-act="lp-day" data-k="${k}" aria-label="${esc(dayLabel(k))}: ${t ? `lift ${fmtTime(t)}` : 'rest'}${pl ? `, planned ${esc(pl.name)}` : ''}${isChanged(k) ? ' (changed)' : ''}">
      <span>${lbl}</span><b>${t ? `${tm.split(' ')[0]}${tm.split(' ')[1] === 'AM' ? '<small>am</small>' : ''}` : 'rest'}</b>${n > 7 ? `<i>${parseDay(k).getDate()}</i>` : ''}${pl ? `<em class="lp-wo">${esc(abbr(pl.name))}</em>` : ''}</button>`;
  }).join('');
  return `<div class="lp-strip">${chips}</div>`;
}
export function liftPlanGroup() {
  const k0 = dayKey();
  return group('Lift plan', chipStrip(k0, 7, true)
    + `<div class="btn-row">${btn('Plan my lifts', 'lp-open', { ico: 'calendar', cls: 'grow' })}</div>`,
  { hint: ['liftplan', 'Tap a day to change it (<b class="acc">*</b> = changed for that day only). Lift days get training-day calories, a pre-lift fuel reminder and a "time to lift" push.'] });
}

// One line for Today
export function liftLine(key = dayKey()) {
  const did = S.workouts.find((w) => w.date === key);
  if (did) return did.end ? (key === dayKey() ? 'Lifted today' : 'Lifted') : 'Lifting now';
  const t = plannedLift(key);
  return t ? `Lift at ${fmtTime(t)}` : '';
}

export function openLiftPlan() {
  openModal(() => {
    const k0 = dayKey();
    // only the dates that differ from the usual week (a Saturday lift, a skipped day)
    const rows = Object.keys(L().dates).filter((k) => k >= k0).sort().map((k) => {
      const t = plannedLift(k);
      const usual = usualLift(parseDay(k).getDay());
      return `<button class="row lp-row" data-act="lp-day" data-k="${k}">
        <span class="row-main"><span class="row-name">${esc(dayLabel(k))}</span>
        <span class="row-sub">${usual ? `usually ${fmtTime(usual)}` : 'usually rest'}</span></span>
        <span class="tag ${t ? 'dt-train' : 'dt-rest'}">${t ? `Lift ${fmtTime(t)}` : 'Skipped'}</span>
      </button>`;
    }).join('');
    const week = [1, 2, 3, 4, 5, 6, 0].map((dow) => {
      const t = usualLift(dow);
      return `<div class="lp-week-row">
        <label class="check"><input type="checkbox" data-change="lp-week-on" data-dow="${dow}" ${t ? 'checked' : ''}><span>${DAY_NAMES[dow]}</span></label>
        <input class="inp lp-time" type="time" value="${t || ''}" data-change="lp-week-time" data-dow="${dow}" ${t ? '' : 'disabled'} aria-label="${DAY_NAMES[dow]} lift time">
      </div>`;
    }).join('');
    const pre = Number(L().pre) || 0;
    return win('Lift Plan', `
      ${group('Usual week', `<p class="muted small">Days you normally lift and when.</p>${week}`)}
      ${group('Changed days', `${rows ? `<div class="list">${rows}</div>` : '<p class="muted small">None - every day follows your usual week.</p>'}
        <p class="muted small">To change one date (a Saturday lift, a skipped day), tap it:</p>${chipStrip(k0, 14)}`)}
      ${group('Notifications', `${field('Pre-lift fuel', select('lpPre', [[0, 'Off'], [45, '45 min before'], [60, '1 hour before'], [75, '75 min before'], [90, '1.5 hours before'], [120, '2 hours before']], pre, { data: 'data-change="lp-pre"' }))}
        <div class="act-line"><span class="muted">Then a "Time to lift" push at your lift time.</span><button class="btn" data-act="nav" data-to="#/reminders">Reminders</button></div>`, { hint: ['liftnotif', 'If the fuel reminder lands in class it waits for the bell (and is skipped if that\'s right before you lift). Both come from one reminder in Reminders.'] })}
      <div class="btn-row">${btn('Done', 'modal-close', { cls: 'primary grow', ico: 'check' })}</div>
      <p class="muted small center">Changes save as you make them.</p>
    `, { cls: 'full-win', close: 'modal-close', ico: 'dumbbell' });
  }, { full: true });
}

function openLiftDay(key) {
  const dow = parseDay(key).getDay();
  const t = plannedLift(key);
  openModal(() => win(esc(prettyDay(key)), `
    <form id="lp-f" onsubmit="return false">
      ${field('This day', select('mode', [['lift', 'Lift'], ['rest', 'Rest day']], t ? 'lift' : 'rest'))}
      ${field('Start time', `<input class="inp" type="time" name="time" value="${t || usualLift(dow) || anyTime()}">`)}
      <label class="check"><input type="checkbox" name="every"><span>Every ${DAY_NAMES[dow]} (change my usual week)</span></label>
      <div class="btn-row">${btn('Save', 'lp-save', { cls: 'primary grow', type: 'submit', data: `data-k="${key}"` })}${isChanged(key) ? btn('Back to usual', 'lp-usual', { data: `data-k="${key}"` }) : ''}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'dumbbell' }));
}

on({
  'lp-open': () => openLiftPlan(),
  'lp-day': (el) => openLiftDay(el.dataset.k),
  'lp-save': (el) => {
    const f = document.getElementById('lp-f');
    const k = el.dataset.k;
    const lift = f.elements.mode.value === 'lift';
    const t = lift ? f.elements.time.value || anyTime() : null;
    if (f.elements.every.checked) {
      delete L().dates[k];
      setWeek(parseDay(k).getDay(), t);
    } else setLiftDay(k, t);
    buzz(HAPTIC.success); closeModal();
    const tg = targets(k);
    toast(`${dayLabel(k)}: ${lift ? `lift at ${fmtTime(t)}` : 'rest day'} · ${tg.cal} kcal`, lift ? 'dumbbell' : 'check');
    rerender(); drawModals();
  },
  'lp-usual': (el) => { delete L().dates[el.dataset.k]; changed(); closeModal(); rerender(); drawModals(); },
  'lp-week-on': (el) => {
    const dow = Number(el.dataset.dow);
    setWeek(dow, el.checked ? usualLift(dow) || anyTime() : null);
    rerender(); drawModals();
  },
  'lp-week-time': (el) => { if (el.value) { setWeek(Number(el.dataset.dow), el.value); rerender(); drawModals(); } },
  'lp-pre': (el) => { L().pre = Number(el.value) || 0; changed(); },
});

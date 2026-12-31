// Sleep: one tap at night ("Going to bed"), one in the morning ("I'm up"), or type the times in.
// Each night is saved under the morning you woke up: S.sleep.log['2026-11-25'] = { bed: '22:40', wake: '06:05', q: 4 }.
// Shows last night, the 7-day average, sleep debt against your goal, how steady your bedtime is, and the bedtime
// that gets you your goal before your alarm. The reminders (log your sleep, wind down, bedtime) live with the others.
import { S, save } from './store.js';
import { dayKey, addDays, prettyDay, shortDate, esc, toMin, fromMin, fmtTime, pad2, buzz, HAPTIC, parseDay, DOW, DOW1 } from './util.js';
import { win, group, btn, field, select, on, rerender, toast, confirmBox, openModal, closeModal, formData } from './ui.js';
import { icon } from './icons.js';
import { syncPush, remTime, placeReminder } from './reminders.js';
import { soundsCard } from './sounds.js';
import { cheerSleep } from './cheer.js';

export const QUALITY = ['', 'Awful', 'Rough', 'OK', 'Good', 'Great'];
const HOUR = 3600000;
const FALL_ASLEEP = 15;  // minutes it usually takes to fall asleep
const SLEEP_REMS = ['sleeplog', 'winddown', 'bedtime'];

const hhmm = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const goalH = () => Number(S.sleep.goal) || 9;

// Minutes asleep for a logged night (bed after midnight works too)
export function nightMins(n) {
  if (!n || !n.bed || !n.wake) return 0;
  let m = toMin(n.wake) - toMin(n.bed);
  if (m <= 0) m += 1440;
  return m;
}
export function hm(mins) {
  const r = Math.max(0, Math.round(mins));
  return `${Math.floor(r / 60)}h ${pad2(r % 60)}m`;
}

// The night that ended this morning (or on `key`)
export const nightOf = (key = dayKey()) => S.sleep.log[key] || null;

// Short last night? Used to go a little lighter in the gym.
export function shortNight() {
  const n = nightOf();
  const m = n ? nightMins(n) : 0;
  return m && m < 6.5 * 60 ? m : 0;
}

export function sleepStats(days = 7, end = dayKey()) {
  const goal = goalH() * 60;
  const nights = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = addDays(end, -i);
    const n = S.sleep.log[k];
    if (n && n.bed && n.wake) nights.push({ k, ...n, mins: nightMins(n) });
  }
  const avg = nights.length ? nights.reduce((a, n) => a + n.mins, 0) / nights.length : null;
  const debt = nights.reduce((a, n) => a + Math.max(0, goal - n.mins), 0);
  // How steady your bedtime is: average distance from your usual bedtime. Bedtimes before noon count as after midnight.
  const bedM = nights.map((n) => { const m = toMin(n.bed); return m < 12 * 60 ? m + 1440 : m; });
  const mean = bedM.length ? bedM.reduce((a, b) => a + b, 0) / bedM.length : 0;
  const spread = bedM.length >= 3 ? bedM.reduce((a, b) => a + Math.abs(b - mean), 0) / bedM.length : null;
  return { goal, nights, avg, debt, spread, usualBed: bedM.length ? fromMin(Math.round(mean) % 1440) : null };
}

// Lights out to get your goal before your wake-up time (with time to fall asleep)
export function idealBedtime(hours = goalH()) {
  const m = toMin(S.schedule.wake || '06:00') - hours * 60 - FALL_ASLEEP;
  return fromMin(((m % 1440) + 1440) % 1440);
}
function bedToWake() {
  let m = toMin(S.schedule.wake || '06:00') - toMin(S.schedule.sleep || '22:30');
  if (m <= 0) m += 1440;
  return m;
}

function logNight(key, bed, wake, q) {
  S.sleep.log[key] = { bed, wake, ...(q ? { q } : {}) };
  save(true);
  resync();  // tonight's wind-down and bedtime pushes carry the sleep debt, so queue them with the new number
}

// ================= Sleep debt in the evening reminders =================
// Wind down and Bedtime say how much sleep you owe (last 7 nights against your goal) and what tonight's bedtime
// gets you, so the push is worth acting on. key = the day whose night is coming (its morning's sleep counts).
export const DEBT_REMS = new Set(['winddown', 'bedtime']);

// Tonight's best bedtime for paying sleep debt back: enough time before your wake-up for your goal plus a slice of
// the debt (a quarter of it, at most an hour extra a night - you can't bank it all back at once), but never before
// the time you can actually fall asleep (S.sleep.earliest, 9 PM by default) and never later than your usual
// bedtime. No debt: your usual bedtime. The Wind down and Bedtime reminders follow it tonight.
const evening = (m) => (m < 12 * 60 ? m + 1440 : m);   // after-midnight times sort after 11 PM
export function recoveryBedtime(key = dayKey()) {
  const st = sleepStats(7, key);
  const usual = S.schedule.sleep || '22:30';
  const wake = toMin(S.schedule.wake || '06:00');
  const goal = goalH() * 60;
  const sleepFrom = (t) => ((wake - toMin(t)) % 1440 + 1440) % 1440 - FALL_ASLEEP;
  const extra = st.nights.length && st.debt >= 15 ? Math.min(60, Math.round(st.debt / 4 / 5) * 5) : 0;
  if (!extra) return { time: usual, debt: st.debt, extra: 0, sleep: sleepFrom(usual), capped: false, moved: false, nights: st.nights.length };
  const want = evening((((wake - goal - extra - FALL_ASLEEP) % 1440) + 1440) % 1440);
  const floor = evening(toMin(S.sleep.earliest || '21:00'));
  let b = Math.min(Math.max(want, floor), evening(toMin(usual)));
  b = Math.round(b / 5) * 5;
  const time = fromMin(b % 1440);
  return { time, debt: st.debt, extra, sleep: sleepFrom(time), capped: want < floor, moved: time !== usual, nights: st.nights.length };
}

export function sleepNudge(id, key = dayKey()) {
  const rec = recoveryBedtime(key);
  if (!rec.nights || !DEBT_REMS.has(id)) return null;   // nothing logged yet: the usual message
  const goal = goalH() * 60;
  const owed = rec.debt >= 15;
  const nights = rec.nights === 1 ? 'last night' : `the last ${rec.nights} nights`;
  const title = owed ? `${hm(rec.debt)} sleep debt` : 'no sleep debt';
  const dur = (m) => (m < 60 ? `${Math.round(m)}m` : hm(m));
  const gets = rec.sleep > goal + 5 ? `your ${goalH()}h plus ${dur(rec.sleep - goal)} paid back`
    : rec.sleep >= goal - 5 ? `your full ${goalH()}h`
    : `${dur(goal - rec.sleep)} under your ${goalH()}h${rec.capped ? ' - as early as you can fall asleep' : ''}`;
  if (id === 'bedtime') {
    return { title, msg: owed
      ? `Lights out now: ${hm(rec.sleep)} before your alarm, ${gets}. You're ${hm(rec.debt)} short over ${nights} - this is how it comes back. Tap "Going to bed" in Macros.`
      : 'Lights out now and keep your run of full nights going. Tap "Going to bed" in Macros.' };
  }
  return { title, msg: owed
    ? `You're ${hm(rec.debt)} short on sleep over ${nights}. Lights out by ${fmtTime(rec.time)} tonight = ${hm(rec.sleep)} of sleep, ${gets}. Screens off, set out tomorrow's stuff.`
    : `No sleep debt over ${nights} - keep it that way. Bed at ${fmtTime(rec.time)} gets you ${hm(rec.sleep)}. Screens off, set out tomorrow's stuff.` };
}
// Tonight's number is known once this morning's sleep is in (or by mid-afternoon if it never gets logged)
export function sleepReady(now = new Date()) {
  return !!S.sleep.log[dayKey(now)] || now.getHours() >= 14 || !Object.keys(S.sleep.log).length;
}

// ================= Putting sleep up front =================
// Nights in a row at your goal (10 min of slack), ending this morning - or yesterday morning if today's isn't logged yet
export function sleepStreak() {
  const goal = goalH() * 60 - 10;
  let k = dayKey();
  if (!S.sleep.log[k]) k = addDays(k, -1);
  let n = 0;
  while (S.sleep.log[k] && nightMins(S.sleep.log[k]) >= goal && n < 400) { n++; k = addDays(k, -1); }
  return n;
}
const atMin = (m) => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() + m * 60000; };
// Tonight: lights-out time (the payback bedtime when you owe sleep), when that is as a timestamp, and the caffeine
// cut-off 8 hours before it (the Sleep Foundation's rule of thumb).
export function tonightPlan(now = new Date()) {
  const rec = recoveryBedtime(dayKey(now));
  const outM = toMin(rec.time);
  const nowM = now.getHours() * 60 + now.getMinutes();
  // before 4 AM it's still last night's bedtime; otherwise tonight's (after-midnight bedtimes land tomorrow)
  let at = atMin(outM);
  if (now.getHours() >= 4 && outM < 12 * 60) at += 1440 * 60000;
  if (now.getHours() < 4 && outM >= 12 * 60) at -= 1440 * 60000;
  const until = Math.round((at - now.getTime()) / 60000);
  const cutM = ((outM - 8 * 60) % 1440 + 1440) % 1440;
  return { ...rec, at, until, nowM, cutoff: fromMin(cutM), cutM };
}
// Caffeine: coffee drinks, energy drinks, pre-workout, tea, colas (not decaf)
const CAFF = /coffee|espresso|latte|cappuccino|americano|cold brew|mocha|macchiato|frappuccino|energy drink|red bull|monster|celsius|\bbang\b|reign|ghost energy|\bc4\b|pre-?workout|5-hour|rockstar|alani|prime energy|yerba|matcha|black tea|green tea|iced tea|sweet tea|chai|\bcola\b|coke|pepsi|dr\.? ?pepper|mountain dew|mtn dew/i;
export const isCaffeinated = (name) => !!name && CAFF.test(name) && !/decaf|caffeine.?free/i.test(name);
// had caffeine logged in the last two weeks? (then the cut-off line is worth showing)
export function drinksCaffeine() {
  for (let i = 0; i < 14; i++) {
    const d = S.days[addDays(dayKey(), -i)];
    if (d && (d.food || []).some((e) => isCaffeinated(e.name))) return true;
  }
  return false;
}
export function caffeineLine(now = new Date()) {
  if (!drinksCaffeine()) return '';
  const p = tonightPlan(now);
  if (p.nowM < 9 * 60 || p.nowM >= p.cutM) return '';
  return `<p class="caf-line muted small">${icon('moon', 14)} Caffeine cut-off <b>${fmtTime(p.cutoff)}</b> - 8 hours before tonight's ${fmtTime(p.time)} lights out.</p>`;
}
// What last night means for today's training
export function recoveryLine({ rest = false } = {}) {
  const n = nightOf();
  if (!n) return '';
  const m = nightMins(n);
  const goal = goalH() * 60;
  if (rest) {   // rest day: only worth a line when you're short, and then it's about tonight
    return m >= goal - 10 ? '' : `<p class="rec-line${m < 6.5 * 60 ? ' low' : ''}">${icon('moon', 14)} <span><b>${hm(m)}</b> last night. Rest day - a good night to catch up: lights out by ${fmtTime(tonightPlan().time)}.</span></p>`;
  }
  if (m >= goal - 10) return `<p class="rec-line good">${icon('moon', 14)} <span><b>${hm(m)}</b> of sleep last night - fully charged. Go get it.</span></p>`;
  if (m < 6.5 * 60) return `<p class="rec-line low">${icon('moon', 14)} <span><b>${hm(m)}</b> last night - the coach eases today's weights a little. Smooth reps, and bed early tonight.</span></p>`;
  return `<p class="rec-line">${icon('moon', 14)} <span><b>${hm(m)}</b> last night - ${hm(goal - m)} short of your ${goalH()}h. Tonight's sleep is where today's work turns into muscle.</span></p>`;
}
// The wind-down list (tap to tick; resets each evening)
const WIND = [
  ['screens', 'Screens dim, phone charging away from the bed'],
  ['gear', 'Tomorrow\'s stuff packed: bag, clothes, water bottle'],
  ['room', 'Room cool and dark'],
];
function windDone() {
  const k = dayKey(new Date(Date.now() - 4 * HOUR));   // after midnight still counts as this evening
  return S.sleep.wind && S.sleep.wind.k === k ? S.sleep.wind.done : [];
}
// other features add a line to the evening card (a game coming up)
export const tonightNotes = [];
// Today's evening card: a countdown to lights out, from 3 hours before it until 2 hours after (unless you're in bed)
export function tonightCard(now = new Date()) {
  const bedAt = S.sleep.bedAt && Date.now() - S.sleep.bedAt < 16 * HOUR ? S.sleep.bedAt : 0;
  if (bedAt) return '';
  const p = tonightPlan(now);
  if (p.until > 180 || p.until < -120) return '';
  const done = windDone();
  const late = p.until <= 0;
  const left = (() => { let m = toMin(S.schedule.wake || '06:00') - p.nowM; if (m <= 0) m += 1440; return Math.max(0, m - FALL_ASLEEP); })();
  const why = p.extra ? `${fmtTime(p.time)} starts paying back your <b class="sl-debt">${hm(p.debt)}</b> sleep debt.`
    : `${fmtTime(p.time)} gets you ${goalH()}h before your ${fmtTime(S.schedule.wake || '06:00')} alarm.`;
  return `<div class="tonight">
    <div class="tn-count">${late
      ? `<span class="tn-lbl">Past lights out</span><b class="vt">${fmtTime(p.time)}</b>`
      : `<span class="tn-lbl">Lights out in</span><b class="vt" data-sl-cd="${p.at}">${hm(p.until)}</b>`}</div>
    <p class="tn-why">${late ? `Bed now still gets you <b>${hm(left)}</b>. Every bit counts.` : why}</p>
    ${tonightNotes.map((f) => f(now)).filter(Boolean).map((t) => `<p class="tn-note">${icon('football', 14)} <b>${esc(t)}</b></p>`).join('')}
    <div class="tn-wind" role="group" aria-label="Wind-down">${WIND.map(([id, t]) => `<button type="button" class="tn-step ${done.includes(id) ? 'on' : ''}" data-act="sl-wind" data-id="${id}" aria-pressed="${done.includes(id)}"><span class="tn-box">${done.includes(id) ? icon('check', 14) : ''}</span><span>${t}</span></button>`).join('')}</div>
    <div class="btn-row">${btn('Going to bed', 'sl-bed', { cls: 'primary grow', ico: 'moon' })}${btn('Sleep sounds', 'nav', { ico: 'speaker', data: 'data-to="#/sounds"' })}</div>
  </div>`;
}
// keep the countdown ticking without redrawing the screen
if (typeof window !== 'undefined') {
  setInterval(() => {
    document.querySelectorAll('[data-sl-cd]').forEach((el) => {
      const m = Math.round((Number(el.dataset.slCd) - Date.now()) / 60000);
      el.textContent = hm(Math.max(0, m));
    });
  }, 20000);
}
// Caffeine logged after the cut-off: one friendly heads-up a day
const cafSeen = new Set();
export function startSleepNudges() {
  if (typeof window === 'undefined') return;
  window.addEventListener('macros:save', () => {
    const k = dayKey();
    const d = S.days && S.days[k];
    if (!d || !d.food || !d.food.length || (S.sleep.cafWarn === k)) return;
    // anything just logged (a saved meal adds several at once) that has caffeine in it
    const e = d.food.find((x) => x.t && Math.abs(Date.now() - x.t) <= 8000 && !cafSeen.has(x.id) && isCaffeinated(x.name));
    if (!e) return;
    cafSeen.add(e.id);
    const p = tonightPlan();
    if (p.nowM < p.cutM && p.nowM >= 4 * 60) return;
    S.sleep.cafWarn = k; save();
    setTimeout(() => toast(`Heads up: caffeine after ${fmtTime(p.cutoff)} is still in you at ${fmtTime(p.time)} lights out. Water from here.`, 'moon'), 600);
  });
}
// Morning log: hit your goal? celebrate it (once a morning)
function afterLog() {
  const n = nightOf();
  const m = n ? nightMins(n) : 0;
  if (m && m >= goalH() * 60 - 10 && !(S.cheer && S.cheer.sleep === dayKey())) {
    S.cheer = { ...(S.cheer || {}), sleep: dayKey() }; save();
    cheerSleep(hm(m), sleepStreak());
    return true;
  }
  return false;
}

// ================= Today card =================
// Night: "Going to bed". Morning: "I'm up" (after going to bed) or a quick form. After logging: last night + how it was.
export function sleepCard({ compact = false, noEvening = false } = {}) {
  const now = new Date();
  const h = now.getHours();
  const nowM = h * 60 + now.getMinutes();
  const k = dayKey();
  const night = nightOf(k);
  const bedAt = S.sleep.bedAt && Date.now() - S.sleep.bedAt < 16 * HOUR ? S.sleep.bedAt : 0;
  const morning = h >= 3 && h < 17;
  const evening = nowM >= toMin(S.schedule.sleep || '22:30') - 150 || h < 3;
  const link = compact ? '' : `<div class="btn-row"><button class="btn" data-act="nav" data-to="#/sleep">${icon('moon', 16)} Sleep history</button></div>`;

  if (bedAt && !night && morning) {
    return `<div class="sleep-card">
      <p>${icon('moon', 16)} In bed at <b>${fmtTime(hhmm(new Date(bedAt)))}</b>. Morning!</p>
      <div class="btn-row">${btn('I\'m up', 'sl-up', { cls: 'primary grow', ico: 'sun' })}${btn('Fix times', 'sl-add')}</div>
    </div>`;
  }
  if (bedAt && !morning) {
    return `<div class="sleep-card">
      <p>${icon('moon', 16)} In bed since <b>${fmtTime(hhmm(new Date(bedAt)))}</b>. Good night - phone down.</p>
      <div class="btn-row">${btn('Sleep sounds', 'nav', { ico: 'speaker', data: 'data-to="#/sounds"' })}${btn('Not yet', 'sl-unbed')}</div>
    </div>`;
  }
  if (!night && morning) {
    return `<div class="sleep-card">
      <p><b>How did you sleep?</b></p>
      <div class="sl-form">
        ${field('Bed', `<input id="sl-bed" class="inp" type="time" value="${esc(S.schedule.sleep || '22:30')}">`)}
        ${field('Up', `<input id="sl-wake" class="inp" type="time" value="${esc(S.schedule.wake || '06:00')}">`)}
      </div>
      ${qualityChips(0, 'sl-pick')}
      <div class="btn-row">${btn('Save', 'sl-save', { cls: 'primary grow' })}${link}</div>
    </div>`;
  }
  let out = '';
  if (night && !compact && h < 12) {   // after the morning, last night's sleep lives on the Sleep page
    const m = nightMins(night);
    const short = goalH() * 60 - m;
    out += `<p class="sl-last">${icon('moon', 16)} Last night <b class="vt">${hm(m)}</b>${night.q ? ` · ${QUALITY[night.q]}` : ''}
      <span class="muted small">${short > 20 ? `· ${hm(short)} under your ${goalH()}h goal` : '· goal hit'}</span></p>`;
  }
  if (night && !night.q) out += `<p class="muted small">How did last night feel?</p>${qualityChips(0, 'sl-q')}`;
  if (evening && !bedAt && !noEvening) {
    out += `<div class="btn-row">${btn('Going to bed', 'sl-bed', { cls: 'primary grow', ico: 'moon' })}</div>
      <p class="muted small">${(() => { const rec = recoveryBedtime(); return rec.debt >= 15 ? `<b class="sl-debt">${hm(rec.debt)} sleep debt</b> this week. ${rec.moved ? `Lights out by <b>${fmtTime(rec.time)}</b> tonight to start paying it back.` : `For ${goalH()}h before your ${fmtTime(S.schedule.wake || '06:00')} wake-up, lights out by ${fmtTime(idealBedtime())}.`}` : `For ${goalH()}h before your ${fmtTime(S.schedule.wake || '06:00')} wake-up, lights out by ${fmtTime(idealBedtime())}.`; })()}</p>`;
  }
  if (!out) return '';
  return `<div class="sleep-card">${out}${link ? `<div class="btn-row">${link}</div>` : ''}</div>`;
}

function qualityChips(cur, act) {
  return `<div class="chips seg sl-q">${[1, 2, 3, 4, 5].map((q) => `<button class="btn chip ${cur === q ? 'on' : ''}" data-act="${act}" data-v="${q}">${QUALITY[q]}</button>`).join('')}</div>`;
}

// ================= Sleep screen =================
export function renderSleep() {
  const st = sleepStats(7);
  const last = nightOf();
  const ideal = idealBedtime();
  const inBed = bedToWake();
  const want = goalH() * 60 + FALL_ASLEEP;
  const rows = Object.keys(S.sleep.log).sort().reverse().slice(0, 21).map((k) => {
    const n = S.sleep.log[k];
    return `<div class="row static">
      <button class="row-main link-row" data-act="sl-edit" data-k="${k}"><span class="row-name">${k === dayKey() ? 'Last night' : `${DOW[parseDay(addDays(k, -1)).getDay()]} night`} <span class="muted small">${shortDate(addDays(k, -1))}</span></span>
        <span class="row-sub">${fmtTime(n.bed)} - ${fmtTime(n.wake)}${n.q ? ` · ${QUALITY[n.q]}` : ''}</span></button>
      <span class="row-num">${hm(nightMins(n))}</span>
    </div>`;
  }).join('');
  const remRows = SLEEP_REMS.map((id) => S.reminders.find((r) => r.id === id)).filter(Boolean).map((r) => {
    const p = placeReminder(r, new Date().getDay());
    return `<label class="row static check check-row">
      <input type="checkbox" data-change="rem-toggle" data-id="${r.id}" ${r.on ? 'checked' : ''}>
      <span class="row-main"><span class="row-name">${esc(r.label)}</span><span class="row-sub">${fmtTime(p ? p.time : remTime(r))}${p && p.moved ? ` (${esc(p.moved)})` : ''}</span></span>
    </label>`;
  }).join('');
  const N = S.notify;
  const pushOn = N.method === 'ntfy' && N.topic;
  const bedOK = Math.abs(toMin(S.schedule.sleep) - toMin(ideal)) <= 10 || inBed >= want - 10;

  return win('Sleep', `
    ${sleepCard({ compact: true })}
    ${soundsCard()}
    <div class="stat-grid">
      <div class="stat sunken"><span>Last night</span><b class="vt">${last ? hm(nightMins(last)) : '-'}</b></div>
      <div class="stat sunken"><span>7-day avg</span><b class="vt">${st.avg != null ? hm(st.avg) : '-'}</b></div>
      <div class="stat sunken"><span>Sleep debt (7d)</span><b class="vt ${st.debt > 300 ? 'bad' : ''}">${st.nights.length ? hm(st.debt) : '-'}</b></div>
      <div class="stat sunken"><span>Bedtime spread</span><b class="vt">${st.spread != null ? `±${Math.round(st.spread)}m` : '-'}</b></div>
    </div>
    ${group('Last 14 nights', `${chart()}
      <div class="sl-key"><span><i class="ok"></i>hit your goal</span><span><i></i>under goal</span><span><i class="low"></i>2h+ short</span><span><i class="none"></i>not logged</span><span><i class="goal"></i>${goalH()}h goal</span></div>
      ${st.usualBed ? `<p class="muted small">Usual bedtime ${fmtTime(st.usualBed)}.</p>` : ''}`)}
    ${group('Your bedtime', `
      ${field('Sleep goal', select('goal', [[8, '8 hours'], [8.5, '8.5 hours'], [9, '9 hours - teen athletes'], [9.5, '9.5 hours'], [10, '10 hours']], goalH(), { data: 'data-change="sl-goal"' }), { hint: 'Ages 13-18 need 8-10 hours a night (American Academy of Sleep Medicine). Athletes do best near the top of that.' })}
      <p class="muted">You wake at <b>${fmtTime(S.schedule.wake)}</b> and go to bed at <b>${fmtTime(S.schedule.sleep)}</b>: ${hm(inBed)} in bed.</p>
      ${bedOK ? `<p class="ok-line">${icon('check', 16)} That fits your ${goalH()}h goal.</p>`
        : `<p>For ${goalH()}h of sleep, be in bed by <b>${fmtTime(ideal)}</b> (about ${FALL_ASLEEP} min to fall asleep).</p>
           <div class="btn-row">${btn(`Use ${fmtTime(ideal)} bedtime`, 'sl-use-bed', { cls: 'primary' })}</div>`}
      ${(() => { const rec = recoveryBedtime(); return rec.moved ? `<p class="sl-tonight">${icon('moon', 14)} Tonight: lights out by <b>${fmtTime(rec.time)}</b> to start paying back your <b class="sl-debt">${hm(rec.debt)}</b> sleep debt (${hm(rec.sleep)} of sleep). Wind down and Bedtime will go off then.</p>` : ''; })()}
      ${field("Can't fall asleep before", `<input class="inp" type="time" value="${S.sleep.earliest || '21:00'}" data-change="sl-earliest">`, { hint: 'When you owe sleep, the bedtime reminders move earlier - but never before this.' })}
      <p class="muted small">Bedtime and wake-up also set when reminders can go off (change them in Reminders).</p>`)}
    ${group('Reminders', `${remRows}
      <p class="muted small">${pushOn ? `${icon('check', 12)} Phone alerts are on.` : 'Turn on phone alerts in Reminders to get these as notifications.'}</p>
      <div class="btn-row">${btn('Reminders', 'nav', { ico: 'bell', data: 'data-to="#/reminders"' })}</div>`)}
    ${group('History', `${rows || '<p class="empty">No nights logged yet.</p>'}<div class="btn-row">${btn('+ Log a night', 'sl-add')}</div>`)}
    ${group('Why it matters', `<ul class="tips">
      <li>Growth hormone peaks in deep sleep: that's when muscle gets built.</li>
      <li>Teens need 8-10 hours. Under 7 slows strength gains and raises injury risk.</li>
      <li>Same wake-up time every day (weekends too) makes falling asleep easier.</li>
      <li>No caffeine within 8 hours of bed: a ${fmtTime(S.schedule.sleep || '22:30')} bedtime means none after ${fmtTime(fromMin(((toMin(S.schedule.sleep || '22:30') - 480) % 1440 + 1440) % 1440))}. Cool, dark room. Phone away from the bed.</li>
    </ul>`)}
  `, { ico: 'moon' });
}

// Bars for the last 14 nights against the goal line
function chart() {
  // hour labels get their own gutter on the left, so bars and the goal line never run through them
  const W = 300; const Hh = 120; const top = 8; const base = 100; const max = 12 * 60; const G = 26;
  const y = (m) => base - (Math.min(m, max) / max) * (base - top);
  const n = 14; const bw = (W - G) / n; const gap = 3;
  const goal = goalH() * 60;
  let bars = '';
  for (let i = 0; i < n; i++) {
    const k = addDays(dayKey(), -(n - 1 - i));
    const night = S.sleep.log[k];
    const m = night ? nightMins(night) : 0;
    const x = G + i * bw + gap / 2;
    const w = (bw - gap).toFixed(1);
    if (m) bars += `<rect class="sl-bar ${m >= goal - 10 ? 'ok' : m < goal - 120 ? 'low' : ''}" x="${x.toFixed(1)}" y="${y(m).toFixed(1)}" width="${w}" height="${(base - y(m)).toFixed(1)}"/>`;
    else bars += `<rect class="sl-none" x="${x.toFixed(1)}" y="${base - 2}" width="${w}" height="2"/>`;
    bars += `<text class="sl-day" x="${(G + i * bw + bw / 2).toFixed(1)}" y="${base + 14}" text-anchor="middle">${DOW1[parseDay(addDays(k, -1)).getDay()]}</text>`;   // labelled by the night it started
  }
  const gy = y(goal).toFixed(1);
  const grid = [6, 9, 12].map((hh) => `<line class="sl-grid" x1="${G}" x2="${W}" y1="${y(hh * 60).toFixed(1)}" y2="${y(hh * 60).toFixed(1)}"/><text class="sl-ax" x="${G - 5}" y="${(y(hh * 60) + 4).toFixed(1)}" text-anchor="end">${hh}h</text>`).join('');
  return `<svg class="sl-chart" viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="Hours slept, last 14 nights">${grid}${bars}<line class="sl-goal" x1="${G}" x2="${W}" y1="${gy}" y2="${gy}"/></svg>`;
}

// ================= Log / edit a night =================
function openNight(key) {
  const n = S.sleep.log[key] || {};
  const k = key || dayKey();
  openModal(() => win(key ? 'Edit Night' : 'Log a Night', `
    <form id="sl-f" onsubmit="return false">
      ${field('Morning you woke up', `<input class="inp" type="date" name="day" value="${k}" max="${dayKey()}">`)}
      <div class="grid2">
        ${field('Went to bed', `<input class="inp" type="time" name="bed" value="${esc(n.bed || S.schedule.sleep || '22:30')}">`)}
        ${field('Woke up', `<input class="inp" type="time" name="wake" value="${esc(n.wake || S.schedule.wake || '06:00')}">`)}
      </div>
      ${field('How was it?', select('q', [[0, '-'], ...[1, 2, 3, 4, 5].map((q) => [q, QUALITY[q]])], n.q || 0))}
      <div class="btn-row">${btn('Save', 'sl-f-save', { cls: 'primary grow', type: 'submit', data: `data-old="${key || ''}"` })}${key ? btn('Delete', 'sl-del', { cls: 'danger', data: `data-k="${key}"` }) : ''}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'moon' }));
}

function resync() {
  if (S.notify.method === 'ntfy') { S.notify.lastSync = 0; syncPush({ force: true }).catch(() => {}); }
}

on({
  'sl-bed': () => {
    S.sleep.bedAt = Date.now(); save(true); buzz(HAPTIC.press);
    const m = toMin(S.schedule.wake || '06:00') - (new Date().getHours() * 60 + new Date().getMinutes());
    const left = m <= 0 ? m + 1440 : m;
    toast(`Good night. ${hm(Math.max(0, left - FALL_ASLEEP))} of sleep before your alarm`, 'check');
    rerender();
  },
  'sl-unbed': () => { S.sleep.bedAt = 0; save(); rerender(); },
  'sl-up': () => {
    const bed = hhmm(new Date(S.sleep.bedAt));
    logNight(dayKey(), bed, hhmm(new Date()));
    S.sleep.bedAt = 0; save(true);
    if (!afterLog()) { buzz(HAPTIC.success); toast(`Slept ${hm(nightMins(nightOf()))}`, 'check'); }
    rerender();
  },
  // morning form: pick quality (no re-render, so typed times stay), then save
  'sl-pick': (el) => {
    el.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === el));
  },
  'sl-save': (el) => {
    const card = el.closest('.sleep-card');
    const bed = card.querySelector('#sl-bed').value;
    const wake = card.querySelector('#sl-wake').value;
    if (!bed || !wake) { toast('Enter both times', 'warn'); return; }
    const on = card.querySelector('.sl-q .chip.on');
    logNight(dayKey(), bed, wake, on ? Number(on.dataset.v) : 0);
    S.sleep.bedAt = 0; save(true);
    if (!afterLog()) { buzz(HAPTIC.success); toast(`Slept ${hm(nightMins(nightOf()))}`, 'check'); }
    rerender();
  },
  'sl-q': (el) => {
    const n = nightOf(); if (!n) return;
    n.q = Number(el.dataset.v); save(); rerender();
  },
  'sl-wind': (el) => {
    const k = dayKey(new Date(Date.now() - 4 * HOUR));
    if (!S.sleep.wind || S.sleep.wind.k !== k) S.sleep.wind = { k, done: [] };
    const L = S.sleep.wind.done; const id = el.dataset.id; const i = L.indexOf(id);
    if (i >= 0) L.splice(i, 1); else L.push(id);
    save(); buzz(HAPTIC.press);
    if (L.length === WIND.length && i < 0) toast(`Wind-down done. Lights out at ${fmtTime(tonightPlan().time)}.`, 'moon');
    rerender();
  },
  'sl-goal': (el) => { S.sleep.goal = Number(el.value) || 9; save(); resync(); rerender(); },
  'sl-earliest': (el) => { if (el.value) { S.sleep.earliest = el.value; save(); resync(); rerender(); } },
  'sl-use-bed': () => {
    S.schedule.sleep = idealBedtime(); save(true); resync();
    toast(`Bedtime set to ${fmtTime(S.schedule.sleep)}`, 'check'); rerender();
  },
  'sl-add': () => openNight(null),
  'sl-edit': (el) => openNight(el.dataset.k),
  'sl-f-save': (el) => {
    const v = formData(document.getElementById('sl-f'));
    if (!v.day || !v.bed || !v.wake) { toast('Fill in the day and both times', 'warn'); return; }
    if (v.day > dayKey()) { toast('That morning hasn\'t happened yet', 'warn'); return; }
    if (el.dataset.old && el.dataset.old !== v.day) delete S.sleep.log[el.dataset.old];
    logNight(v.day, v.bed, v.wake, Number(v.q) || 0);
    if (v.day === dayKey()) S.sleep.bedAt = 0;
    save(true); closeModal();
    if (v.day === dayKey()) afterLog();
    rerender();
  },
  'sl-del': async (el) => {
    if (!(await confirmBox(`Delete the night ending ${esc(prettyDay(el.dataset.k))}?`))) return;
    delete S.sleep.log[el.dataset.k]; save(); closeModal(); rerender();
  },
});

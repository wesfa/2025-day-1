// Reminder scheduling around school / work, calendar export, and phone push via ntfy.
// Two layers: busy blocks repeat every week (school Mon-Fri 8:35-3:25, work shifts...), and
// dated exceptions change a specific day (no school, early dismissal, out of town).
import { S, save, peekDay, plannedLift, plannedWo, nextTemplate, totals, targets, streakInfo } from './store.js';
import { toMin, fromMin, fmtTime, dayKey, addDays, parseDay, pad2, uid, isAndroid } from './util.js';
import { sleepNudge, sleepReady, recoveryBedtime, DEBT_REMS } from './sleep.js';

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const KIND_TAG = { weigh: 'alarm_clock', meal: 'fork_and_knife', check: 'palm_tree', gym: 'muscle', lift: 'muscle', read: 'books', sleep: 'zzz', focus: 'hourglass_flowing_sand', custom: 'bell' };

// The clock time a reminder is set for. Sleep reminders follow your bedtime or wake-up time (rel + off minutes).
// Tonight (key = today), Wind down and Bedtime follow the bedtime that pays back sleep debt instead (sleep.js).
export function remTime(r, key = null) {
  // reading time stays before lights-out on a night the bedtime moves earlier to pay back sleep debt
  if (r.id === 'read' && key && key === dayKey()) {
    const rec = recoveryBedtime(key);
    if (rec.moved && toMin(r.time) > toMin(rec.time) - 45) return fromMin(Math.max(0, toMin(rec.time) - 45));
  }
  if (r.rel === 'bed' || r.rel === 'wake') {
    const bed = r.rel === 'bed' && key && key === dayKey() && DEBT_REMS.has(r.id) ? recoveryBedtime(key).time : S.schedule.sleep || '22:30';
    const base = toMin(r.rel === 'bed' ? bed : S.schedule.wake || '06:00');
    return fromMin((((base + (Number(r.off) || 0)) % 1440) + 1440) % 1440);
  }
  return r.time;
}

export const DATE_KINDS = {
  off: 'No school',
  early: 'Early dismissal',
  away: 'Out of town',
};
// While away: no school or work, and the scale / gym / after-school fuel reminders pause. Meal logging keeps going.
const PAUSED_WHEN_AWAY = new Set(['weigh', 'gym']);
const pausedAway = (rem) => PAUSED_WHEN_AWAY.has(rem.kind) || rem.id === 'fuel';

export function blockKind(b) {
  if (b.kind) return b.kind;
  if (b.id === 'school' || /school|class/i.test(b.label || '')) return 'school';
  if (b.id === 'work' || /work|shift|job/i.test(b.label || '')) return 'work';
  return 'other';
}

// The dated exception that applies to a day, if any (out of town beats no school beats early dismissal)
export function dateRule(key) {
  const hits = (S.schedule.dates || []).filter((d) => key >= d.from && key <= (d.to || d.from));
  return hits.find((d) => d.kind === 'away') || hits.find((d) => d.kind === 'off') || hits.find((d) => d.kind === 'early') || null;
}

function blocksFor(dow, rule) {
  let blocks = S.schedule.busy.filter((b) => b.days.includes(dow) && b.start && b.end);
  if (rule && rule.kind === 'away') blocks = [];
  else if (rule && rule.kind === 'off') blocks = blocks.filter((b) => blockKind(b) !== 'school');
  else if (rule && rule.kind === 'early') {
    const isSchool = (b) => blockKind(b) === 'school';
    if (Array.isArray(rule.school) && rule.school.length && blocks.some(isSchool)) {
      // early-release bell schedule given in full (e.g. a shorter day with an earlier lunch)
      blocks = [...blocks.filter((b) => !isSchool(b)), ...rule.school.map((x) => ({ label: 'School', kind: 'school', days: [dow], start: x.start, end: x.end }))];
    } else if (rule.end) {
      blocks = blocks
        .filter((b) => !(isSchool(b) && toMin(b.start) >= toMin(rule.end)))
        .map((b) => (isSchool(b) && toMin(rule.end) < toMin(b.end) ? { ...b, end: rule.end } : b));
    }
  }
  return blocks;
}

// Merge busy blocks into sorted [start, end, label] minute ranges
function mergeRanges(blocks) {
  const ranges = blocks
    .map((b) => [toMin(b.start), toMin(b.end), b.label])
    .filter(([s, e]) => e > s)
    .sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const r of ranges) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) { last[1] = Math.max(last[1], r[1]); last[2] += ' + ' + r[2]; } else out.push([...r]);
  }
  return out;
}

// A normal week (no exceptions) - used for the calendar file
export function busyFor(dow) { return mergeRanges(blocksFor(dow, null)); }
// A specific date, with holidays / early dismissal / trips applied
export function busyOn(key) { return mergeRanges(blocksFor(parseDay(key).getDay(), dateRule(key))); }

function place(rem, dow, ranges, rule, key = null) {
  if (!rem.on || !rem.days.includes(dow)) return null;
  if (rule && rule.kind === 'away' && pausedAway(rem)) return null;
  const wake = toMin(S.schedule.wake || '06:00');
  const sleep = toMin(S.schedule.sleep || '22:30');
  let t = toMin(remTime(rem, key));
  let moved = '';
  if (t < wake) { t = wake + 5; moved = 'after wake-up'; }
  if (t > sleep) { t = sleep - 15; moved = 'before bed'; }
  // The lunch reminder rings during the school day: you eat (and can log) at your lunch period
  if (rem.id === 'lunch') ranges = ranges.filter(([, , label]) => !/school|class/i.test(label || ''));
  // Re-check after each move in case blocks are back-to-back
  for (let guard = 0; guard < 6; guard++) {
    const block = ranges.find(([s, e]) => t >= s && t < e);
    if (!block) break;
    const [s, e, label] = block;
    const after = e + 5;
    const before = s - 10;
    const canAfter = after <= sleep;
    const canBefore = before >= wake;
    if ((rem.prefer === 'before' && canBefore) || !canAfter) {
      if (!canBefore) return null;
      t = before; moved = `before ${label}`;
    } else {
      t = after; moved = `after ${label}`;
    }
  }
  return { time: fromMin(t), moved };
}

// Where a reminder lands in a normal week / on a specific date
export function placeReminder(rem, dow) { return place(rem, dow, busyFor(dow), null); }
export function placeOn(rem, key) { return place(rem, parseDay(key).getDay(), busyOn(key), dateRule(key), key); }

// Reminders landing within 15 min of each other are sent as one notification
function mergePlan(items) {
  items.sort((a, b) => toMin(a.time) - toMin(b.time));
  const merged = [];
  for (const it of items) {
    const last = merged[merged.length - 1];
    if (last && toMin(it.time) - toMin(last.time) <= 15) {
      last.ids.push(...it.ids); last.kinds.push(...it.kinds); last.labels.push(...it.labels); last.msgs.push(...it.msgs);
    } else merged.push(it);
  }
  return merged;
}
// Lift notifications come from the lift plan (Gym > Lift plan), not a fixed time: pre-lift fuel a while before and
// "time to lift" at the start. The Lift day reminder's switch turns them on and off. A lift planned for a specific
// date ('lift' kind) still notifies while you're away; the usual weekly ones ('gym' kind) pause then.
export function liftRems(t, dow, explicit = false, key = null) {
  const gym = S.reminders.find((r) => r.id === 'gym');
  if (!t || (gym && !gym.on)) return [];
  const kind = explicit ? 'lift' : 'gym';
  const pasted = key && plannedWo(key);   // a workout pasted onto that day wins
  const next = pasted || nextTemplate();
  const pre = Number((S.lift || {}).pre) || 0;
  const out = [{ id: 'lift', kind, label: 'Time to lift', msg: `${next ? next.name : 'Your workout'} at ${fmtTime(t)}. Open Macros to start it - ${pasted ? 'your copied sets are filled in' : 'the coach has your weights ready'}.`, time: t, days: [dow], on: true, prefer: 'after' }];
  if (pre) out.unshift({ id: 'prelift', kind, label: 'Pre-lift fuel', msg: `Lifting at ${fmtTime(t)}. Eat now: carbs + some protein (bagel + PB, or a banana + a shake) and drink water.`, time: fromMin(Math.max(0, toMin(t) - pre)), days: [dow], on: true, prefer: 'after' });
  return out;
}

function planWith(placer, lift = []) {
  const items = [];
  const add = (r, p) => items.push({ ids: [r.id], kinds: [r.kind], labels: [r.label], msgs: [r.msg], time: p.time, moved: p.moved });
  for (const r of S.reminders) {
    if (r.id === 'gym') continue;  // its notifications come from the lift plan (below)
    const p = placer(r);
    if (p) add(r, p);
  }
  const placed = lift.map((r) => [r, placer(r)]).filter(([, p]) => p);
  const at = placed.find(([r]) => r.id === 'lift');
  for (const [r, p] of placed) {
    // pre-lift fuel pushed out of class to right before the lift isn't worth its own ping (after-school fuel covers it)
    if (r.id === 'prelift' && at && toMin(p.time) > toMin(at[1].time) - 20) continue;
    add(r, p);
  }
  // pre-lift fuel says it better than the generic after-school fuel when they'd go out together
  const pre = items.find((i) => i.ids[0] === 'prelift');
  const fuel = items.findIndex((i) => i.ids[0] === 'fuel');
  if (pre && fuel >= 0 && Math.abs(toMin(items[fuel].time) - toMin(pre.time)) <= 15) items.splice(fuel, 1);
  return mergePlan(items);
}
export function dayPlan(dow) { return planWith((r) => placeReminder(r, dow), liftRems(((S.lift || {}).week || {})[dow], dow)); }
export function planFor(key) {
  const explicit = !!(S.lift && S.lift.dates && Object.prototype.hasOwnProperty.call(S.lift.dates, key));
  return planWith((r) => placeOn(r, key), liftRems(plannedLift(key), parseDay(key).getDay(), explicit, key));
}

// ---------- Importing a schedule file ----------
// { type: 'macros-schedule', busy?: [...blocks], dates?: [...ranges], reminders?: [...changes], wake?, sleep? }
// School blocks in the file replace your school blocks; work/other blocks you made stay.
// Reminder entries update the matching reminder by id (time, days, label, message, on/off).
export function importSchedule(data) {
  if (!data || data.type !== 'macros-schedule') throw new Error('Not a schedule file');
  const okTime = (t) => /^\d{2}:\d{2}$/.test(t || '');
  const okDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  const sch = S.schedule;
  let blocks = 0;
  let dates = 0;
  let reminders = 0;
  if (Array.isArray(data.busy) && data.busy.length) {
    const incoming = data.busy
      .filter((b) => okTime(b.start) && okTime(b.end) && Array.isArray(b.days))
      .map((b) => ({ id: b.id || 'b' + uid(), label: String(b.label || 'Busy'), kind: b.kind || blockKind(b), days: b.days.map(Number).filter((n) => n >= 0 && n <= 6), start: b.start, end: b.end }));
    const kinds = new Set(incoming.map((b) => b.kind));
    sch.busy = [...sch.busy.filter((b) => !kinds.has(blockKind(b)) && !incoming.some((n) => n.id === b.id)), ...incoming];
    blocks = incoming.length;
  }
  if (Array.isArray(data.dates)) {
    sch.dates = sch.dates || [];
    for (const d of data.dates) {
      if (!okDay(d.from) || !DATE_KINDS[d.kind]) continue;
      const item = { id: d.id || 'd' + uid(), label: String(d.label || DATE_KINDS[d.kind]), kind: d.kind, from: d.from, to: okDay(d.to) ? d.to : d.from };
      if (d.kind === 'early') {
        item.end = okTime(d.end) ? d.end : '13:25';
        const sch2 = Array.isArray(d.school) ? d.school.filter((x) => okTime(x.start) && okTime(x.end) && toMin(x.end) > toMin(x.start)) : [];
        if (sch2.length) item.school = sch2.map((x) => ({ start: x.start, end: x.end }));
      }
      const i = sch.dates.findIndex((x) => x.id === item.id);
      if (i >= 0) sch.dates[i] = item; else sch.dates.push(item);
      dates++;
    }
    sch.dates.sort((a, b) => (a.from < b.from ? -1 : 1));
  }
  if (Array.isArray(data.reminders)) {
    for (const c of data.reminders) {
      const r = S.reminders.find((x) => x.id === c.id);
      if (!r) continue;
      if (okTime(c.time)) r.time = c.time;
      if (Array.isArray(c.days) && c.days.length) r.days = c.days.map(Number).filter((n) => n >= 0 && n <= 6);
      if (typeof c.label === 'string' && c.label.trim()) r.label = c.label.trim();
      if (typeof c.msg === 'string' && c.msg.trim()) r.msg = c.msg.trim();
      if (typeof c.on === 'boolean') r.on = c.on;
      reminders++;
    }
  }
  if (okTime(data.wake)) sch.wake = data.wake;
  if (okTime(data.sleep)) sch.sleep = data.sleep;
  save(true);
  return { blocks, dates, reminders };
}

// ---------- In-app: what's due right now ----------
export function dueNow() {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const key = dayKey(now);
  const d = peekDay(key);
  const out = [];
  for (const r of S.reminders) {
    const p = placeOn(r, key);
    if (!p || toMin(p.time) > mins) continue;
    if (r.kind === 'weigh' && S.weights[key] == null) out.push(r);
    if (r.id === 'bfast' && !d.food.some((e) => e.meal === 'Breakfast')) out.push(r);
    if (r.id === 'lunch' && !d.food.some((e) => e.meal === 'Lunch')) out.push(r);
    if (r.id === 'dinner' && !d.food.some((e) => e.meal === 'Dinner')) out.push(r);
    // weekend: only while it still applies (no plan yet / must-dos left / no check-in yet)
    const fo = S.focus || {};
    const plan = (fo.plans || {})[key];
    if (r.id === 'wkplan' && !(fo.plans || {})[addDays(key, 1)]) out.push(r);
    if ((r.id === 'wkam' || r.id === 'wkpm') && plan && plan.tasks.some((t) => !t.done)) out.push(r);
    if (r.id === 'wkcheck' && !(fo.checkins || {})[key]) out.push(r);
  }
  return out;
}

// ---------- Calendar (.ics) ----------
function icsEsc(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}
function icsDate(d, hhmm) {
  const [h, m] = hhmm.split(':');
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(h)}${pad2(m)}00`;
}
// RFC 5545: lines longer than 75 octets get folded (CRLF + space)
function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
    cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}
export function buildICS() {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Macros//Reminders//EN', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', 'X-WR-CALNAME:Macros Reminders',
  ];
  const weekLifts = [0, 1, 2, 3, 4, 5, 6].flatMap((dow) => liftRems(((S.lift || {}).week || {})[dow], dow));
  for (const r of [...S.reminders.filter((x) => x.id !== 'gym'), ...weekLifts]) {
    if (!r.on) continue;
    // group weekdays that share the same final time
    const byTime = {};
    for (let dow = 0; dow < 7; dow++) {
      const p = placeReminder(r, dow);
      if (p) (byTime[p.time] = byTime[p.time] || []).push(dow);
    }
    for (const [time, dows] of Object.entries(byTime)) {
      // first upcoming date that matches
      const start = new Date();
      start.setDate(start.getDate() + 1);
      while (!dows.includes(start.getDay())) start.setDate(start.getDate() + 1);
      lines.push(
        'BEGIN:VEVENT',
        `UID:macros-${r.id}-${time.replace(':', '')}-${dows.join('')}@macros.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${icsDate(start, time)}`,
        'DURATION:PT5M',
        `RRULE:FREQ=WEEKLY;BYDAY=${dows.map((d) => BYDAY[d]).join(',')}`,
        `SUMMARY:${icsEsc('🌴 ' + r.label)}`,
        `DESCRIPTION:${icsEsc(r.msg + '\nOpen Macros from your home screen.')}`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(r.label)}`, 'TRIGGER:PT0M', 'END:VALARM',
        'END:VEVENT',
      );
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// ---------- Phone push via ntfy.sh ----------
// ntfy lets us schedule a push up to 3 days ahead with a plain HTTPS POST, no server of our own.
// Each time the app opens we top up the queue for the next `windowH` hours.
export function newTopic() {
  return 'macros-' + uid() + Math.random().toString(36).slice(2, 8);
}

function ntfyUrl(params, sid = '') {
  return `https://ntfy.sh/${encodeURIComponent(S.notify.topic)}${sid ? '/' + sid : ''}?` + new URLSearchParams(params).toString();
}
function appUrl() {
  return location.origin + location.pathname.replace(/index\.html$/, '');
}

// A failed send says what actually went wrong, so "check your connection" only shows when it's really the connection.
// kind: offline | limit | refused | server | other
export class NtfyError extends Error {
  constructor(kind, text, status = 0) { super(text); this.kind = kind; this.status = status; }
}
async function postNtfy(title, message, extra = {}, sid = '', keepalive = false) {
  const params = { title, ...extra };
  // Android can open the installed app from the link. On iPhone a link would open Safari
  // (separate storage from the home-screen app), so we leave it off there.
  if (isAndroid()) params.click = appUrl();
  let res;
  try {
    res = await fetch(ntfyUrl(params, sid), { method: 'POST', body: message, keepalive });
  } catch (e) {
    throw new NtfyError('offline', navigator.onLine
      ? 'Couldn\'t reach ntfy.sh. Your internet works, so something is blocking it: a VPN, a content blocker, or a school/work Wi-Fi filter. Try on cell data to check.'
      : 'You\'re offline. Alerts queue the next time you open the app with a connection.');
  }
  if (!res.ok) {
    let said = '';
    try { const j = await res.json(); said = String(j.error || '').slice(0, 140); } catch (e) { /* not JSON */ }
    const q = said ? ` (ntfy said: "${said}")` : '';
    if (res.status === 429) {
      throw new NtfyError('limit', `ntfy.sh is limiting alerts from your internet address${q}. Its free limit counts per address. If iCloud Private Relay is on, you share an address with lots of strangers who use up that limit - turn off "Limit IP address tracking" for this Wi-Fi in Settings > Wi-Fi > (i), or try on cell data. Otherwise wait a few minutes and tap Sync now.`, 429);
    }
    if (res.status === 401 || res.status === 403) throw new NtfyError('refused', `ntfy.sh won't take alerts on this topic${q} - someone may have reserved the name. Tap Turn off, then turn phone alerts back on to get a new private topic.`, res.status);
    if (res.status >= 500) throw new NtfyError('server', `ntfy.sh is having problems right now (error ${res.status})${q}. Try again in a while - nothing is wrong on your phone.`, res.status);
    throw new NtfyError('other', `ntfy.sh turned the alert down (error ${res.status})${q}.`, res.status);
  }
  S.notify.lastErr = null;
  return res;
}
function noteErr(e) {
  S.notify.lastErr = { at: Date.now(), kind: e.kind || 'other', text: e.message || String(e) };
  save();
}

export async function sendTest() {
  if (!S.notify.topic) throw new Error('No topic');
  try { await postNtfy('Macros test', 'Notifications are working. Go eat.', { tags: 'palm_tree' }); save(); } catch (e) { noteErr(e); throw e; }
}

// ---------- Tonight's check-in, with live numbers ----------
// ntfy (2.16+) swaps a scheduled push for a new one with the same sequence ID, and drops it on GET /topic/id/delete.
// So the night check-in is sent under one ID per night, and tonight's is re-sent with what's actually left each time
// the app closes with something changed - or dropped once protein and calories are both done.
const nightSid = (key) => 'night-' + key.replace(/-/g, '');
function pick(list, key) { return list[Number(key.slice(-2)) % list.length]; }
const n0 = (v) => Math.round(v).toLocaleString('en-US');
// null = nothing left to do tonight (no push). Otherwise { title, msg } for the night check-in at `when` (ms).
export function nightCheck(key = dayKey(), when = Date.now()) {
  const t = totals(key); const tg = targets(key);
  const food = peekDay(key).food || [];
  const pLeft = Math.max(0, Math.round(tg.p - t.p));
  const cLeft = Math.max(0, Math.round(tg.cal - t.cal));
  const asOf = `(as of ${fmtTime(`${new Date(when).getHours()}:${new Date(when).getMinutes()}`)})`;
  if (!food.length) {
    const si = streakInfo(key);
    const st = si.n >= 2 ? ` Your ${si.n}-day streak needs one entry tonight${si.freezes ? ' (a freeze would cover it, but save those for real emergencies)' : ''}.` : '';
    return { title: 'Night check-in · nothing logged', msg: pick(['Nothing logged today yet. Rough numbers still count - add what you ate.', 'No food logged today. Take a minute and add your meals, even estimates.', 'Today\'s log is empty. Add what you ate so the numbers mean something.'], key) + st };
  }
  if (pLeft <= 5 && cLeft <= 150) return null;
  const snack = pLeft > 60 ? 'a shake now and a real plate (chicken, tuna, eggs)' : pLeft > 30 ? 'a shake plus a glass of milk' : pLeft > 5 ? 'Greek yogurt, a glass of milk or a cheese stick' : '';
  if (pLeft > 5 && cLeft > 150) {
    return { title: `Night check-in · ${pLeft}g protein left`, msg: `${pick([`${pLeft}g protein and ${n0(cLeft)} kcal to go.`, `Still ${pLeft}g protein and ${n0(cLeft)} kcal left today.`, `You're ${pLeft}g protein and ${n0(cLeft)} kcal short.`], key)} ${snack[0].toUpperCase() + snack.slice(1)} covers most of it. ${asOf}` };
  }
  if (pLeft > 5) return { title: `Night check-in · ${pLeft}g protein left`, msg: `Calories are done, protein isn't: ${pLeft}g left. ${snack[0].toUpperCase() + snack.slice(1)} - lean, not more junk. ${asOf}` };
  return { title: `Night check-in · ${n0(cLeft)} kcal left`, msg: `${pick(['Protein done.', 'Protein is in.', 'Protein: done.'], key)} ${n0(cLeft)} kcal left - easy carbs work: cereal, a bagel, rice, a PB&J. ${asOf}` };
}
function nightSlot(key) {   // tonight's push that carries the check-in, if one is still ahead
  const day = parseDay(key);
  for (const it of planFor(key)) {
    if (!it.ids.includes('night')) continue;
    const m = toMin(it.time); const at = new Date(day); at.setHours(Math.floor(m / 60), m % 60, 0, 0);
    return { it, ts: at.getTime() };
  }
  return null;
}
function nightPush(it, key, when) {   // the whole push (other reminders at the same time ride along)
  const live = nightCheck(key, when);
  // other reminders in the same push keep what syncPush would say (Wind down / Bedtime carry the sleep debt)
  const others = it.ids.map((id, i) => {
    if (id === 'night') return null;
    const nd = DEBT_REMS.has(id) && sleepReady() ? sleepNudge(id, key) : null;
    return nd ? [`${it.labels[i]} · ${nd.title}`, nd.msg] : [it.labels[i], it.msgs[i]];
  }).filter(Boolean);
  if (!live && !others.length) return null;
  const nl = live || { title: '', msg: '' };
  return {
    title: [nl.title || (live ? 'Night check-in' : ''), ...others.map((o) => o[0])].filter(Boolean).join(' + '),
    msg: [nl.msg, ...others.map((o) => o[1])].filter(Boolean).join('\n'),
  };
}
// Re-send tonight's check-in if what it says has changed. Called when the app goes to the background (keepalive, so
// the request finishes after the app closes) and after each sync.
export async function refreshNight({ keepalive = false } = {}) {
  const N = S.notify;
  if (N.method !== 'ntfy' || !N.topic || !navigator.onLine) return false;
  const key = dayKey(); const slot = nightSlot(key);
  if (!slot || slot.ts < Date.now() + 60000) return false;
  const slotKey = `${slot.ts}|${slot.it.ids.join('+')}`;
  if (N.sent[slotKey] && !(N.sids && N.sids[key])) return false;   // queued by an older version without an ID - don't double up
  const p = nightPush(slot.it, key, Date.now());
  const sig = slot.ts + '|' + (p ? p.title + '|' + p.msg.replace(/ \(as of [^)]*\)/, '') : 'none');
  if (N.night && N.night.key === key && N.night.sig === sig) return false;
  const sid = nightSid(key);
  try {
    if (p) await postNtfy(p.title, p.msg, { at: String(Math.floor(slot.ts / 1000)), tags: KIND_TAG.check }, sid, keepalive);
    else await fetch(`https://ntfy.sh/${encodeURIComponent(N.topic)}/${sid}/delete`, { keepalive });
    N.night = { key, sig };
    N.sent[slotKey] = 1;
    N.sids = { ...(N.sids || {}), [key]: 1 };
    save();
    return true;
  } catch (e) { return false; }
}

// onProgress(done, total) follows the sending, for the Sync now button
export async function syncPush({ force = false, onProgress } = {}) {
  const N = S.notify;
  if (N.method !== 'ntfy' || !N.topic || !navigator.onLine) return { queued: 0 };
  const now = Date.now();
  if (!force && now - (N.lastSync || 0) < 10 * 60 * 1000) return { queued: 0 };
  const horizon = now + Math.min(70, N.windowH || 48) * 3600 * 1000;
  // forget entries already in the past
  for (const k of Object.keys(N.sent)) if (Number(k.split('|')[0]) < now) delete N.sent[k];
  for (const k of Object.keys(N.sids || {})) if (k < addDays(dayKey(), -1)) delete N.sids[k];

  let queued = 0;
  let latest = N.until || 0;
  const todo = [];   // worked out first, so the sending can show how far along it is
  const start = new Date(); start.setHours(0, 0, 0, 0);
  for (let i = 0; i < 4 && todo.length < 40; i++) {
    const day = new Date(start); day.setDate(start.getDate() + i);
    for (const it of planFor(dayKey(day))) {
      const at = new Date(day); const m = toMin(it.time);
      at.setHours(Math.floor(m / 60), m % 60, 0, 0);
      const ts = at.getTime();
      if (ts < now + 60000 || ts > horizon) continue;
      const key = `${ts}|${it.ids.join('+')}`;
      if (N.sent[key]) continue;
      let title = it.labels.join(' + ');
      let msg = it.msgs.join('\n');
      // Wind down / Bedtime carry the sleep debt. A queued push can't be changed later, so these go out for the
      // coming night only, once this morning's sleep is logged (or from mid-afternoon); a later sync does the next.
      // lift pushes follow a plan you may still change, so they're queued for the next day only as well
      if (it.ids.some((id) => id === 'lift' || id === 'prelift') && ts - now > 20 * 3600 * 1000) continue;
      if (it.ids.some((id) => DEBT_REMS.has(id))) {
        if (ts - now > 20 * 3600 * 1000 || !sleepReady()) continue;
        const nudges = it.ids.map((id) => sleepNudge(id, dayKey(day)));
        const first = nudges.find(Boolean);
        if (first) {
          title += ` · ${first.title}`;
          msg = it.ids.map((id, i) => (nudges[i] ? nudges[i].msg : it.msgs[i])).join('\n');
        }
      }
      // the night check-in goes out under one ID per night, so tonight's can be swapped for live numbers later
      const sid = it.ids.includes('night') ? nightSid(dayKey(day)) : '';
      if (sid && dayKey(day) === dayKey()) continue;   // tonight's is sent by refreshNight with live numbers
      todo.push({ key, ts, title, msg, sid, tags: KIND_TAG[it.kinds[0]] || 'palm_tree' });
      if (todo.length >= 40) break;
    }
  }
  if (onProgress) onProgress(0, todo.length);
  for (const t of todo) {
    try {
      await postNtfy(t.title, t.msg, { at: String(Math.floor(t.ts / 1000)), tags: t.tags }, t.sid);
      N.sent[t.key] = 1; queued++;
      if (t.sid) { N.sids = N.sids || {}; N.sids[dayKey(new Date(t.ts))] = 1; }
      latest = Math.max(latest, t.ts);
      if (onProgress) onProgress(queued, todo.length);
    } catch (e) {
      console.warn('ntfy failed', e);
      // keep what did go out (so the status doesn't claim nothing is queued), and try the rest on a later open
      N.until = latest;
      N.lastSync = now - 8 * 60 * 1000;   // the next open (after ~2 min) tries again
      noteErr(e);
      e.queued = queued;
      throw e;
    }
  }
  N.lastSync = now;
  N.until = latest;
  save();
  if (await refreshNight()) { queued++; N.until = Math.max(N.until, nightSlot(dayKey())?.ts || 0); save(); }
  return { queued, until: N.until };
}

export function untilText() {
  const u = S.notify.until;
  if (!u || u < Date.now()) return 'nothing queued yet';
  const d = new Date(u);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `queued through ${days[d.getDay()]} ${fmtTime(`${d.getHours()}:${d.getMinutes()}`)}`;
}

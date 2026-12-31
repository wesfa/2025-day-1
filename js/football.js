// Football: what happens outside the weight room. Four tabs:
//   Combine      - 40, 10-yd split, shuttle, 3-cone, vertical, broad jump, bench reps: tests over time, PRs
//   Conditioning - sprints, gassers, sleds...; each session adds its calories to that day
//   Game week    - game night + kickoff: a week plan, a game-day food timeline, more sleep push before it
//   Warm-ups     - timed routines with the exercise demos (warmup.js)
//
// Calorie estimates use METs (Compendium of Physical Activities: competitive football is about 8). Net extra =
// (MET - 1) x kg x hours, so resting calories the day already counts aren't added twice.
import { S, save, currentWeight, calExtras, trainHooks } from './store.js';
import { dayKey, addDays, parseDay, prettyDay, esc, r1, fmt, fmtTime, toMin, buzz, HAPTIC, uid } from './util.js';
import { win, group, btn, on, rerender, toast, openModal, closeModal, drawModals, field, select, confirmBox, exLink, promptBox } from './ui.js';
import { icon } from './icons.js';
import { warmupsView, startRoutine } from './warmup.js';
import { tonightNotes } from './sleep.js';
import { addWaterExtra } from './water.js';
import { banner, burst, chime, cheerOn } from './cheer.js';

const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const kg = () => (currentWeight() || S.profile.startWeight || 220) * 0.4536;
const netCal = (met, mins) => Math.round(((met - 1) * kg() * (mins / 60)) / 10) * 10;

function F() {
  if (!S.football || typeof S.football !== 'object') S.football = {};
  const f = S.football;
  if (!Array.isArray(f.tests)) f.tests = [];
  if (!Array.isArray(f.cond)) f.cond = [];
  if (!f.game) f.game = { on: false, dow: 5, time: '19:00', skip: [], extra: [] };
  if (!(f.benchW > 0)) f.benchW = 185;
  return f;
}
let tab = null;
const curTab = () => tab || S.settings.fbTab || 'combine';

// ================= Combine =================
const ftIn = (v) => `${Math.floor(v / 12)}'${Math.round(v % 12)}"`;
export const TESTS = [
  { id: 'forty', name: '40-yard dash', unit: 's', low: true, dec: 2, how: 'From your stance, time from first movement to crossing 40 yards. Hand times run faster than laser times - time it the same way every test.' },
  { id: 'ten', name: '10-yard split', unit: 's', low: true, dec: 2, how: 'The first 10 yards of the 40: your get-off. For a lineman this is the number that shows up on the field.' },
  { id: 'shuttle', name: 'Pro shuttle (5-10-5)', unit: 's', low: true, dec: 2, how: 'Straddle a line. 5 yards one way, 10 back, 5 through the start. Touch each line with your hand.' },
  { id: 'cone', name: '3-cone drill', unit: 's', low: true, dec: 2, how: 'Three cones in an L, 5 yards apart: out and back, around the middle cone, weave the far cone, home.' },
  { id: 'vert', name: 'Vertical jump', unit: 'in', low: false, dec: 1, how: 'Highest touch minus standing reach. Two-foot jump, no step.' },
  { id: 'broad', name: 'Broad jump', unit: 'in', low: false, dec: 0, show: ftIn, how: 'Two-foot standing jump forward. Measure to the back of your heels and stick the landing. Type it like 9\'2 or in inches.' },
  { id: 'bench', name: 'Bench reps', unit: 'reps', low: false, dec: 0, how: 'Most clean reps at one weight (185 lb is common in high school; the NFL uses 225). Keep the same weight every test.' },
];
const T = Object.fromEntries(TESTS.map((t) => [t.id, t]));
const showVal = (t, v) => (t.show ? t.show(v) : `${Number(v).toFixed(t.dec)}${t.unit === 'reps' ? '' : t.unit === 's' ? ' s' : '"'}`);
const better = (t, a, b) => (t.low ? a < b : a > b);
function parseVal(t, raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (t.id === 'broad') {
    const m = s.match(/^(\d+)\s*['’ ft]+\s*(\d+(?:\.\d+)?)?/i);
    if (m) return Number(m[1]) * 12 + (Number(m[2]) || 0);
    const n = Number(s);
    return n > 0 ? (n <= 15 ? n * 12 : n) : null;
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}
// every result for one test, oldest first: [{ date, v, id }]
function history(tid) {
  return F().tests.filter((x) => x.v && x.v[tid] != null).map((x) => ({ date: x.date, v: x.v[tid], id: x.id })).sort((a, b) => (a.date < b.date ? -1 : 1));
}
function bestOf(tid, before = null) {
  const t = T[tid];
  return history(tid).filter((h) => !before || h.id !== before).reduce((b, h) => (!b || better(t, h.v, b.v) ? h : b), null);
}
// small pixel line chart; better is always up
function trend(tid) {
  const t = T[tid];
  const h = history(tid);
  if (h.length < 2) return '';
  const W = 140, H = 40, P = 4;
  const vs = h.map((x) => x.v);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const y = (v) => { const f = hi === lo ? 0.5 : (v - lo) / (hi - lo); return Math.round(P + (t.low ? f : 1 - f) * (H - 2 * P)); };
  const x = (i) => Math.round(P + (i * (W - 2 * P)) / (h.length - 1));
  const pts = h.map((p, i) => `${x(i)},${y(p.v)}`).join(' ');
  return `<svg class="cb-trend" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="crispEdges" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#7fd8ff" stroke-width="2"/>${h.map((p, i) => `<rect x="${x(i) - 2}" y="${y(p.v) - 2}" width="4" height="4" fill="${i === h.length - 1 ? '#ffd98e' : '#7fd8ff'}"/>`).join('')}</svg>`;
}

function combineView() {
  const f = F();
  const last = f.tests.reduce((a, x) => (!a || x.date > a ? x.date : a), null);
  const ago = last ? Math.round((parseDay(dayKey()) - parseDay(last)) / 86400000) : null;
  const tested = TESTS.filter((t) => history(t.id).length);
  const cards = tested.map((t) => {
    const h = history(t.id);
    const cur = h[h.length - 1];
    const prev = h[h.length - 2];
    const best = bestOf(t.id);
    const diff = prev ? cur.v - prev.v : 0;
    const good = prev && better(t, cur.v, prev.v);
    const chg = prev && diff ? `<span class="cb-chg ${good ? 'up' : 'down'}">${good ? icon('up', 10) : icon('down', 10)} ${t.id === 'broad' ? `${Math.abs(diff)}"` : Math.abs(diff).toFixed(t.dec)}${t.unit === 's' ? ' s' : t.id === 'vert' ? '"' : ''}</span>` : '';
    return `<button class="cb-card" data-act="cb-detail" data-t="${t.id}" aria-label="${esc(t.name)}: ${esc(showVal(t, cur.v))}">
      <span class="cb-name">${esc(t.name)}${t.id === 'bench' ? ` <span class="muted small">@ ${f.benchW}</span>` : ''}</span>
      <span class="cb-val"><b class="vt">${esc(showVal(t, cur.v))}</b>${chg}</span>
      ${trend(t.id)}
      <span class="cb-best muted small">${best && best.id === cur.id ? `${icon('star', 12)} Best yet` : best ? `Best ${esc(showVal(t, best.v))}` : ''} · ${esc(prettyDay(cur.date))}</span>
    </button>`;
  }).join('');
  return `
    ${ago != null && ago >= 42 ? `<div class="alert soft">${icon('stopwatch', 16)}<span>Last test was ${Math.round(ago / 7)} weeks ago. Retest every 4-6 weeks to see the work pay off.</span></div>` : ''}
    <div class="btn-row">${btn('Log a test day', 'cb-new', { cls: 'primary grow', ico: 'stopwatch' })}</div>
    ${tested.length ? `<div class="cb-grid">${cards}</div>` : `<p class="empty">No tests yet. Do any of these on a fresh day (not after a lift) and log them - even one is a start.</p>`}
    ${tested.length < TESTS.length ? `<p class="muted small">Not tested yet: ${TESTS.filter((t) => !history(t.id).length).map((t) => esc(t.name)).join(', ')}.</p>` : ''}`;
}

function testForm(entry) {
  const e = entry || { date: dayKey(), v: {} };
  openModal(() => win(entry ? 'Edit Test Day' : 'Test Day', `
    <form id="cb-f" onsubmit="return false">
      ${field('Date', `<input class="inp" type="date" name="date" value="${e.date}" max="${dayKey()}">`)}
      <p class="muted small">Fill in what you tested. Leave the rest blank.</p>
      ${TESTS.map((t) => field(`${t.name}${t.unit === 's' ? ' (seconds)' : t.id === 'vert' ? ' (inches)' : ''}`,
        `<input class="inp" name="${t.id}" ${t.id === 'broad' ? 'type="text" inputmode="text" placeholder="9\'2"' : `type="number" inputmode="decimal" step="any" placeholder="${t.unit === 's' ? '5.10' : t.id === 'vert' ? '24' : '10'}"`} value="${e.v[t.id] != null ? (t.id === 'broad' ? ftIn(e.v[t.id]).replace('"', '') : e.v[t.id]) : ''}">`,
        t.id === 'bench' ? { hint: `At ${F().benchW} lb. <button type="button" class="link-btn" data-act="cb-benchw">Change weight</button>` } : {})).join('')}
      <div class="btn-row">${btn('Save', 'cb-save', { cls: 'primary grow', type: 'submit', data: `data-id="${entry ? entry.id : ''}"` })}${entry ? btn('Delete', 'cb-del', { cls: 'danger', data: `data-id="${entry.id}"` }) : ''}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'stopwatch' }));
}

function testDetail(tid) {
  const t = T[tid];
  openModal(() => {
    const h = history(tid).slice().reverse();
    const best = bestOf(tid);
    return win(t.name, `
      <p>${esc(t.how)}</p>
      ${h.length ? `<div class="cb-hist">${h.map((x) => `<button class="row link-row" data-act="cb-edit" data-id="${x.id}"><span class="row-main"><span class="row-name">${esc(prettyDay(x.date, { abs: true }))}</span></span><span class="row-num">${esc(showVal(t, x.v))}${best && best.id === x.id ? ` ${icon('star', 12)}` : ''}</span></button>`).join('')}</div>` : ''}
      <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>`, { cls: 'dialog', close: 'modal-close', ico: 'stopwatch' });
  });
}

function celebratePRs(prs) {
  if (!prs.length) return;
  chime('pr');
  if (!cheerOn()) { toast(`New PR: ${esc(prs[0])}`, 'star'); return; }
  const b = banner(prs.length > 1 ? `${prs.length} new PRs!` : 'New PR!', prs.join(' · '), 'stopwatch');
  const r = b.getBoundingClientRect();
  burst([{ x: r.left + r.width * 0.25, y: r.bottom + 40 }, { x: r.left + r.width * 0.75, y: r.bottom + 40 }], { sparks: 48 });
}

// ================= Conditioning =================
const DRILLS = [
  { id: 'sprints', name: 'Sprints', ex: 'sprint-40', yd: 40 },
  { id: 'starts', name: '10-yd starts', ex: 'sprint-10', yd: 10 },
  { id: 'hills', name: 'Hill sprints', ex: 'hill-sprint', yd: 30 },
  { id: 'gassers', name: 'Gassers', ex: 'gassers' },
  { id: 'lines', name: 'Line sprints (suicides)', ex: 'suicides' },
  { id: 'shuttle300', name: '300-yd shuttle', ex: 'shuttle-run' },
  { id: 'sledpush', name: 'Sled push', ex: 'sled-push', yd: 20, lb: true },
  { id: 'sledpull', name: 'Sled pull / drag', ex: 'sled-pull', yd: 20, lb: true },
  { id: 'bear', name: 'Bear crawls', ex: 'bear-crawl', yd: 20 },
  { id: 'other', name: 'Bike, row or other' },
];
const D = Object.fromEntries(DRILLS.map((d) => [d.id, d]));
const EFFORT = [[6, 'Easy'], [8, 'Hard'], [10, 'All-out']];
export const condCal = (c) => netCal(Number(c.met) || 8, Number(c.mins) || 0);
const condOn = (k) => F().cond.filter((c) => c.date === k);

function condRow(c) {
  const d = D[c.drill] || D.other;
  const bits = [c.reps ? `${c.reps} reps` : '', c.yd ? `${c.yd} yd` : '', c.lb ? `${c.lb} lb` : '', c.best ? `best ${r1(c.best)} s` : '', `${c.mins} min`].filter(Boolean).join(' · ');
  return `<button class="row link-row" data-act="cd-edit" data-id="${c.id}"><span class="row-main"><span class="row-name">${esc(c.name || d.name)} <span class="muted small">${esc(prettyDay(c.date))}</span></span><span class="row-sub">${esc(bits)}</span></span><span class="row-num">+${fmt(condCal(c))}<span class="muted small"> kcal</span></span></button>`;
}
function condView() {
  const f = F();
  const wk = addDays(dayKey(), -6);
  const week = f.cond.filter((c) => c.date >= wk);
  const mins = week.reduce((a, c) => a + (Number(c.mins) || 0), 0);
  const list = f.cond.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.t || 0) - (a.t || 0))).slice(0, 25);
  const bests = DRILLS.filter((d) => f.cond.some((c) => c.drill === d.id && c.best > 0)).map((d) => {
    const b = Math.min(...f.cond.filter((c) => c.drill === d.id && c.best > 0).map((c) => c.best));
    return `<span class="cd-best"><b>${esc(d.name)}</b> ${r1(b)} s</span>`;
  }).join('');
  return `
    <div class="stat-grid cols-2">
      <div class="stat sunken"><span>Last 7 days</span><b class="vt">${week.length} session${week.length === 1 ? '' : 's'}</b></div>
      <div class="stat sunken"><span>Minutes</span><b class="vt">${mins}</b></div>
    </div>
    <div class="btn-row">${btn('Log conditioning', 'cd-new', { cls: 'primary grow', ico: 'stopwatch' })}</div>
    <p class="muted small">Each session adds its calories (mostly carbs) to that day's goal, so the extra running doesn't eat into your bulk.</p>
    ${bests ? group('Best times', `<div class="cd-bests">${bests}</div>`) : ''}
    ${group('Sessions', list.length ? list.map(condRow).join('') : '<p class="empty">Nothing logged yet.</p>')}`;
}

function condForm(entry) {
  const c = entry || { date: dayKey(), drill: 'sprints', reps: '', yd: 40, mins: 20, met: 8 };
  const st = { drill: c.drill, met: Number(c.met) || 8 };
  openModal(() => {
    const d = D[st.drill] || D.other;
    return win(entry ? 'Edit Conditioning' : 'Log Conditioning', `
      <form id="cd-f" onsubmit="return false">
        ${field('What', select('drill', DRILLS.map((x) => [x.id, x.name]), st.drill, { data: 'data-change="cd-drill"' }))}
        ${d.ex ? `<p class="small">${exLink(d.ex, { label: 'How to do it', inline: true })}</p>` : field('Name (optional)', `<input class="inp" name="name" value="${esc(c.name || '')}" placeholder="Bike intervals">`)}
        <div class="grid2">
          ${field('Date', `<input class="inp" type="date" name="date" value="${c.date}" max="${dayKey()}">`)}
          ${field('Minutes, start to finish', `<input class="inp" type="number" inputmode="numeric" name="mins" min="1" max="240" value="${c.mins || ''}">`)}
        </div>
        ${d.id !== 'other' ? `<div class="grid2">
          ${field('Reps', `<input class="inp" type="number" inputmode="numeric" name="reps" min="1" value="${c.reps || ''}" placeholder="8">`)}
          ${d.yd ? field('Yards each', `<input class="inp" type="number" inputmode="numeric" name="yd" min="1" value="${c.yd || d.yd}">`) : field('Best time (s)', `<input class="inp" type="number" inputmode="decimal" step="0.1" name="best" value="${c.best || ''}" placeholder="optional">`)}
        </div>` : ''}
        ${d.yd ? `<div class="grid2">${field('Best time (s)', `<input class="inp" type="number" inputmode="decimal" step="0.01" name="best" value="${c.best || ''}" placeholder="optional">`)}${d.lb ? field('Sled weight (lb)', `<input class="inp" type="number" inputmode="numeric" name="lb" value="${c.lb || ''}" placeholder="optional">`) : '<span></span>'}</div>` : ''}
        <div class="ci-q">How hard?</div>
        <div class="ci-chips" role="group" aria-label="Effort">${EFFORT.map(([v, l]) => `<button type="button" class="btn chip ${st.met === v ? 'on' : ''}" data-act="cd-met" data-v="${v}" aria-pressed="${st.met === v}">${l}</button>`).join('')}</div>
        <div class="btn-row">${btn('Save', 'cd-save', { cls: 'primary grow', type: 'submit', data: `data-id="${entry ? entry.id : ''}"` })}${entry ? btn('Delete', 'cd-del', { cls: 'danger', data: `data-id="${entry.id}"` }) : ''}${btn('Cancel', 'modal-close')}</div>
      </form>`, { cls: 'dialog', close: 'modal-close', ico: 'stopwatch' });
  });
  condForm.st = st;
}
// keep what's typed when the drill or effort changes (the form redraws)
function keepTyped() {
  const fm = document.getElementById('cd-f');
  if (!fm) return {};
  return Object.fromEntries([...fm.querySelectorAll('input')].map((i) => [i.name, i.value]));
}
function restoreTyped(v) {
  const fm = document.getElementById('cd-f');
  if (!fm) return;
  for (const i of fm.querySelectorAll('input')) if (v[i.name] != null && v[i.name] !== '' && i.name !== 'yd') i.value = v[i.name];
}

// ================= Game week =================
const G = () => F().game;
// the next game on or after a day (weekly game night minus bye weeks, plus one-off games), within 3 weeks
export function nextGame(from = dayKey()) {
  const g = G();
  if (!g.on) return null;
  const list = [];
  for (let i = 0; i < 21; i++) {
    const k = addDays(from, i);
    if (parseDay(k).getDay() === Number(g.dow) && !(g.skip || []).includes(k)) { list.push({ date: k, time: g.time }); break; }
  }
  for (const x of g.extra || []) if (x.date >= from) list.push(x);
  list.sort((a, b) => (a.date < b.date ? -1 : 1));
  return list[0] || null;
}
export const gameOn = (k) => { const n = nextGame(k); return n && n.date === k ? n : null; };
const daysTo = (k) => Math.round((parseDay(k) - parseDay(dayKey())) / 86400000);
const at = (time, mins) => { const m = ((toMin(time) + mins) % 1440 + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// the game-day plan, counting back from kickoff
function timeline(game) {
  const ko = game.time || '19:00';
  return [
    ['wake', null, 'Morning', 'Normal breakfast and a full water bottle. Sip all day.'],
    ['meal', at(ko, -240), `${fmtTime(at(ko, -240))} - ${fmtTime(at(ko, -180))}`, 'Pre-game meal, 3-4 hours out: mostly carbs, some protein, low fat and fiber. Pasta with chicken, a rice bowl, turkey sandwiches.'],
    ['snack', at(ko, -60), `${fmtTime(at(ko, -60))} - ${fmtTime(at(ko, -30))}`, 'Small carb snack 30-60 minutes out: a banana, crackers, a sports drink.'],
    ['warm', at(ko, -45), `${fmtTime(at(ko, -45))} warm-up`, 'Pre-practice dynamic warm-up (in Football > Warm-ups), or the team\'s.'],
    ['ko', ko, `${fmtTime(ko)} kickoff`, 'Drink at every break. You\'ve done the work - go play.'],
    ['after', at(ko, 150), 'After the game', 'Protein + carbs within an hour or two, and drink back the sweat. Then bed - sleep in tomorrow if you can.'],
  ];
}
export function gameDayCard(now = new Date()) {
  const g = gameOn(dayKey(now));
  if (!g) return '';
  const nowM = now.getHours() * 60 + now.getMinutes();
  const steps = timeline(g);
  let cur = 0;
  steps.forEach((s, i) => { if (s[1] && nowM >= toMin(s[1]) - (s[0] === 'meal' ? 60 : 0)) cur = i; });
  return `<div class="gd">
    <p class="gd-head">${icon('football', 16)} <b>Game day</b> - kickoff ${fmtTime(g.time)}</p>
    <ol class="gd-steps">${steps.map((s, i) => `<li class="${i < cur ? 'past' : i === cur ? 'now' : ''}"><b>${esc(s[2])}</b><span>${esc(s[3])}</span></li>`).join('')}</ol>
    <div class="btn-row">${btn('Game warm-up', 'wu-start', { cls: 'grow', data: 'data-id="practice"', ico: 'play' })}</div>
  </div>`;
}
// one line for Today's training card in the days before a game
export function gameLine(k = dayKey()) {
  const n = nextGame(k);
  if (!n) return '';
  const d = daysTo(n.date);
  if (d === 1) return `<p class="rec-line">${icon('football', 14)} <span><b>Game tomorrow.</b> Light day: walk-through, mobility, no heavy lifting. Big dinner, early lights out.</span></p>`;
  if (d === 2) return `<p class="rec-line">${icon('football', 14)} <span><b>Game ${DOW[parseDay(n.date).getDay()]}.</b> Last real lift of the week - keep it short and crisp, no new maxes on legs.</span></p>`;
  return '';
}
function weekPlan(n) {
  const d = daysTo(n.date);
  const rows = [];
  for (let i = Math.max(0, d - 5); i <= d + 1; i++) {
    const k = addDays(dayKey(), i);
    const off = i - d;   // days from the game
    const what = off === 0 ? `Game - kickoff ${fmtTime(n.time)}` : off === 1 ? 'Recovery: light movement, big meals, extra sleep'
      : off === -1 ? 'Light: walk-through, mobility, no lifting. Lights out early'
      : off === -2 ? 'Short lift if any (main lifts, 3 sets) + practice'
      : off <= -3 ? 'Hard lift + practice: your big training day' : '';
    rows.push(`<div class="gw-day ${off === 0 ? 'game' : ''} ${i === 0 ? 'today' : ''}"><span class="gw-dow">${DOW3[parseDay(k).getDay()]}${i === 0 ? ' · today' : ''}</span><span>${esc(what)}</span></div>`);
  }
  return rows.join('');
}
function gameView() {
  const g = G();
  const n = nextGame();
  const extra = (g.extra || []).filter((x) => x.date >= dayKey());
  return `
    <label class="row static check check-row"><input type="checkbox" data-change="gw-on" ${g.on ? 'checked' : ''}><span class="row-main"><span class="row-name">In season: plan my week around games</span><span class="row-sub">Game days count as training days with extra calories, and Today gets a game-day plan</span></span></label>
    ${g.on ? `
      <div class="grid2">
        ${field('Game night', select('dow', DOW.map((x, i) => [i, x]), Number(g.dow), { data: 'data-change="gw-dow"' }))}
        ${field('Kickoff', `<input class="inp" type="time" value="${esc(g.time)}" data-change="gw-time">`)}
      </div>
      ${n ? group(`Next game: ${esc(prettyDay(n.date))}`, `<div class="gw-week">${weekPlan(n)}</div>
        <div class="btn-row">${btn((g.extra || []).some((x) => x.date === n.date) ? 'Remove this game' : 'No game this week (bye)', 'gw-skip', { data: `data-k="${n.date}"` })}</div>`)
        : '<p class="empty">No game in the next 3 weeks.</p>'}
      ${group('Game day plan', `<ol class="gd-steps">${timeline(n || { time: g.time }).map((s) => `<li><b>${esc(s[2])}</b><span>${esc(s[3])}</span></li>`).join('')}</ol>`)}
      ${group('Other games', `${extra.map((x) => `<div class="row static"><span class="row-main"><span class="row-name">${esc(prettyDay(x.date, { abs: true }))}</span><span class="row-sub">kickoff ${fmtTime(x.time)}</span></span><button class="btn sq" data-act="gw-extra-del" data-k="${x.date}" aria-label="Remove">${icon('close', 12)}</button></div>`).join('') || '<p class="muted small">Scrimmages, playoffs, a game on a different night.</p>'}
        <div class="grid2 gw-add">${field('Date', `<input class="inp" type="date" id="gw-x-date" min="${dayKey()}">`)}${field('Kickoff', `<input class="inp" type="time" id="gw-x-time" value="${esc(g.time)}">`)}</div>
        <div class="btn-row">${btn('+ Add game', 'gw-extra-add')}</div>
        ${(g.skip || []).filter((k) => k >= dayKey()).length ? `<p class="muted small">Bye weeks: ${(g.skip || []).filter((k) => k >= dayKey()).map((k) => `${esc(prettyDay(k, { abs: true }))} <button class="link-btn" data-act="gw-unskip" data-k="${k}">undo</button>`).join(', ')}</p>` : ''}`)}
    ` : '<p class="muted">Turn this on during the season and the app plans around game night: lighter training the day before, a pre-game food timeline, and more sleep push before games.</p>'}`;
}

// game days: training day + about an hour of hard play; conditioning sessions add their own
trainHooks.push((k) => !!gameOn(k));
calExtras.push((k) => (gameOn(k) ? { cal: netCal(8, 60), label: 'game day' } : null));
calExtras.push((k) => { const L = condOn(k); const cal = L.reduce((a, c) => a + condCal(c), 0); return cal ? { cal, label: 'conditioning' } : null; });
addWaterExtra((k) => !!gameOn(k) || condOn(k).length > 0);
tonightNotes.push((now) => {
  const n = nextGame(dayKey(now));
  if (!n) return '';
  const d = daysTo(n.date);
  return d === 1 || d === 2 ? `Game ${d === 1 ? 'tomorrow' : DOW[parseDay(n.date).getDay()]}: bank your sleep tonight.` : '';
});

// ================= Screen =================
const TABS = [['combine', 'Combine', 'stopwatch'], ['cond', 'Conditioning', 'flame'], ['game', 'Game week', 'football'], ['warm', 'Warm-ups', 'play']];
export function renderFootball() {
  const t = curTab();
  const body = t === 'cond' ? condView() : t === 'game' ? gameView() : t === 'warm' ? warmupsView() : combineView();
  return win('Football', `
    <div class="cp-cats fb-tabs" role="tablist">${TABS.map(([k, l, ic]) => `<button class="btn cp-cat ${k === t ? 'on' : ''}" role="tab" aria-selected="${k === t}" data-act="fb-tab" data-t="${k}">${icon(ic, 16)}<span>${l}</span></button>`).join('')}</div>
    <div class="fb-body">${body}</div>`, { ico: 'football' });
}

on({
  'fb-tab': (el) => { tab = el.dataset.t; S.settings.fbTab = tab; save(); rerender(); },
  // combine
  'cb-new': () => testForm(null),
  'cb-edit': (el) => { const e = F().tests.find((x) => x.id === el.dataset.id); if (e) { closeModal(); testForm(e); } },
  'cb-detail': (el) => testDetail(el.dataset.t),
  'cb-benchw': async () => {
    const v = Number(await promptBox({ title: 'Bench test weight', label: 'Pounds', type: 'number', value: String(F().benchW) }));
    if (v >= 45 && v <= 500) { F().benchW = Math.round(v); save(); drawModals(); }
  },
  'cb-save': (el) => {
    const fm = document.getElementById('cb-f');
    const date = fm.querySelector('[name="date"]').value || dayKey();
    if (date > dayKey()) { toast('That day hasn\'t happened yet', 'warn'); return; }
    const v = {};
    for (const t of TESTS) {
      const raw = fm.querySelector(`[name="${t.id}"]`).value;
      const n = parseVal(t, raw);
      if (raw.trim() && n == null) { toast(`Check ${t.name}`, 'warn'); return; }
      if (n != null) v[t.id] = t.id === 'broad' ? Math.round(n) : n;
    }
    if (!Object.keys(v).length) { toast('Fill in at least one test', 'warn'); return; }
    const f = F();
    const id = el.dataset.id || uid();
    // PRs: better than every other result (only for a new test day)
    const prs = el.dataset.id ? [] : Object.entries(v).filter(([tid, n]) => { const b = bestOf(tid); return b && better(T[tid], n, b.v); }).map(([tid, n]) => `${T[tid].name} ${showVal(T[tid], n)}`);
    const old = f.tests.find((x) => x.id === id);
    if (old) Object.assign(old, { date, v }); else f.tests.push({ id, date, v, t: Date.now() });
    save(); closeModal(); buzz(HAPTIC.success);
    if (prs.length) celebratePRs(prs); else toast(el.dataset.id ? 'Saved' : 'Test day logged', 'stopwatch');
    rerender();
  },
  'cb-del': async (el) => {
    if (!(await confirmBox('Delete this test day?'))) return;
    const f = F(); f.tests = f.tests.filter((x) => x.id !== el.dataset.id); save(); closeModal(); rerender();
  },
  // conditioning
  'cd-new': () => condForm(null),
  'cd-edit': (el) => { const c = F().cond.find((x) => x.id === el.dataset.id); if (c) condForm(c); },
  'cd-drill': (el) => { const v = keepTyped(); condForm.st.drill = el.value; drawModals(); restoreTyped(v); },
  'cd-met': (el) => { const v = keepTyped(); condForm.st.met = Number(el.dataset.v); drawModals(); restoreTyped(v); },
  'cd-save': (el) => {
    const v = keepTyped();
    const st = condForm.st;
    const mins = Number(v.mins);
    if (!(mins > 0 && mins <= 240)) { toast('How many minutes, start to finish?', 'warn'); return; }
    const date = v.date || dayKey();
    if (date > dayKey()) { toast('That day hasn\'t happened yet', 'warn'); return; }
    const c = { drill: st.drill, date, mins, met: st.met, reps: Number(v.reps) || 0, yd: Number(v.yd) || 0, best: Number(v.best) || 0, lb: Number(v.lb) || 0, name: (v.name || '').trim().slice(0, 40) };
    const f = F();
    const old = f.cond.find((x) => x.id === el.dataset.id);
    if (old) Object.assign(old, c); else f.cond.push({ id: uid(), t: Date.now(), ...c });
    f.cond = f.cond.filter((x) => x.date >= addDays(dayKey(), -400));
    save(); closeModal(); buzz(HAPTIC.success);
    toast(`Logged: +${fmt(condCal(c))} kcal ${date === dayKey() ? 'today' : `on ${esc(prettyDay(date))}`}`, 'flame');
    rerender();
  },
  'cd-del': async (el) => {
    if (!(await confirmBox('Delete this session?'))) return;
    const f = F(); f.cond = f.cond.filter((x) => x.id !== el.dataset.id); save(); closeModal(); rerender();
  },
  // game week
  'gw-on': (el) => { G().on = el.checked; save(); rerender(); },
  'gw-dow': (el) => { G().dow = Number(el.value); save(); rerender(); },
  'gw-time': (el) => { if (el.value) { G().time = el.value; save(); rerender(); } },
  'gw-skip': (el) => {
    const g = G(); const k = el.dataset.k;
    if ((g.extra || []).some((x) => x.date === k)) g.extra = g.extra.filter((x) => x.date !== k);
    else g.skip = [...new Set([...(g.skip || []).filter((d) => d >= addDays(dayKey(), -30)), k])];
    save(); rerender();
  },
  'gw-unskip': (el) => { const g = G(); g.skip = (g.skip || []).filter((d) => d !== el.dataset.k); save(); rerender(); },
  'gw-extra-add': () => {
    const d = document.getElementById('gw-x-date').value; const t = document.getElementById('gw-x-time').value || G().time;
    if (!d || d < dayKey()) { toast('Pick a date from today on', 'warn'); return; }
    const g = G(); g.extra = [...(g.extra || []).filter((x) => x.date !== d && x.date >= addDays(dayKey(), -30)), { date: d, time: t }];
    save(); rerender();
  },
  'gw-extra-del': (el) => { const g = G(); g.extra = (g.extra || []).filter((x) => x.date !== el.dataset.k); save(); rerender(); },
});

export { startRoutine };

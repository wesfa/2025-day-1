// Weight: daily weigh-in, trend, projection, pixel chart.
import { S, save, weightEntries, latestWeight, avgWeight, targets, totals } from './store.js';
import { weeklyRate, calcTargets } from './calc.js';
import { dayKey, addDays, prettyDay, shortDate, esc, r1, num, daysBetween, parseDay, buzz, HAPTIC } from './util.js';
import { win, group, bar, btn, field, on, rerender, toast, confirmBox, openModal, closeModal } from './ui.js';
import { icon } from './icons.js';
import { bulkGroup, measureGroup } from './bulk.js';
import { photosGroup } from './photos.js';

const wv = { range: 30, date: dayKey() };

export function logWeight(key, lb) {
  lb = num(lb, 0);
  if (!(lb > 50 && lb < 600)) { toast('Enter a real weight (lb)', 'warn'); return false; }
  S.weights[key] = Math.round(lb * 10) / 10;
  save(true);
  buzz(HAPTIC.success);
  if (navigator.clearAppBadge && key === dayKey()) navigator.clearAppBadge().catch(() => {});
  return true;
}

export function weightStats() {
  const entries = weightEntries();
  const p = S.profile;
  const start = p.startWeight;
  const goal = p.goalWeight;
  const now = avgWeight() || start;
  const today = dayKey();
  const recent = entries.filter(([k]) => k >= addDays(today, -20)).map(([k, v]) => [daysBetween(today, k), v]);
  const rate = weeklyRate(recent);
  const toGo = goal - now;
  const dir = Math.sign(goal - start) || 1;
  const progress = start === goal ? 1 : (now - start) / (goal - start);
  let eta = null;
  if (rate && Math.sign(rate) === Math.sign(toGo) && Math.abs(toGo) > 0.5) {
    const weeks = toGo / rate;
    if (weeks < 200) { const d = parseDay(today); d.setDate(d.getDate() + Math.round(weeks * 7)); eta = d; }
  }
  return { entries, start, goal, now, rate, toGo, dir, progress, eta, latest: latestWeight() };
}

// Is the scale moving at the planned speed? One answer used by the Weight page, the weekly report and the grocery
// list, so they never give opposite advice. null = not enough weigh-ins yet.
export function paceStatus() {
  const st = weightStats();
  if (st.rate == null) return null;
  const plan = (S.profile.rate || 0.5) * st.dir;
  const r = st.rate;
  if (Math.abs(st.toGo) <= 1) return { status: 'goal', rate: r, plan };
  const fast = st.dir > 0 ? r > Math.max(plan * 1.8, plan + 0.5) : r < Math.min(plan * 1.8, plan - 0.5);
  const slow = st.dir > 0 ? r < plan * 0.6 : r > plan * 0.6;
  return { status: fast ? 'fast' : slow ? 'slow' : 'ok', rate: r, plan };
}

// When the scale and the calorie goal disagree, the scale wins: what you actually ate over the last 2 weeks,
// minus (or plus) the extra gain beyond your plan (1 lb/week = 500 kcal a day). null = nothing to change.
// average calories logged per day over the last 14 days with any food logged (null if fewer than 7)
// Days that look fully logged in the last 14 (at least 60% of that day's goal - a half-logged day would drag the
// average down). null if fewer than 7.
function fullDays() {
  const today = dayKey();
  const days = [];
  for (let i = 1; i <= 14; i++) {
    const k = addDays(today, -i);
    if (S.days[k] && (S.days[k].food || []).length && totals(k).cal >= targets(k).cal * 0.6) days.push(k);
  }
  return days.length >= 7 ? days : null;
}
function loggedAvg() {
  const days = fullDays();
  return days ? days.reduce((a, k) => a + totals(k).cal, 0) / days.length : null;
}

// What you actually burn, measured instead of guessed: average calories on fully logged days (60%+ of the
// goal, so half-logged days don't drag it down) minus what the weight trend says went into storage
// (1 lb a week = ~500 kcal a day). Needs 7+ such days in the last 2 weeks and a weight trend.
export function burnEstimate() {
  const days = fullDays();
  const st = weightStats();
  if (!days || st.rate == null) return null;
  const ate = days.reduce((a, k) => a + totals(k).cal, 0) / days.length;
  const burn = Math.round((ate - st.rate * 500) / 10) * 10;
  const formula = calcTargets(S.profile, st.now).maintenance;
  const span = st.entries.length > 1 ? daysBetween(st.entries[0][0], st.entries[st.entries.length - 1][0]) : 0;
  // early weeks swing with water and food weight; under ~10 kcal per lb usually means food isn't all logged
  return { burn, ate: Math.round(ate), rate: st.rate, days: days.length, formula, early: span < 21, low: burn < st.now * 10 };
}

export function goalSuggestion() {
  const pc = paceStatus();
  if (!pc || (pc.status !== 'fast' && pc.status !== 'slow')) return null;
  if (S.targets.adjAt && Date.now() - S.targets.adjAt < 10 * 86400000) return null;   // give the last change time to show
  const today = dayKey();
  const days = fullDays();
  if (!days) return null;
  const ate = days.reduce((a, k) => a + totals(k).cal, 0) / days.length;
  // your goal averaged over the same days (training days eat more) - the same number the weekly report shows
  const cur = Math.round(days.reduce((a, k) => a + targets(k).cal, 0) / days.length);
  // The goal comes from what you actually eat (the scale shows what that does), moved by the extra gain beyond
  // plan (1 lb/week = 500 kcal a day). Safe: never more than 500 kcal from what you eat now, and never below a
  // floor for a growing athlete (12 kcal per lb while bulking, 10 while cutting). Check again in 10 days.
  const ideal = ate - (pc.rate - pc.plan) * 500;
  const floor = Math.round(weightStats().now * (pc.plan > 0 ? 12 : 10));
  const want = Math.round(Math.max(floor, ate - 500, Math.min(ate + 500, ideal)) / 10) * 10;
  // the new goal is for a normal day: lift days keep their extra on top, rest days never drop below the floor
  const delta = want - targets().avgCal;
  // gaining fast on less than the floor (or slow on more than enough) usually means the log is missing food -
  // changing the goal wouldn't help, so say nothing here (the pace line on Weight covers it)
  if ((pc.status === 'fast' && want >= ate - 50) || (pc.status === 'slow' && want <= ate + 50)) return null;
  if (Math.abs(want - cur) < 150) return null;
  if (Math.sign(want - cur) !== (pc.status === 'fast' ? -1 : 1) * Math.sign(pc.plan || 1)) return null;
  // "Not now": stays hidden for 10 days, unless the trend flips or the suggestion moves by 150+ kcal
  const no = S.targets.sugNo;
  if (no && no.dir === pc.status && Date.now() - no.at < 10 * 86400000 && Math.abs(no.want - want) < 150) return null;
  // what today's numbers become if he taps "Use it"
  const now = targets(today);
  const keep = S.targets.adj;
  S.targets.adj = (Number(keep) || 0) + delta;
  const then = targets(today);
  S.targets.adj = keep;
  return { want, cur, delta, pc, ate: Math.round(ate), now, then };
}
// One coach card everywhere (Today, Food, Weight, weekly report): the action on top, why underneath, "Use it" on the
// right. mode: 'today' (short), 'food' (with what's left on the new goal; pass eaten), anything else = the full card
// with today's new numbers previewed underneath.
export function goalSuggestionBox(s, mode = 'full', eaten = 0) {
  if (!s) return '';
  if (mode === true) mode = 'today';
  const r = (v) => `${v > 0 ? '+' : ''}${r1(v)}`;
  const n = (v) => Math.round(v).toLocaleString('en-US');
  const fast = s.pc.status === 'fast';
  const diff = Math.round(Math.abs(s.ate - s.want) / 10) * 10;
  const head = mode === 'full' ? `New calorie goal suggested: ~${n(s.want)}/day` : `Eat ~${n(diff)} ${fast ? 'less' : 'more'} &rarr; ${n(s.want)}/day`;
  const why = `${r(s.pc.rate)} lb/wk eating about ${n(s.ate)}/day (plan ${r(s.pc.plan)})`;
  const sub = mode === 'today' ? `${why}${s.then.cal === s.want ? '' : ` · today ${n(s.then.cal)}`}`
    : mode === 'food' ? `${why} · ${n(Math.max(0, s.then.cal - eaten))} left on today's new goal of ${n(s.then.cal)}`
      : `You're ${fast ? 'gaining' : 'only gaining'} ${r1(s.pc.rate)} lb/wk on about ${n(s.ate)} a day (last 2 weeks; your plan is ${r1(s.pc.plan)}), so eat about ${n(diff)} ${fast ? 'less' : 'more'} a day. Log drinks and sauces too.`;
  const more = mode === 'today' || mode === 'food' ? ''
    : `<p class="cc-more">${s.then.dayType === 'train' ? `Today is a lift day (+${n(s.then.dayDelta)}), so today` : s.then.atFloor ? 'Today (rest days stay at the minimum)' : 'Today'}: ${n(s.now.cal)} &rarr; <b>${n(s.then.cal)}</b> kcal · carbs ${s.now.c} &rarr; ${s.then.c}g · fat ${s.now.f} &rarr; ${s.then.f}g · protein stays ${s.then.p}g</p>`;
  // the full card lives on Weight; Today and Food get one tappable line that leads there
  if (mode === 'today' || mode === 'food') {
    return `<button class="cc-link cc-sug" data-act="nav" data-to="#/weight" aria-label="Suggested calorie goal: about ${n(s.want)} a day (${n(s.then.cal)} today). Review it on Weight">${icon('scale', 16)}<span>Suggested goal <b>${n(s.then.cal)}</b> today <span class="muted">· review</span></span><span class="cc-go" aria-hidden="true">▸</span></button>`;
  }
  const line = false;
  return `<div class="coach-card goal-adj ${line ? 'cc-line' : ''}">
    <span class="cc-ico">${icon('scale', 16)}</span>
    <div class="cc-txt"><b class="cc-head">${head}</b>${line ? '' : `<span class="cc-sub">${sub}</span>`}</div>
    ${more}
    <div class="cc-acts btn-row cols-11">
      <button class="btn cc-skip" data-act="goal-skip" data-w="${s.want}" data-dir="${s.pc.status}" aria-label="Not now - hide this suggestion">Not now</button>
      ${btn('Use it', 'goal-adjust', { cls: 'primary', data: `data-d="${s.delta}"` })}
    </div>
  </div>`;
}

function burnLine() {
  const b = burnEstimate();
  const n = (v) => Math.round(v).toLocaleString('en-US');
  if (!b) return `<p class="burn muted small">${icon('flame', 14)} Your real burn shows up after 7 fully logged days and a few weigh-ins.</p>`;
  const gap = b.burn - b.formula;
  return `<div class="burn panel sunken">
    <span class="burn-h">${icon('flame', 16)} You burn about <b class="vt">${n(b.burn)}</b> kcal a day</span>
    <span class="muted small">Measured from ${b.days} logged days (about ${n(b.ate)} a day) and your weight trend (${b.rate > 0 ? '+' : ''}${r1(b.rate)} lb/wk). The starting formula guessed ${n(b.formula)}${Math.abs(gap) >= 150 ? ` - you burn ${n(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'}` : ' - close'}.${b.low ? ' That looks low for your size - it usually means some food (drinks, sauces, snacks) isn\'t getting logged.' : b.early ? ' Early estimate: water and food weight swing it for the first 3 weeks.' : ''}</span>
  </div>`;
}

export function renderWeight() {
  const st = weightStats();
  const k = wv.date;
  const logged = S.weights[k];
  const plan = (S.profile.rate || 0.5) * (st.dir);
  const recent = [...st.entries].reverse().slice(0, 14);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let paceMsg = 'Log at least 3 weigh-ins to see your trend.';
  if (st.rate != null) {
    const r = st.rate;
    const pc = paceStatus();
    const onPace = pc.status === 'ok';
    const tooFast = pc.status === 'fast';
    const tg = targets();
    paceMsg = `Trend: <b>${r > 0 ? '+' : ''}${r1(r)} lb/week</b> (plan ${plan > 0 ? '+' : ''}${r1(plan)}). `;
    if (Math.abs(st.toGo) <= 1) paceMsg += 'You\'re at your goal - eat at maintenance.';
    else if (tooFast && goalSuggestion()) paceMsg += 'Faster than your plan.';
    else if (tooFast && loggedAvg() && loggedAvg() < Math.round(st.now * 12)) paceMsg += `Faster than your plan on only ~${Math.round(loggedAvg()).toLocaleString('en-US')} logged kcal a day - some food or drinks are probably not getting logged.`;
    else if (tooFast && S.targets.adjAt && Date.now() - S.targets.adjAt < 10 * 86400000) paceMsg += 'Faster than your plan - your goal was just lowered; give it 10 days to show on the scale.';
    else if (tooFast) paceMsg += st.dir > 0 ? 'Faster than your plan - some of it is fat. Eat a bit less (sweets and drinks first).' : 'Faster than your plan - eat a bit more to hold strength.';
    else if (onPace) paceMsg += 'Right on track. Keep doing what you\'re doing.';
    else if (st.dir > 0) paceMsg += `Gaining slow - add ~250 kcal/day (your average is ${tg.avgCal}).`;
    else paceMsg += `Losing slow - trim ~250 kcal/day, mostly from snacks/drinks.`;
  }

  return win('Weight Tracker', `
    ${group(k === dayKey() ? 'Today\'s weigh-in' : `Weigh-in for ${esc(prettyDay(k))}`, `
      <div class="datenav small-nav">
        <button class="btn sq" data-act="w-day" data-d="-1" aria-label="Previous day">${icon('left', 10)}</button>
        <button class="btn grow" data-act="w-today" aria-label="${esc(prettyDay(k))} - go to today">${esc(prettyDay(k))}</button>
        <button class="btn sq" data-act="w-day" data-d="1" ${k >= dayKey() ? 'disabled' : ''} aria-label="Next day">${icon('right', 10)}</button>
      </div>
      <form class="weigh-form" onsubmit="return false">
        <input id="w-in" class="inp big-num" type="number" inputmode="decimal" step="0.1" placeholder="${st.latest ?? S.profile.startWeight}" value="${logged ?? ''}">
        <span class="unit">lb</span>
        ${btn(logged != null ? 'Update' : 'Save', 'w-save', { cls: logged != null ? '' : 'primary', type: 'submit' })}
      </form>
`, { hint: ['weigh', 'Same time daily: right after you wake up + bathroom, before food or water.'] })}

    <div class="stat-grid">
      <div class="stat sunken"><span>Start</span><b class="vt">${r1(st.start)}<small> lb</small></b></div>
      <div class="stat sunken"><span>Now (7d avg)</span><b class="vt">${r1(st.now)}<small> lb</small></b></div>
      <div class="stat sunken"><span>Goal</span><b class="vt">${r1(st.goal)}<small> lb</small></b></div>
      <div class="stat sunken"><span>To go</span><b class="vt">${r1(Math.abs(st.toGo))}<small> lb</small></b></div>
    </div>
    <div class="goal-bar">${bar(Math.max(0, st.progress) * 100, 100)}<span class="muted small">${Math.round(Math.max(0, Math.min(1, st.progress)) * 100)}% of the way</span></div>
    ${goalSuggestionBox(goalSuggestion())}
    <p class="pace muted">${paceMsg}${st.eta ? ` At this pace you hit ${r1(st.goal)} around <b>${months[st.eta.getMonth()]} ${st.eta.getDate()}</b>.` : ''}</p>
    ${burnLine()}

    ${bulkGroup()}

    ${group('Chart', `
      <div class="chips seg">${[[14, '2W'], [30, '1M'], [90, '3M'], [365, '1Y'], [9999, 'All']].map(([d, l]) => `<button class="btn chip ${wv.range === d ? 'on' : ''}" data-act="w-range" data-r="${d}">${l}</button>`).join('')}</div>
      <div class="chart-wrap sunken"><canvas id="w-chart" aria-label="Weight chart"></canvas><div class="chart-lbl" id="w-lbl"></div></div>
      <div class="legend"><span><i class="lg-dot"></i>weigh-in</span><span><i class="lg-line"></i>7-day avg</span><span class="lg-goal-item"><i class="lg-goal"></i>goal</span></div>`)}

    ${measureGroup()}

    ${photosGroup()}

    ${group('Recent - tap one to fix it', recent.length ? recent.map(([kk, v], i) => {
      const prev = recent[i + 1];
      const d = prev ? v - prev[1] : 0;
      return `<button class="row" data-act="w-pick" data-k="${kk}" aria-label="Edit ${esc(prettyDay(kk))}"><span class="row-main"><span class="row-name">${esc(prettyDay(kk))}</span></span><span class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${prev ? (d > 0 ? '+' : '') + r1(d) : ''}</span><span class="row-num">${r1(v).toFixed(1)}</span></button>`;
    }).join('') : '<p class="empty">No weigh-ins yet.</p>')}
  `, { ico: 'scale' });
}

on({
  'w-save': () => {
    const v = document.getElementById('w-in').value;
    if (logWeight(wv.date, v)) { toast(`Logged ${r1(num(v))} lb`, 'scale'); rerender(); }
  },
  'w-today': () => { wv.date = dayKey(); rerender(); },
  'w-day': (el) => { const n = addDays(wv.date, Number(el.dataset.d)); if (n <= dayKey()) { wv.date = n; rerender(); } },
  'w-range': (el) => { wv.range = Number(el.dataset.r); rerender(); },
  'goal-adjust': (el) => {
    const d = Number(el.dataset.d) || 0;
    if (S.targets.auto) S.targets.adj = (Number(S.targets.adj) || 0) + d;
    else S.targets.cal = Math.max(1200, (Number(S.targets.cal) || 0) + d);
    S.targets.adjAt = Date.now();
    save(); buzz(HAPTIC.success);
    toast(`Goal is now ${targets().avgCal.toLocaleString('en-US')} kcal a day (training days a bit more)`, 'check');
    rerender();
  },
  'goal-skip': (el) => {
    const was = S.targets.sugNo;
    S.targets.sugNo = { at: Date.now(), want: Number(el.dataset.w) || 0, dir: el.dataset.dir };
    save(); rerender();
    toast('Hidden for 10 days - it comes back sooner if your weight trend changes', 'check', { undo: () => { S.targets.sugNo = was; save(); rerender(); } });
  },
  // tap a weigh-in in the list to fix or delete it
  'w-pick': (el) => openWeighEdit(el.dataset.k),
  'w-edit-save': (el) => {
    const k = el.dataset.k; const v = document.getElementById('w-edit').value;
    if (logWeight(k, v)) { closeModal(); toast(`Saved ${r1(Number(v))} lb`, 'scale'); rerender(); }
  },
  'w-del': async (el) => {
    if (!(await confirmBox(`Delete weigh-in for ${esc(prettyDay(el.dataset.k))}?`))) return;
    delete S.weights[el.dataset.k]; save(); closeModal(); rerender();
  },
});

export function resetWeightView() { wv.date = dayKey(); }

function openWeighEdit(k) {
  openModal(() => win(`Weigh-in - ${esc(prettyDay(k))}`, `
    <form class="weigh-form" onsubmit="return false">
      <input id="w-edit" class="inp big-num" type="number" inputmode="decimal" step="0.1" value="${S.weights[k] ?? ''}">
      <span class="unit">lb</span>
    </form>
    <div class="btn-row">${btn('Save', 'w-edit-save', { cls: 'primary grow', data: `data-k="${k}"` })}${btn('Delete', 'w-del', { cls: 'danger', data: `data-k="${k}"` })}${btn('Cancel', 'modal-close')}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'scale' }));
}

// ---------- Pixel chart ----------
export function drawWeightChart() {
  const cv = document.getElementById('w-chart');
  if (!cv) return;
  const lbl = document.getElementById('w-lbl');
  const css = getComputedStyle(document.documentElement);
  const C = {
    bg: css.getPropertyValue('--field').trim() || '#fff',
    grid: css.getPropertyValue('--grid').trim() || '#d8d8d8',
    dot: css.getPropertyValue('--accent').trim() || '#000080',
    line: css.getPropertyValue('--good').trim() || '#008000',
    goal: css.getPropertyValue('--goal').trim() || '#d40000',   // the target line is a plain marker, not a warning
  };
  const PX = 3; // css px per chart pixel
  const wCss = cv.parentElement.clientWidth - 8 - 52;   // 52px gutter on the left holds the high/low labels, outside the plot
  const W = Math.max(60, Math.floor(wCss / PX));
  const H = 60;
  cv.width = W; cv.height = H;
  cv.style.width = W * PX + 'px'; cv.style.height = H * PX + 'px';
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);

  const today = dayKey();
  const all = weightEntries();
  const from = wv.range >= 9999 ? (all[0] ? all[0][0] : today) : addDays(today, -wv.range + 1);
  const pts = all.filter(([k]) => k >= from);
  const goal = S.profile.goalWeight;
  if (!pts.length) {
    if (lbl) lbl.innerHTML = '<span class="chart-empty">Log weigh-ins to draw your chart</span>';
    return;
  }
  const span = Math.max(1, daysBetween(from, today));
  // scale to your weigh-ins; the goal line only joins in when it's close, otherwise it's a label at the edge
  const dlo = Math.min(...pts.map((p) => p[1])); const dhi = Math.max(...pts.map((p) => p[1]));
  const goalIn = goal >= dlo - 3 && goal <= dhi + 3;
  let lo = goalIn ? Math.min(dlo, goal) : dlo;
  let hi = goalIn ? Math.max(dhi, goal) : dhi;
  if (hi - lo < 4) { const m = (hi + lo) / 2; lo = m - 2; hi = m + 2; }
  const padV = (hi - lo) * 0.1; lo -= padV; hi += padV;
  const X = (k) => Math.round(2 + (daysBetween(from, k) / span) * (W - 5));
  const Y = (v) => Math.round(H - 3 - ((v - lo) / (hi - lo)) * (H - 6));
  const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const line = (x0, y0, x1, y1, c, dash = 0) => {
    const dx = Math.abs(x1 - x0); const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy; let n = 0;
    for (;;) {
      if (!dash || (n++ % (dash * 2)) < dash) px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  // grid: solid lines on round weights (every 0.5 / 1 / 2 / 5 lb, 2-4 of them), each labelled in the gutter
  const step = [0.5, 1, 2, 2.5, 5, 10, 20, 50].find((s) => (hi - lo) / s <= 4) || 100;
  const ticks = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 10) / 10);
  for (const t of ticks) line(0, Y(t), W - 1, Y(t), C.grid);
  // goal
  if (goalIn) line(0, Y(goal), W - 1, Y(goal), C.goal, 2);
  // 7-day average line
  let prev = null;
  for (const [k] of pts) {
    const back = addDays(k, -6);
    const win7 = all.filter(([kk]) => kk >= back && kk <= k).map((p) => p[1]);
    const a = win7.reduce((s, v) => s + v, 0) / win7.length;
    const cur = [X(k), Y(a)];
    if (prev) line(prev[0], prev[1], cur[0], cur[1], C.line);
    prev = cur;
  }
  // dots (2x2 squares)
  for (const [k, v] of pts) {
    const x = X(k); const y = Y(v);
    g.fillStyle = C.dot; g.fillRect(x - 1, y - 1, 2, 2);
  }
  const lgGoal = document.querySelector('.lg-goal-item'); if (lgGoal) lgGoal.hidden = !goalIn;   // off the scale it's the "Goal 245 ↑" note instead
  if (lbl) {
    const tickLbl = (t) => `<span class="cl-tick" style="top:${6 + Y(t) * PX + PX / 2}px">${step < 1 ? t.toFixed(1) : t}</span>`;
    lbl.innerHTML = `${goalIn ? '' : `<span class="cl-goal">Goal ${r1(goal)} ${goal > hi ? '&uarr;' : '&darr;'}</span>`}${ticks.map(tickLbl).join('')}<span class="cl-from">${shortDate(from)}</span><span class="cl-to">${shortDate(today)}</span>`;
  }
}

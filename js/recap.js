// Monthly recap: a month on one page and one share card - pounds gained, workouts, PRs, sleep, food logged,
// water, conditioning and your top PR. Like every share card it never shows a name.
// The first few days of a month, Today offers last month's recap.
import { S, save, doneWorkouts, weightEntries, peekDay } from './store.js';
import { dayKey, addDays, esc, r1, fmt } from './util.js';
import { win, btn, on, openModal, drawModals, rerender } from './ui.js';
import { icon } from './icons.js';
import { openShare } from './share.js';
import { findPRs } from './gym.js';
import { nightMins, hm } from './sleep.js';
import { drank, waterGoal } from './water.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ymOf = (k) => k.slice(0, 7);
const monthName = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
function prevYm(ym) { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; }
function nextYm(ym) { const [y, m] = ym.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; }
function range(ym) {
  const first = `${ym}-01`;
  const end = addDays(`${nextYm(ym)}-01`, -1);
  return [first, end < dayKey() ? end : dayKey()];
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

export function monthStats(ym) {
  const [first, last] = range(ym);
  const inM = (k) => k >= first && k <= last;
  const ws = doneWorkouts().filter((w) => inM(w.date));
  const prs = ws.flatMap((w) => findPRs(w));
  const top = prs.reduce((b, p) => (!b || p.e > b.e ? p : b), null);
  // pounds gained: the first week's weigh-ins vs the last week's
  const wE = weightEntries().filter(([k]) => inM(k));
  let gained = null;
  if (wE.length >= 2) {
    const a = wE.filter(([k]) => k <= addDays(first, 6)).map(([, v]) => v);
    const b = wE.filter(([k]) => k >= addDays(last, -6)).map(([, v]) => v);
    gained = avg(b.length ? b : [wE[wE.length - 1][1]]) - avg(a.length ? a : [wE[0][1]]);
  }
  const nights = Object.keys(S.sleep.log || {}).filter(inM).map((k) => nightMins(S.sleep.log[k])).filter((m) => m > 0);
  const goal = (Number(S.sleep.goal) || 9) * 60;
  let days = 0, fed = 0, water = 0;
  for (let k = first; k <= last; k = addDays(k, 1)) {
    days++;
    if (peekDay(k).food.length) fed++;
    if (drank(k) && drank(k) >= waterGoal(k).oz) water++;
  }
  const cond = ((S.football || {}).cond || []).filter((c) => inM(c.date)).length;
  return {
    ym, days, fed, water, cond, gained,
    workouts: ws.length, sets: ws.reduce((a, w) => a + w.ex.reduce((b, e) => b + e.sets.filter((s) => s.done).length, 0), 0),
    prs: prs.length, top,
    sleep: nights.length ? avg(nights) : null, goalNights: nights.filter((m) => m >= goal - 10).length, nights: nights.length,
    any: ws.length > 0 || fed > 0 || wE.length > 0,
  };
}

const gainTxt = (g) => (g == null ? '-' : `${g >= 0 ? '+' : ''}${r1(g)} lb`);
function lines(st) {
  return [
    st.sleep != null ? ['Average sleep', hm(Math.round(st.sleep)), `${st.goalNights} of ${st.nights} nights at your goal`] : null,
    ['Food logged', `${st.fed}/${st.days} days`, ''],
    st.water ? ['Water goal hit', `${st.water} day${st.water === 1 ? '' : 's'}`, ''] : null,
    st.cond ? ['Conditioning', `${st.cond} session${st.cond === 1 ? '' : 's'}`, ''] : null,
    st.top ? ['Top PR', `${st.top.w} x ${st.top.r}`, st.top.name] : null,
  ].filter(Boolean);
}

let pick = null;
function recapWin() {
  const months = [];
  let ym = ymOf(dayKey());
  for (let i = 0; i < 6; i++) { months.push(ym); ym = prevYm(ym); }
  const st = monthStats(pick);
  return win('Monthly Recap', `
    <div class="chips seg rc-months">${months.slice(0, 3).map((m) => `<button class="btn chip ${m === pick ? 'on' : ''}" data-act="rc-month" data-m="${m}" aria-pressed="${m === pick}">${MONTHS[Number(m.slice(5, 7)) - 1].slice(0, 3)}</button>`).join('')}
      <select class="inp rc-more" data-change="rc-month-sel" aria-label="Older months"><option value="">Older</option>${months.slice(3).map((m) => `<option value="${m}" ${m === pick ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select></div>
    <h3 class="rc-title">${esc(monthName(pick))}${pick === ymOf(dayKey()) ? ' <span class="muted small">so far</span>' : ''}</h3>
    ${st.any ? `
      <div class="stat-grid">
        <div class="stat sunken"><span>Gained</span><b class="vt">${gainTxt(st.gained)}</b></div>
        <div class="stat sunken"><span>Workouts</span><b class="vt">${st.workouts}</b></div>
        <div class="stat sunken"><span>PRs</span><b class="vt">${st.prs}</b></div>
        <div class="stat sunken"><span>Sets</span><b class="vt">${fmt(st.sets)}</b></div>
      </div>
      <div class="rc-lines">${lines(st).map(([a, b, c]) => `<div class="row static"><span class="row-main"><span class="row-name">${esc(a)}</span>${c ? `<span class="row-sub">${esc(c)}</span>` : ''}</span><span class="row-num">${esc(b)}</span></div>`).join('')}</div>
      <div class="btn-row">${btn('Make the share card', 'rc-share', { cls: 'primary grow', ico: 'trophy' })}</div>
      <p class="muted small">The card never shows your name.</p>`
    : '<p class="empty">Nothing logged that month.</p>'}
    <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>`, { cls: 'dialog rc-win', close: 'modal-close', ico: 'trophy' });
}
export function openRecap(ym) {
  pick = ym || (new Date().getDate() <= 7 ? prevYm(ymOf(dayKey())) : ymOf(dayKey()));
  openModal(recapWin);
}

// Today, days 1-5 of a month: last month's recap is ready (once)
export function recapNudge() {
  if (new Date().getDate() > 5) return '';
  const ym = prevYm(ymOf(dayKey()));
  if (S.settings.recapSeen === ym || !monthStats(ym).any) return '';
  return `<div class="alert soft nudge">${icon('trophy', 16)}<span>Your ${MONTHS[Number(ym.slice(5, 7)) - 1]} recap is ready.</span>${btn('See it', 'rc-open', { data: `data-m="${ym}"` })}<button class="btn sq" data-act="rc-hide" data-m="${ym}" aria-label="Not now">${icon('close', 12)}</button></div>`;
}

on({
  'sm-recap': () => openRecap(),
  'rc-open': (el) => { S.settings.recapSeen = el.dataset.m; save(); openRecap(el.dataset.m); rerender(); },
  'rc-hide': (el) => { S.settings.recapSeen = el.dataset.m; save(); rerender(); },
  'rc-month': (el) => { pick = el.dataset.m; drawModals(); },
  'rc-month-sel': (el) => { if (el.value) { pick = el.value; drawModals(); } },
  'rc-share': () => {
    const st = monthStats(pick);
    openShare({
      kind: 'recap', seed: `recap-${pick}`, title: monthName(pick), when: pick === ymOf(dayKey()) ? 'so far' : '',
      banner: 'Monthly recap', icon: 'trophy',
      stats: [['Gained', gainTxt(st.gained)], ['Workouts', st.workouts], ['PRs', st.prs]],
      rows: lines(st).map(([a, b, c]) => (a === 'Top PR' ? { name: c, set: b, rank: null, pr: true } : { name: a, set: b, rank: null })),
      foot: `${fmt(st.sets)} sets this month`,
    });
  },
});

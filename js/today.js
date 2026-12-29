// Today dashboard.
import { S, save, day, peekDay, totals, targets, activeWorkout, nextTemplate, plannedWo, workoutOn, streakInfo, FREEZE_EVERY, FREEZE_MAX, getEx, getFood, MEALS, currentWeight, plannedLift } from './store.js';
import { FOODS } from './foods.js';
import { suggestFoods, POST_WINDOW, PRE_WINDOW } from './suggest.js';
import { dayKey, addDays, prettyDay, esc, r0, r1, fmt, longDate, buzz, isStandalone, fmtTime } from './util.js';
import { win, group, bar, btn, on, rerender, toast, msgBox } from './ui.js';
import { icon } from './icons.js';
import { foodIco } from './foodicons.js';
import { openAddFood, openFoodDetail, mealForNow, microStrip, macroGrid } from './food.js';
import { logWeight, weightStats, goalSuggestion, goalSuggestionBox } from './weight.js';
import { planCard, planDay, weekCard } from './focus.js';
import { dueNow, dateRule, DATE_KINDS } from './reminders.js';
import { weekQuests, checkQuests, nextPiece, pieceById, pieceImg, daysLeftText, NEED, PIECES } from './quests.js';
import { liftToday, liftLine } from './lift.js';
import { SHORT_LIFTS, SHORT_SETS, BACKUP_IFS } from './gym.js';
import './ai.js';
import { sleepCard } from './sleep.js';

// "Coach says": foods for the rest of the day that fill what you're under without adding to what you're over.
// Favorites and your own custom foods come first; recents next; then the built-in list.
function suggestions(left, opts) {
  const mine = [...S.favs.map(getFood), ...S.customFoods].filter(Boolean);
  const recent = S.recent.map(getFood).filter(Boolean);
  return suggestFoods(left, [...recent, ...FOODS], mine, opts);
}

const macroChips = (x) => `<span class="c-p">${r0(x.p)}g P</span> <span class="c-c">${r0(x.c)}g C</span> <span class="c-f">${r0(x.f)}g F</span>`;

export function renderToday() {
  const k = dayKey();
  const t = totals(k);
  const tg = targets(k);
  const d = peekDay(k);
  const left = { cal: tg.cal - t.cal, p: tg.p - t.p, c: tg.c - t.c, f: tg.f - t.f };
  const wst = weightStats();
  const weighed = S.weights[k];
  const si = streakInfo();
  const st = si.n;
  const fzChip = si.freezes ? `<span class="fz-chip" title="Streak freezes">${icon('freeze', 14)}${si.freezes}</span>` : '';
  const lastFz = si.frozen[si.frozen.length - 1];
  const fzNote = lastFz && lastFz >= addDays(k, -3) ? `<div class="fz-note">${icon('freeze', 14)}<span>A freeze covered ${esc(prettyDay(lastFz))} - your streak is safe.</span></div>` : '';
  const act = activeWorkout();
  const doneToday = workoutOn(k);
  const next = nextTemplate();
  const planned = plannedWo(k);   // a workout pasted onto today (Gym > History calendar)
  const due = dueNow().filter((r) => r.kind !== 'weigh');
  const rule = dateRule(k);
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // --- weigh-in ---
  const weigh = weighed != null
    ? `<div class="weigh-done">${icon('check', 16)} <b class="vt">${r1(weighed)}</b> lb <span class="muted small">· trend ${r1(wst.now)} · ${Math.abs(wst.toGo) <= 0.5 ? 'at goal' : `${r1(Math.abs(wst.toGo))} to ${r1(wst.goal)}`}</span></div>`
    : `<div class="alert">
        <div class="alert-head">${icon('scale', 20)}<b>Daily weigh-in</b></div>
        <form class="weigh-form" onsubmit="return false">
          <input id="t-weigh" class="inp big-num" type="number" inputmode="decimal" step="0.1" placeholder="${wst.latest ?? S.profile.startWeight}">
          <span class="unit">lb</span>
          ${btn('Log', 't-weigh', { cls: 'primary', type: 'submit' })}
        </form>
      </div>`;

  // --- training ---
  let train;
  const canShort = !!(!planned && next && next.items.length > SHORT_LIFTS && tg.dayType !== 'rest');   // plan B: the short version
  if (act) train = `<p><b>${esc(act.name)}</b> ${act.edit ? 'is being edited.' : act.past ? 'is being logged for an earlier day.' : 'is in progress.'}</p>${btn(act.edit ? 'Keep editing' : act.past ? 'Keep logging' : 'Resume workout', 'go-workout', { cls: 'primary wide', ico: 'dumbbell' })}`;
  else if (doneToday.length) train = `<p class="ok-line">${icon('check', 16)} Done: ${esc(doneToday.map((w) => w.name).join(', '))}</p><p class="muted small">Recovery = protein + carbs + sleep. Get 8+ hours.</p>`;
  else if (planned || next) train = `<p class="next-name">${esc((planned || next).name)}</p><p class="muted small">${(planned ? planned.ex.map((e) => e.ex) : next.items.map((i) => i.ex)).slice(0, 4).map((x) => esc(getEx(x).name)).join(' · ')}${(planned ? planned.ex : next.items).length > 4 ? ' ...' : ''}</p>
      ${liftLine(k) ? `<button class="cc-link tc-link" data-act="lp-day" data-k="${k}" aria-label="${liftLine(k)}. Change it">${icon('dumbbell', 16)}<span><b>${liftLine(k)}</b> <span class="muted">· change</span></span><span class="cc-go" aria-hidden="true">▸</span></button>` : ''}
      <div class="btn-row">${planned ? btn('Start', 'start-planned', { cls: 'primary grow', data: `data-k="${k}"`, ico: 'dumbbell' }) : btn('Start', 'start-tpl', { cls: 'primary grow', data: `data-id="${next.id}"`, ico: 'dumbbell' })}</div>
      ${canShort ? `<button class="cc-link tc-link" data-act="ifthen-edit" aria-label="Plan B: if ${esc(S.settings.backupIf || BACKUP_IFS[0])}, do the short version. Edit plan B">${icon('hourglass', 16)}<span>Plan B: if <b>${esc(S.settings.backupIf || BACKUP_IFS[0])}</b>, do the short version <span class="muted">(${SHORT_LIFTS} lifts, ${SHORT_SETS} sets)</span></span><span class="cc-go" aria-hidden="true">▸</span></button>` : ''}
      ${canShort || tg.dayType ? `<div class="btn-row ${canShort && tg.dayType ? 'cols-11' : ''}">${canShort ? `<button class="btn" data-act="start-short" data-id="${next.id}">Short version</button>` : ''}${tg.dayType ? btn(tg.dayType === 'train' ? 'Rest day' : 'Train today', 'day-set', { data: `data-type="${tg.dayType === 'train' ? 'rest' : 'train'}"` }) : ''}</div>` : ''}
      ${tg.dayType === 'rest' ? '<p class="muted small">Rest day - recover, stretch, and still hit your protein.</p>' : ''}`;
  else train = btn('Open gym', 'nav', { data: 'data-to="#/gym"' });

  const gsug = goalSuggestion();
  // while a "goal too high" suggestion is pending, plan food against the new goal (same rule as fast food mode),
  // so Coach says doesn't push more carbs/fat right under a card saying to eat less
  const newTg = gsug && gsug.pc.status === 'fast' ? gsug.then : null;
  const planLeft = newTg ? { cal: newTg.cal - t.cal, p: newTg.p - t.p, c: newTg.c - t.c, f: newTg.f - t.f } : left;
  const sug = suggestions(planLeft, { meal: mealForNow(), fresh: !d.food.length });
  // Around a lift, an extra block under the day's picks (never instead of them). It goes by the clock and the
  // workout's own times only - food is often logged long after (or before) it's eaten, so log times don't count.
  //   just trained (finished in the last 2 hours): a recovery meal
  //   lifting in the next 2 hours (lift plan time, nothing trained yet today): pre-lift fuel sized to how soon
  const kg = currentWeight() * 0.4536;
  const lastEnd = Math.max(0, ...doneToday.map((w) => w.end || 0));
  const since = lastEnd ? (Date.now() - lastEnd) / 60000 : -1;
  const post = !act && since >= 0 && since <= POST_WINDOW ? { mins: since, kg } : null;
  const liftAt = !post && !act && !doneToday.length ? plannedLift(k) : null;
  let pre = null;
  if (liftAt) {
    const [lh, lm] = liftAt.split(':').map(Number);
    const at = new Date(); at.setHours(lh, lm, 0, 0);
    const until = (at.getTime() - Date.now()) / 60000;
    if (until <= PRE_WINDOW && until >= -30) pre = { mins: until, at: fmtTime(liftAt), kg };
  }
  const timed = post || pre ? suggestions(planLeft, { meal: mealForNow(), post, pre }) : null;
  const sugList = (s) => `<div class="sug-list">${s.items.map(({ food: f, why }) => `<button class="sug" data-act="sug-add" data-fid="${esc(f.id)}" title="${esc(why)}">${foodIco(f)}<span>${esc(f.name)}</span><small>${esc(f.serving)} · ${fmt(f.cal)} kcal</small><small class="sug-mac">${macroChips(f)}</small><b>+</b></button>`).join('')}</div>
      ${s.items.length > 1 ? `<p class="muted small sug-total">All ${s.items.length}: +${fmt(s.total.cal)} kcal · ${macroChips(s.total)}</p>` : ''}`;
  const timedBlock = timed && (timed.recovery || timed.preLift) && timed.items.length
    ? `<div class="sug-timed"><div class="sub-head sug-rec">${icon('dumbbell', 14)} ${esc(timed.title)}</div>
      <p class="muted small sug-kind">${esc(timed.headline)}</p>${sugList(timed)}</div>` : '';
  const sleep = sleepCard();
  // weekend plan: first thing on Saturday/Sunday (that's when the day slips); Friday-night planning goes lower down
  const plan = planCard();
  const week = weekCard();   // this week's to-dos (weekend leftovers move in on Monday)
  const quests = questCard();
  const planTop = plan && planDay() === k && [0, 6].includes(new Date().getDay());
  const DAY = 86400000;
  const showInstall = !isStandalone() && !(S.settings.hideInstallUntil > Date.now());
  const backupDue = Date.now() - (S.settings.lastBackup || S.created || Date.now()) > 14 * DAY && !(S.settings.hideBackupUntil > Date.now());
  const showSky = S.settings.theme === 'dusk' && !S.settings.loc && !(S.settings.hideSkyUntil > Date.now());
  // one nudge at a time (the most useful first), under the day's numbers so they lead
  const nudgeList = [
    showSky ? `<div class="alert soft nudge">${icon('sun', 16)}<span>Your real sky and weather?</span>${btn('Use location', 'sky-gps')}<button class="btn sq" data-act="hide-sky" aria-label="Not now">${icon('close', 8)}</button></div>` : '',
    showInstall ? `<div class="alert soft nudge">${icon('phone', 16)}<span>Put Macros on your home screen for full-screen + offline.</span>${btn('How', 'install-help')}<button class="btn sq" data-act="hide-install" aria-label="Dismiss">${icon('close', 8)}</button></div>` : '',
    backupDue ? `<div class="alert soft nudge">${icon('floppy', 16)}<span>Back up your data (it only lives on this phone).</span>${btn('Backup', 'backup-export')}<button class="btn sq" data-act="hide-backup" aria-label="Later">${icon('close', 8)}</button></div>` : '',
  ];
  // a backup that's due sits under the day's numbers; setup nudges wait at the bottom, one at a time
  const nudges = backupDue ? nudgeList[2] : '';
  const lowNudge = backupDue ? '' : (nudgeList[0] || nudgeList[1] || '');

  return `
  <div class="today-hero"><div class="th-plate">
    <div class="th-hello">${hello}</div>
    <div class="th-date">${esc(longDate(new Date()))}${st ? ` <button class="th-streak" data-act="streak-info">${icon('flame', 14)} ${st}-day streak${fzChip}</button>` : ''}</div>
  </div></div>
  ${planTop ? plan : ''}
  ${win(S.settings.theme === 'dusk' ? 'Today' : hello, `
    <div class="today-top">
      <span>${esc(longDate(new Date()))}</span>
      ${st ? `<button class="streak" data-act="streak-info">${icon('flame', 16)} ${st}-day streak${fzChip}</button>` : '<span class="muted small">Log food to start a streak</span>'}
    </div>
    ${fzNote}
    ${rule ? `<div class="day-rule"><span class="tag kind-${rule.kind}">${DATE_KINDS[rule.kind]}</span> ${esc(rule.label)}${rule.kind === 'early' && rule.end ? ` - out at ${fmtTime(rule.end)}` : ''}</div>` : ''}
    <div class="cal-box panel sunken">
      <div class="cal-nums">
        <div><span>Eaten</span><b class="vt" data-tk="eaten">${fmt(t.cal)}</b></div>
        <div class="cal-op">/</div>
        <div><span>Goal</span><b class="vt">${fmt(tg.cal)}</b></div>
        <div class="cal-left ${left.cal < 0 ? 'bad' : gsug && gsug.pc.status === 'fast' ? 'caution' : ''}"><span>${left.cal >= 0 ? 'Left' : 'Over'}</span><b class="vt" data-tk="left">${fmt(Math.abs(left.cal))}</b></div>
      </div>
      ${bar(t.cal, tg.cal, { label: 'Calories' })}
    </div>
    ${macroGrid(t, tg)}
    ${gsug ? goalSuggestionBox(gsug, 'food', t.cal) : ''}
    ${microStrip(t, tg)}
    ${weigh}
    ${tg.dayType || due.length ? `<div class="day-type">
      ${tg.dayType ? `<span class="tag dt-${tg.dayType}">${tg.dayType === 'train' ? 'Training day' : 'Rest day'}</span>
      <span class="muted small">${tg.dayType === 'train' && liftLine(k) ? `${liftLine(k).replace('Lift', 'lift')} · ` : ''}${tg.atFloor ? 'at the minimum' : `${tg.dayDelta > 0 ? '+' : ''}${fmt(tg.dayDelta)} kcal${tg.dayType === 'train' ? ' for lifting' : ''}`}</span>` : ''}
      ${due.length ? `<span class="due-now">${icon('bell', 14)} ${due.map((r) => esc(r.label)).join(' · ')}</span>` : ''}
    </div>` : ''}
  `, { ico: 'calendar', cls: 'today-main' })}
  ${nudges}

  ${win('Log Food', `
    ${btn('Snap a photo - AI logs it', 'ai-open', { cls: 'primary wide ai-cta', ico: 'camera', data: `data-meal="${mealForNow()}"` })}
    <div class="meal-btns">${MEALS.map((m) => `<button class="btn meal-btn ${m === mealForNow() ? 'now' : ''}" data-act="open-add" data-meal="${m}" ${m === mealForNow() ? `aria-label="${m} (next meal)"` : ''}><span>${m === mealForNow() ? '<i class="mb-dot" aria-hidden="true"></i>' : ''}${m}</span><small>${fmt(d.food.filter((e) => e.meal === m).reduce((a, e) => a + e.cal * e.qty, 0))} kcal</small></button>`).join('')}</div>
    ${sug.items.length ? `<div class="sub-head">Coach says: <span class="sug-why">${esc(sug.headline)}</span></div>
      ${sug.kind ? `<p class="muted small sug-kind">${esc(sug.kind)}:</p>` : ''}
      ${sugList(sug)}` : ''}
    ${timedBlock}
    ${left.cal < -300 && tg.dir < 0 ? '<p class="muted small">Over today. No stress - one day doesn\'t matter, the weekly average does.</p>' : ''}
    <div class="btn-row">${btn('Eating out? Fast food mode', 'ff-open', { ico: 'burger', cls: 'wide', data: `data-meal="${mealForNow()}"` })}</div>
  `, { ico: 'burger' })}

  ${win('Training', train, { ico: 'dumbbell' })}
  ${plan && !planTop ? plan : ''}
  ${week}
  ${quests}

  ${sleep ? win('Sleep', sleep, { ico: 'moon' }) : ''}
  ${lowNudge}

  <div class="btn-row center bottom-links">${btn('Weekly report', 'weekly', { ico: 'trophy' })}${btn('Reminders', 'nav', { ico: 'bell', data: 'data-to="#/reminders"' })}${btn('Gridlock', 'nav', { ico: 'blocks', data: 'data-to="#/play"' })}</div>
  `;
}

// Weekly quests: three goals, two of them build the next piece of the city
let questToast = 0;
function questCard() {
  const res = checkQuests();
  // a new piece is announced on the card itself (no dialog in the way); tapping it shows the piece
  if (res.built) { S.city.fresh = res.built.id; save(); }
  if ((res.built || res.newly.length) && Date.now() - questToast > 1500) {
    questToast = Date.now();
    setTimeout(() => {
      if (res.built) { buzz([14, 70, 14, 70, 30]); toast(`New city piece: ${res.built.name}`, 'trophy'); }
      else toast(`Quest done: ${res.newly[0]}`, 'trophy');
    }, 350);
  }
  const fresh = S.city.fresh && pieceById(S.city.fresh);
  const qs = weekQuests();
  const done = qs.filter((q) => q.done).length;
  const wkPiece = S.city.weeks[weekOfToday()];
  const next = nextPiece();
  const target = wkPiece && wkPiece !== 'done' ? pieceById(wkPiece) : next;
  const status = wkPiece ? (wkPiece === 'done' ? 'All pieces built - finish the rest for bragging rights.' : `Built this week: <b>${esc(target.name)}</b>. Finish the last one for bragging rights.`)
    : next ? `Finish ${NEED} to build: <b>${esc(next.name)}</b> <span class="muted">(${done}/${NEED})</span>` : 'Every piece is built.';
  return win('Weekly quests', `
    <ul class="quests">${qs.map((q) => `<li class="${q.done ? 'done' : ''}">
      <span class="q-ico">${icon(q.done ? 'check' : q.ico, 16)}</span>
      <span class="q-txt">${esc(q.text)}</span>
      <span class="q-n vt">${q.have}/${q.n}</span>
      ${bar(q.have, q.n, { cls: 'q-bar thin', label: q.text })}
    </li>`).join('')}</ul>
    ${fresh ? `<button class="q-new" data-act="piece-new" data-id="${fresh.id}">${pieceImg(fresh.id, 1)}<span><b>New piece built: ${esc(fresh.name)}</b> <span class="muted">Tap to see it</span></span><span aria-hidden="true">▸</span></button>` : ''}
    <button class="q-piece" data-act="city-pieces">
      ${target ? pieceImg(target.id, 1) : ''}
      <span>${status}<span class="muted small q-left"> · ${daysLeftText().replace(/ /g, '&nbsp;')}</span></span>
    </button>`, { ico: 'trophy', cls: 'quest-win' });
}
const weekOfToday = () => addDays(dayKey(), -((new Date().getDay() + 6) % 7));
function openPiece(id, fresh = false) {
  const p = pieceById(id);
  msgBox({
    title: fresh ? 'New city piece!' : p.name, ico: 'trophy',
    text: `<div class="qp-show">${pieceImg(id, 3)}</div><p><b>${esc(p.name)}</b> ${esc(p.where)}.</p>
      <p class="muted">${S.settings.theme === 'dusk' ? 'Look behind the windows - it\'s in your city now.' : 'Switch to the Dusk theme (Settings - Look) to see it in your city.'}</p>`,
  });
}

on({
  'piece-new': (el) => { delete S.city.fresh; save(); rerender(); openPiece(el.dataset.id, true); },
  'city-pieces': () => {
    const built = new Set(S.city.pieces);
    const nx = nextPiece();
    msgBox({
      title: 'Your city', ico: 'trophy',
      text: `<p>Each week, finish ${NEED} of your 3 quests to build the next piece. Quests reset every Monday.</p>
        <div class="qp-grid">${PIECES.map((p) => `<div class="qp-cell ${built.has(p.id) ? 'on' : ''}"><span class="qp-art">${built.has(p.id) ? pieceImg(p.id, 1.5) : nx && nx.id === p.id ? pieceImg(p.id, 1.5, 'qp-sil') : '<span class="qp-lock">?</span>'}</span><span class="qp-name">${built.has(p.id) ? esc(p.name) : nx && nx.id === p.id ? 'Next up' : 'Locked'}</span></div>`).join('')}</div>
        <p class="muted small">${built.size} of ${PIECES.length} built.</p>`,
    });
  },
  'ifthen-edit': async () => {
    const v = await msgBox({ title: 'Plan B', ico: 'dumbbell', stack: true,
      text: '<p>When does the short version kick in? Deciding ahead makes it easy to still lift on a bad day.</p>',
      buttons: BACKUP_IFS.map((x) => [`If ${esc(x)}`, x, x === (S.settings.backupIf || BACKUP_IFS[0]) ? 'primary' : '']) });
    if (typeof v === 'string' && v) { S.settings.backupIf = v; save(); rerender(); }
  },
  'streak-info': () => {
    const si = streakInfo();
    const used = si.frozen.length ? `<p>Freezes used in this streak: ${si.frozen.map((d) => esc(prettyDay(d, { abs: true }))).join(', ')}.</p>` : '';
    msgBox({
      title: 'Food streak', ico: 'flame',
      text: `<div class="sk-hero"><b>${si.n}</b><span>day${si.n === 1 ? '' : 's'} of food logged in a row</span></div>
        <div class="sk-fz">${icon('freeze', 20)} <b>${si.freezes} of ${FREEZE_MAX}</b>&nbsp;freezes</div>
        <p>Every ${FREEZE_EVERY} days you log food earns a freeze. Miss a day and one is used automatically, so the streak keeps going.</p>
        <p class="muted">${si.freezes >= FREEZE_MAX ? 'You have the most you can hold.' : `Next freeze in ${si.toNext} logged day${si.toNext === 1 ? '' : 's'}.`}</p>${used}`,
    });
  },
  't-weigh': () => {
    const v = document.getElementById('t-weigh').value;
    if (logWeight(dayKey(), v)) { toast(`Logged ${r1(Number(v))} lb`, 'scale'); rerender(); }
  },
  'hide-install': () => { S.settings.hideInstallUntil = Date.now() + 3 * 86400000; save(); rerender(); },
  'hide-sky': () => { S.settings.hideSkyUntil = Date.now() + 30 * 86400000; save(); rerender(); },
  'hide-backup': () => { S.settings.hideBackupUntil = Date.now() + 7 * 86400000; save(); rerender(); },
  'day-set': (el) => {
    liftToday(el.dataset.type === 'train');  // goes into the lift plan, so notifications follow too
    buzz(10);
    const t = targets(dayKey());
    toast(`${t.dayType === 'train' ? 'Training' : 'Rest'} day: ${fmt(t.cal)} kcal, ${t.c}g carbs`, t.dayType === 'train' ? 'dumbbell' : 'check');
    rerender();
  },
  'sug-add': (el) => {
    const f = getFood(el.dataset.fid);
    if (f) openFoodDetail(f, { date: dayKey(), meal: mealForNow() });
  },
});

export { openAddFood };

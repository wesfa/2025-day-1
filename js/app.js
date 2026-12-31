// App shell: router, taskbar, Start menu, service worker, timers.
import { S, save, activeWorkout, rawAtLoad, replaceState, enableMirror, totals, targets } from './store.js';
import { readMirror, snapshot } from './vault.js';
import { actions, on, setRerender, setNavigate, go, drawModals, closeAllModals, modalOpen, msgBox, toast, unlockAudio } from './ui.js';
import { icon } from './icons.js';
import { dayKey, clockNow, esc, fmt, longDate, isStandalone, buzz, HAPTIC, hapticsUsed, setHaptics } from './util.js';
import { isRelay } from './haptics.js';
import { renderToday } from './today.js';
import { renderFood, view as foodView } from './food.js';
import { renderGym, renderWorkout, tickWorkoutClock } from './gym.js';
import { renderRanks } from './ranks.js';
import { renderWeight, drawWeightChart, resetWeightView } from './weight.js';
import { renderSettings, renderReminders, applyTheme, openInstallHelp, APP_VERSION } from './settings.js';
import { renderWizard, setWizardDone } from './wizard.js';
import { syncPush, refreshNight } from './reminders.js';
import './report.js';
import { openAI } from './ai.js';
import { renderGame, mountGame } from './game.js';
import { renderSleep } from './sleep.js';
import { renderGrocery } from './grocery.js';
import { openFastFood } from './fastfood.js';
import { renderFocus, tickFocus } from './focus.js';
import { renderSounds, trayIcon, soundsOn } from './sounds.js';
import { withBusy, handoff } from './wait.js';
import { startCheer } from './cheer.js';
import { startSleepNudges } from './sleep.js';
import { renderWater } from './water.js';
import { renderFootball } from './football.js';
import { openRecap } from './recap.js';

const SCREENS = {
  today: { render: renderToday, title: 'Today' },
  food: { render: renderFood, title: 'Food' },
  gym: { render: renderGym, title: 'Gym' },
  ranks: { render: renderRanks, title: 'Ranks' },
  workout: { render: renderWorkout, title: 'Workout' },
  weight: { render: renderWeight, title: 'Weight', after: drawWeightChart },
  reminders: { render: renderReminders, title: 'Reminders' },
  settings: { render: renderSettings, title: 'Settings' },
  play: { render: renderGame, title: 'Gridlock', after: mountGame },
  sleep: { render: renderSleep, title: 'Sleep' },
  grocery: { render: renderGrocery, title: 'Grocery List' },
  focus: { render: renderFocus, title: 'Focus' },
  sounds: { render: renderSounds, title: 'Sleep Sounds' },
  water: { render: renderWater, title: 'Water' },
  football: { render: renderFootball, title: 'Football' },
};

const TASKS = [
  ['today', 'Today', 'calendar'],
  ['food', 'Food', 'burger'],
  ['gym', 'Gym', 'dumbbell'],
  ['ranks', 'Ranks', 'trophy'],
  ['weight', 'Weight', 'scale'],
];

const $app = document.getElementById('app');
const $task = document.getElementById('taskbar');
const $start = document.getElementById('startmenu');
let lastRoute = '';
let lastHash = location.hash;
let lastDay = dayKey();

function route() {
  const r = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
  return SCREENS[r] ? r : 'today';
}

// ---------- Glance: open to the city ----------
// Opening the app (or coming back after 30+ minutes away) shows just the sky and today's calories.
// One tap anywhere goes into the normal Today screen. Off switch: Control Panel > Look & sky.
const GLANCE_AWAY = 30 * 60 * 1000;
let hiddenAt = 0;
const wantGlance = () => S.setupDone && S.settings.glance !== false && route() === 'today' && !activeWorkout() && !modalOpen();
let glance = wantGlance();

// In the City scheme the numbers are lit windows on the face of the tall tower at the left: same pixel grid,
// same window colors as the art, so they look like part of the building (tools/skyline.py side_structure).
const FACADE = {   // the tower's wall and window colors at each time of day (from the art's painter)
  dawn: ['#170f1c', '#d0784a', '#f0a060', '#ffd7a0'], day: ['#2a3748', '#a9c0d6', '#dbe8f3', '#ffffff'],
  golden: ['#2a1f28', '#e0a070', '#ffc890', '#fff0c0'], dusk: ['#120a06', '#c8742a', '#f09a3a', '#ffd48a'],
  night: ['#07080d', '#e0943a', '#ffb54a', '#ffe2a0'],
};
const GLYPH = {
  0: '###/#.#/#.#/#.#/###', 1: '.#./##./.#./.#./###', 2: '###/..#/###/#../###', 3: '###/..#/###/..#/###', 4: '#.#/#.#/###/..#/..#',
  5: '###/#../###/..#/###', 6: '###/#../###/#.#/###', 7: '###/..#/..#/.#./.#.', 8: '###/#.#/###/#.#/###', 9: '###/#.#/###/..#/###',
  P: '##./#.#/##./#../#..', C: '.##/#../#../#../.##', F: '###/#../##./#../#..', K: '#.#/#.#/##./#.#/#.#', A: '.#./#.#/###/#.#/#.#',
  L: '#../#../#../#../###', '/': '..#/..#/.#./#../#..', ' ': '.../.../.../.../...',
};
function fillFacade(t, tg) {
  const cv = document.getElementById('city-facade');
  if (!cv || document.documentElement.dataset.theme !== 'dusk') return false;
  const g = cv.getContext('2d');
  const [wall, ...lit] = FACADE[document.documentElement.dataset.sky] || FACADE.night;
  const W = cv.width;
  g.clearRect(0, 0, W, cv.height);
  g.fillStyle = wall;
  g.fillRect(0, 0, W, cv.height);   // a quiet stretch of wall (the windows here go dark)
  // a light per font pixel, varied like the real windows (most warm, some brighter, a few hot)
  const shade = (x, y) => { const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1; return lit[h > 0.94 ? 2 : h > 0.62 ? 1 : 0]; };
  const text = (str, y, s) => {
    const chars = String(str).split('');
    const w = chars.reduce((a, ch) => a + (ch === ' ' ? 2 : 3) * s + s, -s);
    let x = Math.round((W - w) / 2);
    for (const ch of chars) {
      const rows = (GLYPH[ch] || GLYPH[' ']).split('/');
      const cw = ch === ' ' ? 2 : 3;
      rows.forEach((row, ry) => row.split('').forEach((c, rx) => {
        if (c !== '#') return;
        for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const px = x + rx * s + i; const py = y + ry * s + j; g.fillStyle = shade(px, py); g.fillRect(px, py, 1, 1); }
      }));
      x += cw * s + s;
    }
  };
  const r = (v) => String(Math.max(0, Math.round(v)));
  text(r(t.cal), 3, 2);                       // calories eaten, big
  text(`/${r(tg.cal)}`, 16, 1);               // of the goal
  text(`P${r(t.p)}`, 28, 2);                  // protein, carbs, fat
  text(`C${r(t.c)}`, 42, 2);
  text(`F${r(t.f)}`, 56, 2);
  cv.dataset.text = `${r(t.cal)} /${r(tg.cal)} P${r(t.p)} C${r(t.c)} F${r(t.f)}`;
  return true;
}

function renderGlance() {
  const k = dayKey();
  const t = totals(k);
  const tg = targets(k);
  const left = tg.cal - t.cal;
  const pct = Math.max(0, Math.min(100, (t.cal / (tg.cal || 1)) * 100));
  const h = new Date().getHours();
  const hello = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  document.body.classList.toggle('bb-on', fillFacade(t, tg));
  return `<button class="glance-view" data-act="glance-open" aria-label="Today: ${fmt(t.cal)} of ${fmt(tg.cal)} calories, ${fmt(t.p)} of ${tg.p} grams protein, ${fmt(t.c)} of ${tg.c} carbs, ${fmt(t.f)} of ${tg.f} fat. Tap to open.">
    <span class="gl-box">
      <span class="gl-hello">${hello}</span>
      <span class="gl-date">${esc(longDate(new Date()))}</span>
      <span class="gl-cal"><b class="vt">${fmt(t.cal)}</b><span class="gl-of">/ ${fmt(tg.cal)} kcal</span></span>
      <span class="gl-bar"><i style="width:${pct.toFixed(1)}%"></i></span>
      <span class="gl-left">${left >= 0 ? `${fmt(left)} left today` : `${fmt(-left)} over today`}</span>
      <span class="gl-macs">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([m, l]) => `
        <span class="gl-mac"><span class="gl-ml c-${m}">${l}</span><span class="gl-mv"><b>${fmt(t[m])}</b>/${fmt(tg[m])}g</span>
          <span class="gl-mbar"><i class="m-${m}" style="width:${Math.max(0, Math.min(100, (t[m] / (tg[m] || 1)) * 100)).toFixed(1)}%"></i></span></span>`).join('')}
      </span>
    </span>
    <span class="gl-tap">tap anywhere</span>
  </button>`;
}
on({
  'glance-open': () => {
    glance = false;
    document.body.classList.add('from-glance');
    setTimeout(() => document.body.classList.remove('from-glance'), 500);
    render();
  },
});

// The first screen takes the start-up skeleton's place with a quick wipe instead of a blink
let booted = false;
function bootHandoff() { if (booted) return; booted = true; handoff($app); }
let scrTimer = 0;
function render() {
  bootHandoff();
  if (!S.setupDone) {
    document.body.classList.add('in-wizard');
    $app.innerHTML = renderWizard();
    $task.innerHTML = '';
    return;
  }
  document.body.classList.remove('in-wizard');
  if (glance && route() !== 'today') glance = false;   // navigating anywhere else leaves the glance
  document.body.classList.toggle('glance', glance);
  if (!glance) document.body.classList.remove('bb-on');
  if (glance) {
    $app.innerHTML = renderGlance();
    renderTaskbar(route());
    window.scrollTo(0, 0);
    lastRoute = '';
    document.title = 'Macros';
    return;
  }
  const r = route();
  const sameRoute = r === lastRoute;
  const y = window.scrollY;
  const was = sameRoute ? tickSnap() : null;
  $app.innerHTML = SCREENS[r].render();
  if (was) tickRun(was);
  // a different screen draws its windows in (CSS #app.scr-in); a redraw of the same screen doesn't
  if (lastRoute && !sameRoute) {
    // between taskbar tabs it comes in from the side of the tab you picked; anything else, from the right
    const a = tabIndex(lastRoute), b = tabIndex(r);
    const back = a >= 0 && b >= 0 && b < a;
    $app.style.setProperty('--scr-dx', back ? '-12px' : '12px');
    $app.style.setProperty('--scr-clip', back ? 'inset(0 75% 0 0)' : 'inset(0 0 0 75%)');
    $app.style.setProperty('--scr-org', back ? 'right' : 'left');   // the cover slides off toward the side you came from
    $app.classList.toggle('scr-back', back);
    // the windows are brand-new elements, so their animation starts by itself - no forced layout to restart it
    $app.classList.add('scr-in');
    clearTimeout(scrTimer); scrTimer = setTimeout(() => $app.classList.remove('scr-in'), 400);
  }
  renderTaskbar(r);
  if (SCREENS[r].after) SCREENS[r].after();
  window.scrollTo(0, sameRoute ? y : 0);
  lastRoute = r;
  lastHash = location.hash;
  document.title = `${SCREENS[r].title} - Macros`;
  drawModals();
}
setRerender(render);
startCheer();   // cheers once a day when a log takes today's calories past the goal
startSleepNudges();   // one heads-up a day when caffeine is logged after the cut-off

// Numbers that change on a redraw (Eaten, Left, a meal's total, sets done) count to the new value in a few
// hard steps with a one-frame amber flash, instead of just jumping. Mark them with data-tk="name".
const tickTimers = new Set();
function tickSnap() {
  const m = new Map();
  for (const el of $app.querySelectorAll('[data-tk]')) m.set(el.dataset.tk, el.textContent);
  return m;
}
function tickRun(was) {
  for (const t of tickTimers) clearTimeout(t);
  tickTimers.clear();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const val = (t) => (/^-?[\d,]+$/.test(t.trim()) ? Number(t.replace(/,/g, '')) : NaN);
  for (const el of $app.querySelectorAll('[data-tk]')) {
    const old = was.get(el.dataset.tk);
    if (old == null || old === el.textContent) continue;
    const a = val(old), b = val(el.textContent), end = el.textContent, comma = /,/.test(old + end);
    el.classList.add('tk-hit');
    tickTimers.add(setTimeout(() => el.classList.remove('tk-hit'), 90));
    if (Number.isNaN(a) || Number.isNaN(b) || Math.abs(b - a) < 4) continue;   // a small change (sets 2 -> 3) lands at once; only the flash plays
    const show = (v) => { const r = Math.round(v); el.textContent = comma ? r.toLocaleString('en-US') : String(r); };
    show(a + (b - a) * 0.25);
    [0.5, 0.75].forEach((k, i) => tickTimers.add(setTimeout(() => show(a + (b - a) * k), 40 * (i + 1))));
    tickTimers.add(setTimeout(() => { el.textContent = end; }, 120));
  }
}

const tabIndex = (r) => TASKS.findIndex(([k]) => k === r || (k === 'gym' && r === 'workout'));
let tbIdx = -1;   // the tab the amber marker sat on last time, so it can step across to the new one
function renderTaskbar(r) {
  const act = activeWorkout();
  const gymRoute = act ? 'workout' : 'gym';
  const idx = tabIndex(r);
  const ind = idx < 0 ? '' : `<i class="tb-ind ${tbIdx >= 0 && tbIdx !== idx ? 'move' : ''}" style="--from:${tbIdx < 0 ? idx : tbIdx};--to:${idx}" aria-hidden="true"></i>`;
  tbIdx = idx;
  $task.innerHTML = `
    <button class="btn start-btn ${$start.classList.contains('open') ? 'on' : ''}" data-act="start">${icon(S.settings.theme === 'island' ? 'palm' : 'sun', 20)}<span>Start</span></button>
    <div class="tasks">
      ${TASKS.map(([k, l, ic]) => {
        const target = k === 'gym' ? gymRoute : k;
        const on = r === k || (k === 'gym' && r === 'workout');
        return `<button class="btn task ${on ? 'on' : ''} ${k === 'gym' && act ? 'live' : ''}" data-act="nav" data-to="#/${target}">${icon(ic, 20)}<span>${l}</span></button>`;
      }).join('')}${ind}
    </div>
    <button class="tray sunken" data-act="tray" aria-label="Clock"><span id="tray-snd">${trayIcon()}</span><span id="clock">${clockNow()}</span></button>`;
}

// ---------- Start menu ----------
function renderStart() {
  const item = (to, label, ic, act = 'nav') => `<button class="sm-item" data-act="${act}" ${to ? `data-to="${to}"` : ''}>${icon(ic, 24)}<span>${label}</span></button>`;
  $start.innerHTML = `
    <div class="sm-side"><span>MACROS<b>98</b></span></div>
    <div class="sm-items">
      ${item('#/football', 'Football', 'football')}
      ${item('#/focus', 'Focus & Weekend', 'hourglass')}
      ${item('', 'Weekly Report', 'trophy', 'sm-weekly')}
      ${item('', 'Monthly Recap', 'star', 'sm-recap')}
      ${item('#/sleep', 'Sleep', 'moon')}
      ${item('#/water', 'Water', 'drop')}
      ${item('#/sounds', 'Sleep Sounds', 'speaker')}
      ${item('#/grocery', 'Grocery List', 'cart')}
      ${item('', 'Fast Food Mode', 'burger', 'sm-ff')}
      ${item('#/reminders', 'Reminders', 'bell')}
      ${item('', 'Exercise Library', 'book', 'sm-lib')}
      ${item('', 'Plate Calculator', 'plate', 'sm-plates')}
      ${item('#/settings', 'Control Panel', 'gear')}
      ${item('#/play', 'Gridlock (game)', 'blocks')}
      <div class="sm-sep"></div>
      ${deferredInstall ? item('', 'Install App', 'phone', 'sm-install') : isStandalone() ? '' : item('', 'Add to Home Screen', 'phone', 'sm-howto')}
      ${item('', 'About', 'sun', 'sm-about')}
    </div>`;
}
let smTimer = 0;
function toggleStart(open) {
  const wasOpen = $start.classList.contains('open') && !$start.classList.contains('closing');
  const isOpen = open ?? !wasOpen;
  clearTimeout(smTimer);
  $start.classList.remove('closing'); document.body.classList.remove('sm-closing');
  if (isOpen) renderStart();
  if (!isOpen && wasOpen && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // it folds back down into the taskbar and the dim thins out, then it's gone
    $start.classList.add('closing'); document.body.classList.add('sm-closing');
    smTimer = setTimeout(() => { $start.classList.remove('open', 'closing'); document.body.classList.remove('sm-closing'); }, 90);
  } else $start.classList.toggle('open', isOpen);
  document.body.classList.toggle('sm-open', isOpen);   // dims the page behind the menu (tap it to close)
  const b = $task.querySelector('.start-btn');
  if (b) b.classList.toggle('on', isOpen);
}

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

on({
  start: () => toggleStart(),
  nav: (el) => go(el.dataset.to),
  'sm-lib': () => { toggleStart(false); actions['ex-library'](); },
  'sm-plates': (el) => { toggleStart(false); actions['plate-calc'](el); },
  'sm-howto': () => { toggleStart(false); openInstallHelp(); },
  'sm-weekly': () => { toggleStart(false); actions.weekly(); },
  'sm-recap': () => { toggleStart(false); openRecap(); },
  // tapping the clock while a focus block runs opens the timer
  // ...or the sleep sounds while they play
  tray: () => { if (S.focus && S.focus.active) go('#/focus'); else if (soundsOn()) go('#/sounds'); },
  'sm-ff': () => { toggleStart(false); openFastFood(); },
  'sm-ai': () => { toggleStart(false); openAI(); },
  'sm-install': async () => {
    toggleStart(false);
    if (!deferredInstall) { openInstallHelp(); return; }
    deferredInstall.prompt();
    await deferredInstall.userChoice.catch(() => {});
    deferredInstall = null;
  },
  'sm-about': () => {
    toggleStart(false);
    msgBox({ title: 'About Macros', ico: 'sun', text: `<p><b>MACROS 98</b> v${APP_VERSION}</p><p>Food, training and weight - all in one place.</p><p class="muted small">Food data: built-in list + Open Food Facts. Your data stays on this phone.</p>` });
  },
  // The button shows the check, then the download filling up file by file (the new version reports its progress)
  'check-update': () => withBusy('check-update', { label: 'Checking', to: 0.2, ms: 2000 }, async (c) => {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (!reg) { toast('Updates need the installed app', 'warn'); return; }
    await reg.update().catch(() => {});
    // A found update is still downloading here (installing); the updatefound listener below asks to restart once it's ready.
    if (reg.waiting) { c.done('Ready'); promptUpdate(reg); return; }
    const nw = reg.installing;
    if (!nw) { c.done('Up to date'); toast('You have the latest version'); return; }
    c.stage('Downloading', 0.95, 6000);
    updateJob = c;
    await new Promise((res) => {
      const fin = () => { if (nw.state !== 'installing') res(); };
      nw.addEventListener('statechange', fin);
      setTimeout(res, 90000);
      fin();
    });
    updateJob = null;
    if (reg.waiting || nw.state === 'installed' || nw.state === 'activated') c.done('Ready');
    else toast('The update didn\'t finish downloading - try again with better signal', 'warn');
  }),
});

// ---------- Global event delegation ----------
// No zooming. iPhone Safari ignores user-scalable=no in the viewport tag, so cancel its pinch gesture directly
// (and any two-finger scale that still gets through). Double-tap zoom is off via touch-action in the CSS.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) e.preventDefault(); }, { passive: false });

document.addEventListener('click', (e) => {
  unlockAudio();
  const el = e.target.closest('[data-act]');
  if (!el) {
    if ($start.classList.contains('open') && !e.target.closest('#startmenu')) toggleStart(false);
    return;
  }
  if (el.disabled) return;
  if ($start.classList.contains('open') && !el.closest('#startmenu') && el.dataset.act !== 'start') toggleStart(false);
  const fn = actions[el.dataset.act];
  if (fn) {
    if (!isRelay(e.target)) e.preventDefault();  // the iPhone tap relay needs its click left alone to tick (haptics.js)
    const before = hapticsUsed();
    fn(el, e);
    if (hapticsUsed() === before) { const k = hapticFor(el); if (k) buzz(HAPTIC[k]); }
  }
});

// Which presses get a little tick: main buttons, navigation, logging and confirmations - not every control.
const TICK_ACTS = new Set(['nav', 'start', 'open-add', 'sug-add', 'day-set', 'pick-food', 'quick-add', 'ai-open', 'start-tpl',
  'go-workout', 'diary-day', 'diary-today', 'scan-barcode', 'fav', 'rest-skip', 'rest-add', 'weekly', 'set-add', 'ex-menu', 'cp-cat',
  'rpe-set', 'rpe-ask', 'sl-bed', 'sl-up', 'sl-pick', 'sl-q', 'ff-open', 'ff-chain', 'ff-budget', 'gr-staples', 'gr-add']);
function hapticFor(el) {
  const act = el.dataset.act;
  if (el.classList.contains('danger')) return 'warn';
  if (el.closest('.modal-wrap') && el.dataset.v === 'true') return 'press';  // "Yes" in a confirm box
  if (el.classList.contains('primary')) return 'press';
  if (TICK_ACTS.has(act) || el.classList.contains('task') || el.classList.contains('sm-item') || el.classList.contains('tab') || el.classList.contains('meal-btn') || el.classList.contains('chk')) return 'tap';
  return null;
}
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el && actions[el.dataset.change]) actions[el.dataset.change](el, e);
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (el && actions[el.dataset.input]) actions[el.dataset.input](el, e);
});
// Select-all on focus makes editing numbers on a phone much faster
document.addEventListener('focusin', (e) => {
  const t = e.target;
  if (t.matches && t.matches('input[type="number"]') && t.value) setTimeout(() => { try { t.select(); } catch (err) { /* ignore */ } }, 0);
});
function routeChanged() {
  if (route() === 'weight' && lastRoute !== 'weight') resetWeightView();
  if (route() === 'food' && lastRoute !== 'food') foodView.date = dayKey();
}
setNavigate((hash) => {
  toggleStart(false);
  closeAllModals();
  if (location.hash !== hash) {
    try { history.pushState(null, '', hash); } catch (e) { lastHash = hash; location.hash = hash; }
  }
  routeChanged();
  render();
});
// Back button / swipe-back
function onHistory() {
  if (location.hash === lastHash) return;
  lastHash = location.hash;
  closeAllModals();
  routeChanged();
  render();
}
window.addEventListener('hashchange', onHistory);
window.addEventListener('popstate', onHistory);

// ---------- Timers ----------
// While a focus block runs, the taskbar clock shows its countdown (like a Win98 tray timer)
function tickTray() {
  const c = document.getElementById('clock');
  if (!c) return;
  const f = tickFocus();
  c.textContent = f || clockNow();
  c.parentElement.classList.toggle('focusing', !!f);
}
setInterval(() => {
  tickWorkoutClock();
  tickTray();
}, 1000);
setInterval(() => {
  tickTray();
  const k = dayKey();
  if (k !== lastDay) { lastDay = k; foodView.date = k; if (!modalOpen()) render(); }
}, 15000);

// ---------- Visibility: badge + reminder sync ----------
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    save(true);
    refreshNight({ keepalive: true }).catch(() => {});
    if (navigator.setAppBadge && S.setupDone) {
      const need = S.weights[dayKey()] == null ? 1 : 0;
      (need ? navigator.setAppBadge(need) : navigator.clearAppBadge()).catch(() => {});
    }
  } else {
    if (dayKey() !== lastDay) { lastDay = dayKey(); foodView.date = lastDay; }
    if (hiddenAt && Date.now() - hiddenAt > GLANCE_AWAY && wantGlance()) { glance = true; toggleStart(false); }
    if (!modalOpen()) render();
    syncPush().catch(() => {});
  }
});

// ---------- Service worker (offline + updates) ----------
// Reload only after the user accepts an update. (On the very first visit the new worker
// also takes control, and reloading then would throw people out of the setup wizard.)
let reloadOnControllerChange = false;
let updateJob = null;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data;
    if (d && d.type === 'sw-progress' && updateJob && d.total) updateJob.set('Downloading', d.done / d.total, Math.min(1, (d.done + 8) / d.total));
  });
  try { navigator.serviceWorker.startMessages(); } catch (e) { /* older browsers start on their own */ }
}
function promptUpdate(reg) {
  msgBox({
    title: 'Update available', ico: 'floppy',
    text: '<p>A new version of Macros is ready.</p><p class="muted small">Your data is safe - it stays on your phone.</p>',
    buttons: [['Restart now', true], ['Later', false]],
  }).then((yes) => {
    if (yes && reg.waiting) { reloadOnControllerChange = true; reg.waiting.postMessage('skip-waiting'); }
  });
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) promptUpdate(reg);
        });
      });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch((e) => console.warn('SW failed', e));
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!reloadOnControllerChange) return;
      reloadOnControllerChange = false;
      location.reload();
    });
  });
}

// ---------- Boot ----------
setWizardDone((finished) => {
  if (finished) {
    go('#/today');
    if (finished === 'restored') return;
    if (!isStandalone()) setTimeout(openInstallHelp, 400);
    else toast('Let\'s go!', 'palm');
    return;
  }
  render();
  window.scrollTo(0, 0);
});

// ---------- Data safety (runs once at startup) ----------
// 1. If the IndexedDB mirror holds newer data than localStorage (or localStorage came back empty
//    or unreadable), restore from the mirror.
// 2. Take a restore point before each app update and once a day.
// 3. Switch the mirror on so every save is written to both places.
async function protectData() {
  let recovered = false;
  try {
    const m = await readMirror();
    if (m) {
      const copy = JSON.parse(m);
      const newer = (copy.savedAt || 0) > (S.savedAt || 0);
      if (copy.setupDone && (!rawAtLoad || newer)) { replaceState(copy); recovered = true; }
    }
  } catch (e) {
    console.warn('mirror check failed', e);
  }
  enableMirror();
  const before = rawAtLoad;
  if (before && S.settings.lastVersion !== APP_VERSION) {
    await snapshot(`Before update to v${APP_VERSION}`, before);
    S.settings.lastSnapDay = dayKey();
  } else if (before && S.settings.lastSnapDay !== dayKey()) {
    await snapshot('Start of day', before);
    S.settings.lastSnapDay = dayKey();
  }
  S.settings.lastVersion = APP_VERSION;
  save(true);
  if (recovered) {
    render();
    toast('Recovered your data from the backup copy', 'floppy');
  }
}

applyTheme();
setHaptics(S.settings.haptics);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
render();
protectData().finally(() => syncPush().catch(() => {}));

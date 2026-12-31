// Settings, profile, targets, reminders + notifications, backup, install help.
import { burnEstimate } from './weight.js';
import { S, save, targets, daySplit, currentWeight, replaceState, resetState, DEFAULT_REMINDERS, mergeInto, normalize, summarize } from './store.js';
import { listSnapshots } from './vault.js';
import { calcTargets, microTargets, PHASES } from './calc.js';
import { busyOn, planFor, dateRule, blockKind, importSchedule, DATE_KINDS, buildICS, newTopic, syncPush, sendTest, untilText, remTime } from './reminders.js';
import { dayKey, addDays, parseDay, prettyDay, shortDate, esc, r0, r1, num, uid, fmtTime, DOW, saveFile, isIOS, isAndroid, isStandalone, toMin, buzz, HAPTIC, setHaptics } from './util.js';
import { win, group, btn, field, numInput, select, dayPicker, on, openModal, closeModal, closeAllModals, rerender, drawModals, toast, confirmBox, msgBox, promptBox, formData, tune } from './ui.js';
import { PR_SONGS, prSong } from './cheer.js';
import { icon } from './icons.js';
import { withBusy, skRows, skLabel, handoff } from './wait.js';
import { resetProgram } from './gym.js';
import { dbSet } from './plates.js';
import { openLiftPlan } from './lift.js';
import { aiSettingsGroup } from './ai.js';
import { setSkyActive, skyState, skyLabel, skySettings, refreshWeather, useMyLocation, searchPlaces, setLocation, forgetLocation, getPreview, setPreview, TIME_PREVIEWS, WEATHER_PREVIEWS, SEASON_PREVIEWS, WEATHER_LABEL } from './sky.js';

// "5.5 lb handle · 5, 2.5, 1.5 lb plates · coach on"
function dbSummary() {
  const d = dbSet(S.settings);
  const t = (v) => String(Math.round(v * 100) / 100);
  return `${t(d.w)} lb handle · ${d.plates.map(t).join(', ')} lb plates${d.max ? ` · up to ${t(d.max)} lb` : ''}${d.coach ? ' · coach uses it' : ''}`;
}

const fmtN = (n) => Math.round(n || 0).toLocaleString('en-US');

export const APP_VERSION = '1.66.0';

export const THEMES = {
  dusk: 'City (live sky)',
  meadow: 'Meadow',
  island: 'Island',
  classic: 'Classic Teal',
  slate: 'Slate',
  storm: 'Rainy Day',
  maroon: 'Gameday Maroon',
  night: 'High Contrast Night',
};

export function applyTheme() {
  document.documentElement.dataset.theme = THEMES[S.settings.theme] ? S.settings.theme : 'dusk';
  const meta = document.querySelector('meta[name="theme-color"]');
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--desk').trim();
  if (meta && bg) meta.setAttribute('content', bg);
  setSkyActive(document.documentElement.dataset.theme === 'dusk');  // the City scheme follows the real sky
}

// Control Panel categories: only one set of settings on screen at a time (remembered while the app is open).
// #/settings?c=look (etc.) opens a category directly.
const CP_CATS = [['me', 'Profile', 'scale'], ['targets', 'Targets', 'trophy'], ['look', 'Look & sky', 'sun'],
  ['ai', 'AI scanner', 'camera'], ['data', 'Backup', 'floppy'], ['more', 'More', 'gear']];
const CP_KEY = 'macros:cp-cat';
function cpCategory() {
  const q = new URLSearchParams((location.hash.split('?')[1]) || '').get('c');
  let c = q;
  if (!c) { try { c = sessionStorage.getItem(CP_KEY); } catch (e) { /* ignore */ } }
  return CP_CATS.some(([k]) => k === c) ? c : 'me';
}

// The City scheme's wallpaper follows the real sun and weather; this group sets where "here" is.
function liveSkyGroup() {
  const st = skyState();
  const loc = S.settings.loc;
  const sk = skySettings();
  const pv = getPreview();
  const tm = (ms) => { const d = new Date(ms); return fmtTime(`${d.getHours()}:${d.getMinutes()}`); };
  const wx = st.real ? `${WEATHER_LABEL[st.real.kind]}${st.temp != null ? `, ${Math.round(st.temp)}°F` : ''}` : loc && sk.weather !== false ? 'weather loading...' : 'weather off';
  return `
    ${S.settings.theme === 'dusk' ? '' : '<p class="muted small">This is for the <b>City (live sky)</b> color scheme above.</p>'}
    <div class="sky-now panel">
      <b>${esc(skyLabel(st))}</b>${st.preview ? ' <span class="tag">preview</span>' : ''} <span class="muted">· ${esc(wx)}</span>
      <div class="muted small">Sunrise ${tm(st.sun.rise)} · Sunset ${tm(st.sun.set)}${st.sun.src === 'guess' ? ' (a guess from your time zone)' : ''}</div>
    </div>
    <p class="small">${loc ? `Location: <b>${esc(loc.name || 'your location')}</b> <span class="muted">(rounded to about 10 km)</span>` : 'No location yet, so the weather is off and sunrise and sunset are guessed.'}</p>
    <div class="btn-row">${btn('Use my location', 'sky-gps', { ico: 'sun' })}${btn('Find my town', 'sky-find', { ico: 'blocks' })}${loc ? btn('Forget', 'sky-forget') : ''}</div>
    <label class="check"><input type="checkbox" data-change="sky-weather" ${sk.weather !== false ? 'checked' : ''}><span>Show the live weather (clouds, rain, snow, fog, storms)</span></label>
    <div class="grid2">
      ${field('Preview time', select('skyTime', TIME_PREVIEWS, pv.time, { data: 'data-change="sky-preview"' }))}
      ${field('Preview weather', select('skyWeather', WEATHER_PREVIEWS, pv.weather, { data: 'data-change="sky-preview"' }))}
      ${field('Preview season', select('skySeason', SEASON_PREVIEWS, pv.season || '', { data: 'data-change="sky-preview"' }))}
    </div>
    <p class="muted small">Previews go back to live when you close the app. Weather comes from Open-Meteo (free, no account). Only your location, rounded to about 10 km, is sent - nothing about your food, weight or workouts.</p>`;
}

const heightOpts = () => {
  const out = [];
  for (let i = 60; i <= 84; i++) out.push([i, `${Math.floor(i / 12)}' ${i % 12}"`]);
  return out;
};

// ================= Settings / Control Panel =================
export function renderSettings() {
  const p = S.profile;
  const tg = targets();
  const auto = S.targets.auto;
  const calc = calcTargets(p, currentWeight());
  const lastB = S.settings.lastBackup;
  const backupAge = lastB ? Math.floor((Date.now() - lastB) / 86400000) : null;

  const cat = cpCategory();
  const show = (c, html) => (c === cat ? html : '');
  return win('Control Panel', `
    <div class="cp-cats" role="tablist">${CP_CATS.map(([k, l, ic]) => `<button class="btn cp-cat ${k === cat ? 'on' : ''}" role="tab" aria-selected="${k === cat}" data-act="cp-cat" data-c="${k}">${icon(ic, 16)}<span>${l}</span></button>`).join('')}</div>
    ${show('me', group('Profile', `
      <form id="prof" onsubmit="return false">
        <div class="grid2">
          ${field('Position', select('position', [['DE', 'DE'], ['DT', 'DT'], ['DE/DT', 'DE / DT'], ['NT', 'Nose tackle']], p.position))}
          ${field('Age', numInput('age', p.age, { step: 1 }))}
          ${field('Height', select('heightIn', heightOpts(), p.heightIn))}
          ${field('Start weight (lb)', numInput('startWeight', p.startWeight))}
          ${field('Goal weight (lb)', numInput('goalWeight', p.goalWeight))}
          ${field('Pace (lb/week)', select('rate', [[0.25, '0.25 (lean)'], [0.5, '0.5 (best)'], [0.75, '0.75'], [1, '1.0 (fast)']], p.rate))}
          ${field('Sex', select('sex', [['m', 'Male'], ['f', 'Female']], p.sex))}
          ${field('Training phase', select('phase', Object.entries(PHASES).map(([k, v]) => [k, v.short]), p.phase))}
        </div>
        <p class="muted small">Sex, age, height and weight set your calorie math. Phase: ${esc((PHASES[p.phase] || PHASES.off).label)}.</p>
        <div class="btn-row">${btn('Save profile', 'prof-save', { cls: 'primary grow', type: 'submit' })}</div>
      </form>`))}

    ${show('targets', group('Daily targets', `
      <p class="small">Average day:</p>
      <div class="target-grid">
        <div class="stat sunken"><span>Calories</span><b class="vt">${tg.avgCal}</b></div>
        <div class="stat sunken"><span class="c-p">Protein</span><b class="vt c-p">${tg.p}g</b></div>
        <div class="stat sunken"><span class="c-c">Carbs</span><b class="vt c-c">${tg.avgC}g</b></div>
        <div class="stat sunken"><span class="c-f">Fat</span><b class="vt c-f">${tg.f}g</b></div>
        <div class="stat sunken"><span class="c-fib">Fiber</span><b class="vt">${tg.fib}g</b></div>
        <div class="stat sunken"><span>Sodium (max)</span><b class="vt">${fmtN(tg.na - tg.naExtra)}mg</b></div>
        <div class="stat sunken"><span>Potassium</span><b class="vt">${fmtN(tg.pot)}mg</b></div>
      </div>
      <p class="muted small">How it's figured: maintenance about ${calc.maintenance} kcal (${esc((PHASES[p.phase] || PHASES.off).label.toLowerCase())}) ${calc.delta >= 0 ? '+' : '-'} ${Math.abs(calc.delta)} to ${calc.dir > 0 ? 'gain' : calc.dir < 0 ? 'lose' : 'hold'} ${p.rate} lb/week. ${(() => { const b = burnEstimate(); return b ? `Measured from your log and weight trend, you actually burn about ${b.burn.toLocaleString('en-US')} - the calorie suggestion uses that. ` : ''; })()}Protein ~1g per lb, fat 25%, the rest carbs - linemen need carbs to fuel training. Fiber and potassium are daily goals for your age; sodium is a max, raised by 1,000mg on training days to replace sweat. Auto mode updates as your weight changes.</p>
      ${auto && Number(S.targets.adj) ? `<p class="ok-line">${icon('scale', 16)} Calories ${S.targets.adj > 0 ? '+' : ''}${fmtN(S.targets.adj)} from your weight trend. ${btn('Undo', 't-adj-undo', { cls: 'chip' })}</p>` : ''}
      <label class="check"><input type="checkbox" data-change="t-auto" ${auto ? 'checked' : ''}><span>Auto-calculate (recommended)</span></label>
      ${auto ? '' : `<form id="tg" onsubmit="return false"><div class="grid2">
        ${field('Calories', numInput('cal', S.targets.cal))}${field('Protein g', numInput('p', S.targets.p))}
        ${field('Carbs g', numInput('c', S.targets.c))}${field('Fat g', numInput('f', S.targets.f))}
        ${field('Fiber g', numInput('fib', S.targets.fib ?? tg.fib))}${field('Sodium max mg', numInput('na', S.targets.na ?? (tg.na - tg.naExtra)))}
        ${field('Potassium mg', numInput('pot', S.targets.pot ?? tg.pot))}</div>
        <div class="btn-row">${btn('Save targets', 't-save', { cls: 'primary grow', type: 'submit' })}</div></form>`}
      <p class="muted small">Coach or nutritionist gave you numbers? Turn off auto and type them in.</p>`))}

    ${show('targets', group('Training days vs rest days', (() => {
      const sp = daySplit(tg.avgCal);
      const days = S.settings.liftDays || [];
      return `
      <label class="check"><input type="checkbox" data-change="set-daytargets" ${S.settings.dayTargets ? 'checked' : ''}><span>Eat more on training days, less on rest days</span></label>
      ${field('My lift days', dayPicker('liftDays', days).replace(/name="liftDays"/g, 'name="liftDays" data-change="set-liftdays"'))}
      ${sp ? `<div class="split-grid">
          <div class="stat sunken"><span>Training day (${sp.days}/wk)</span><b class="vt">${tg.avgCal + sp.up}</b><small>+${sp.up} kcal · ${tg.avgC + Math.round(sp.up / 4 / 5) * 5}g carbs</small></div>
          <div class="stat sunken"><span>Rest day (${7 - sp.days}/wk)</span><b class="vt">${tg.avgCal - sp.down}</b><small>-${sp.down} kcal · ${Math.max(0, tg.avgC - Math.round(sp.down / 4 / 5) * 5)}g carbs</small></div>
        </div>
        <p class="muted small">Same weekly total as eating the average every day - just moved toward the days you train. The extra is carbs to fuel the session; protein and fat stay the same. Finishing a workout makes that day a training day automatically. Lift times and one-off changes (a Saturday lift, a skipped day) are in Gym → Lift plan, and you can switch today on Today.</p>`
      : `<p class="muted small">${S.settings.dayTargets ? 'Pick at least one (and not all seven) training days to split targets.' : 'Off: every day uses the average target.'}</p>`}`;
    })()))}

    ${show('ai', aiSettingsGroup())}

    ${show('more', group('Training', `
      <label class="check"><input type="checkbox" data-change="set-coach" ${S.settings.coach !== false ? 'checked' : ''}><span>Auto weight &amp; reps: the app picks each set from how hard the last one felt (RPE)</span></label>
      <div class="row static set-db"><span class="row-main"><span class="row-name">My dumbbell set</span><span class="row-sub">${esc(dbSummary())}</span></span>${btn('Edit', 'db-set-edit')}</div>
      ${field('Training for', select('trainGoal', [['muscle', 'Muscle gain · 6-15 reps'], ['strength', 'Strength · program reps']], S.settings.trainGoal || 'muscle', { data: 'data-change="set-goal"' }))}
      <p class="muted small">Explosive lifts (cleans, jumps, push press) always keep the program's reps at RPE 7 so they stay fast.</p>`))}

    ${show('more', group('Reminders', `<p>Weigh-in, meal, and gym reminders that skip school and work hours.</p>${btn('Open Reminders', 'nav', { data: 'data-to="#/reminders"', ico: 'bell', cls: 'wide' })}`))}

    ${show('look', group('Appearance', `
      ${field('Color scheme', select('theme', Object.entries(THEMES), S.settings.theme, { data: 'data-change="theme"' }))}
      <label class="check"><input type="checkbox" data-change="set-glance" ${S.settings.glance !== false ? 'checked' : ''}><span>Open to the city view (just today's calories - tap to go in)</span></label>
      <label class="check"><input type="checkbox" data-change="set-haptics" ${S.settings.haptics !== false ? 'checked' : ''}><span>Little vibrations on important taps</span></label>
      <p class="muted small check-note">On iPhone this needs iOS 18 or newer.</p>
      <label class="check"><input type="checkbox" data-change="set-cheer" ${S.settings.cheer !== false ? 'checked' : ''}><span>Celebrate wins: finishing a workout, hitting your calories</span></label>
      <label class="check sub"><input type="checkbox" data-change="set-cheersound" ${S.settings.cheerSound !== false ? 'checked' : ''} ${S.settings.cheer === false ? 'disabled' : ''}><span>With a little sound</span></label>
      <div class="pr-song">${field('PR song', select('prSong', PR_SONGS.map(([k, l]) => [k, l]), S.settings.prSong || 'fanfare', { data: 'data-change="set-prsong"' }))}${btn('Play', 'prsong-play', { ico: 'play', data: 'aria-label="Play the PR song"' })}</div>
      <label class="check"><input type="checkbox" data-change="set-sound" ${S.settings.sound ? 'checked' : ''}><span>Beep when rest timer ends</span></label>
      <label class="check"><input type="checkbox" data-change="set-restauto" ${S.settings.restAuto ? 'checked' : ''}><span>Start rest timer when I check off a set</span></label>`))}

    ${show('look', group('Live sky', liveSkyGroup()))}

    ${show('data', group('Backup', `
      <p class="muted small">Your data lives only on this phone. Export a backup now and then (save it to Files / Drive) so you never lose your history.${backupAge != null ? ` Last backup: ${backupAge === 0 ? 'today' : backupAge + ' days ago'}.` : ' No backup yet.'}</p>
      <div class="btn-row">${btn('Export backup', 'backup-export', { ico: 'floppy' })}${btn('Import backup', 'backup-import')}</div>
      <input type="file" id="backup-file" accept=".json,application/json,text/plain" hidden data-change="backup-file">
      <p class="muted small">Importing a backup adds back anything missing - it won't delete what's on the phone now.</p>
      <div class="btn-row">${btn('Restore points', 'snap-list', { ico: 'hourglass' })}</div>
      <p class="muted small">Macros also saves a restore point every day and before every update, right on this phone.</p>`))}

    ${show('more', group('Program', `<p class="muted small">Restore the default DE/DT 4-day program (your workout history is kept).</p>${btn('Reset program to default', 'reset-program', { cls: 'wide' })}`))}

    ${show('more', group('App', `
      <p>MACROS v${APP_VERSION}${isStandalone() ? ' · installed' : ''}</p>
      <div class="btn-row">${btn('Add to Home Screen', 'install-help', { ico: 'phone' })}${btn('Check for update', 'check-update')}</div>
      <div class="btn-row">${btn('Erase all data', 'reset-all', { cls: 'danger' })}</div>
      <p class="muted small">Calorie and macro targets are estimates for healthy athletes. If you're under 18, loop in your coach, athletic trainer, or doctor before big weight changes.</p>`))}
  `, { ico: 'gear', cls: 'cp' });
}

on({
  'prof-save': () => {
    const v = formData(document.getElementById('prof'));
    Object.assign(S.profile, {
      name: '', position: v.position, age: num(v.age, 17), heightIn: num(v.heightIn, 72),
      startWeight: num(v.startWeight, S.profile.startWeight), goalWeight: num(v.goalWeight, S.profile.goalWeight),
      rate: num(v.rate, 0.5), sex: v.sex, phase: v.phase,
    });
    save(); toast('Profile saved - targets updated'); rerender();
  },
  't-adj-undo': () => { S.targets.adj = 0; S.targets.adjAt = 0; save(); toast('Back to the calculated goal', 'check'); rerender(); },
  't-auto': (el) => {
    S.targets.auto = el.checked;
    if (!el.checked) {
      const t = calcTargets(S.profile, currentWeight());
      const mt = microTargets(S.profile, false);
      Object.assign(S.targets, { cal: t.cal, p: t.p, c: t.c, f: t.f, fib: mt.fib, na: mt.na, pot: mt.pot });
    }
    save(); rerender();
  },
  't-save': () => {
    const v = formData(document.getElementById('tg'));
    Object.assign(S.targets, { cal: num(v.cal), p: num(v.p), c: num(v.c), f: num(v.f), fib: num(v.fib), na: num(v.na), pot: num(v.pot) });
    save(); toast('Targets saved'); rerender();
  },
  theme: (el) => { S.settings.theme = el.value; save(); applyTheme(); rerender(); },
  'cp-cat': (el) => {
    try { sessionStorage.setItem(CP_KEY, el.dataset.c); } catch (e) { /* ignore */ }
    if (location.hash.includes('?')) history.replaceState(null, '', '#/settings');
    rerender(); window.scrollTo(0, 0);
  },
  'set-sound': (el) => { S.settings.sound = el.checked; save(); },
  'set-cheer': (el) => { S.settings.cheer = el.checked; save(); rerender(); },
  'set-cheersound': (el) => { S.settings.cheerSound = el.checked; save(); },
  'set-prsong': (el) => { S.settings.prSong = el.value; save(); tune(prSong()); },
  'prsong-play': () => tune(prSong()),
  'set-glance': (el) => { S.settings.glance = el.checked; save(); },
  'set-haptics': (el) => { S.settings.haptics = el.checked; save(); setHaptics(el.checked); if (el.checked) buzz(HAPTIC.success); },
  'set-daytargets': (el) => { S.settings.dayTargets = el.checked; save(); rerender(); },
  'set-liftdays': () => {
    S.settings.liftDays = [...document.querySelectorAll('input[name="liftDays"]:checked')].map((x) => Number(x.value)).sort();
    // the lift plan's usual week follows (new days get your usual lift time; times are set in Gym > Lift plan)
    const wk = S.lift.week;
    const t0 = Object.values(wk).find(Boolean) || '15:45';
    for (const d of Object.keys(wk)) if (!S.settings.liftDays.includes(Number(d))) delete wk[d];
    for (const d of S.settings.liftDays) if (!wk[d]) wk[d] = t0;
    // the Lift day reminder follows these days
    const gym = S.reminders.find((r) => r.id === 'gym');
    if (gym && S.settings.liftDays.length) { gym.days = [...S.settings.liftDays]; schedChanged(); }
    save(); rerender();
  },
  'set-restauto': (el) => { S.settings.restAuto = el.checked; save(); },
  'set-coach': (el) => { S.settings.coach = el.checked; save(); },
  'set-goal': (el) => { S.settings.trainGoal = el.value === 'strength' ? 'strength' : 'muscle'; save(); },
  'sky-gps': () => withBusy('sky-gps', { label: 'Finding you', to: 0.6, ms: 4000 }, async (c) => {
    try {
      await useMyLocation(() => c.stage('Getting weather', 0.95, 1500));
      c.done('Found you');
      toast('Live sky set to where you are', 'sun');
    } catch (e) {
      c.end();
      msgBox({ title: 'Location', text: `<p>${esc(e.message)}</p>` });
    }
    rerender();
  }),
  'sky-find': async () => {
    const q = await promptBox({ title: 'Find my town', label: 'Town or city', placeholder: 'Town name' });
    if (!q || !q.trim()) return;
    let list;
    try { list = await withBusy('sky-find', { label: 'Searching', ms: 1500 }, () => searchPlaces(q.trim())); } catch (e) {
      msgBox({ title: 'Find my town', text: '<p>Couldn\'t search right now. Check your connection and try again.</p>' });
      return;
    }
    if (!list) return;
    if (!list.length) { msgBox({ title: 'Find my town', text: `<p>No places found for "${esc(q.trim())}". Try just the town name.</p>` }); return; }
    const pick = await msgBox({ title: 'Which one?', ico: 'sun', text: '<p>Pick your town:</p>', buttons: [...list.slice(0, 4).map((p, i) => [esc(p.name), String(i)]), ['Cancel', false]] });
    if (pick === false || pick == null || !list[Number(pick)]) return;
    const p = list[Number(pick)];
    await withBusy('sky-find', { label: 'Getting weather', ms: 1500 }, async (c) => { await setLocation(p.lat, p.lon, p.name, 'search').catch(() => {}); c.done('Set'); });
    toast(`Live sky: ${p.name}`, 'sun');
    rerender();
  },
  'sky-forget': () => { forgetLocation(); toast('Location forgotten'); rerender(); },
  'sky-weather': (el) => { skySettings().weather = el.checked; save(true); refreshWeather(true).finally(() => { setSkyActive(S.settings.theme === 'dusk'); rerender(); }); },
  'sky-preview': () => {
    setPreview({ time: document.querySelector('select[name="skyTime"]').value, weather: document.querySelector('select[name="skyWeather"]').value, season: document.querySelector('select[name="skySeason"]').value });
    rerender();
  },
  'backup-export': async () => {
    // packing a big log (photos and all) can take a moment: the button says so, then the share sheet opens
    const json = await withBusy('backup-export', { label: 'Packing', ms: 900 }, async () => {
      await new Promise((r) => setTimeout(r, 40));   // let the button show it's working first
      S.settings.lastBackup = Date.now(); save(true);
      return JSON.stringify(S, null, 1);
    });
    if (!json) return;
    const ok = await saveFile(`macros-backup-${dayKey()}.json`, json);
    const sm = summarize(S);
    if (ok) toast(`Backup saved: ${sm.food} food entries, ${sm.weights} weigh-ins`, 'floppy');
    rerender();
  },
  'backup-import': () => document.getElementById('backup-file').click(),
  'backup-file': async (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    try {
      const read = await withBusy('backup-import', { label: 'Reading', ms: 1000 }, async () => {
        const d = JSON.parse(await file.text());
        if (!d || !d.profile || !d.days) throw new Error('not a backup');
        return { data: d, sm: summarize(d) };
      });
      if (!read) return;
      const { data, sm } = read;
      const choice = await msgBox({
        title: 'Import backup', ico: 'floppy',
        text: `<p>This backup has <b>${sm.food}</b> food entries${sm.lastFoodDay ? ` (latest ${esc(prettyDay(sm.lastFoodDay))})` : ''}, <b>${sm.weights}</b> weigh-ins and <b>${sm.workouts}</b> workouts.</p>
          <p><b>Merge</b> adds anything missing and keeps everything already on this phone. <b>Replace</b> wipes this phone and uses only the backup.</p>`,
        buttons: [['Merge', 'merge'], ['Replace', 'replace'], ['Cancel', false]],
      });
      if (choice === 'merge') {
        const n = mergeInto(S, normalize(data));
        save(true); rerender();
        msgBox({ title: 'Backup merged', ico: 'check', text: `<p>Added ${n.food} food entries, ${n.weights} weigh-ins and ${n.workouts} workouts. Nothing on this phone was removed.</p>` });
      } else if (choice === 'replace') {
        if (!(await confirmBox('Wipe this phone and use only the backup? Anything logged after the backup was made will be lost.', 'Replace everything', 'Replace'))) return;
        replaceState(data);
        toast('Backup restored', 'floppy');
        location.reload();
      }
    } catch (e) {
      msgBox({ title: 'Import failed', text: 'That file isn\'t a Macros backup.' });
    }
    el.value = '';
  },
  'reset-program': async () => {
    if (!(await confirmBox('Replace your program days with the default DE/DT program?'))) return;
    resetProgram(); toast('Program reset'); rerender();
  },
  'reset-all': async () => {
    if (!(await confirmBox('Erase ALL food logs, weigh-ins, workouts and progress photos on this phone? This cannot be undone. Export a backup first!', 'Erase all data', 'Erase'))) return;
    if (!(await confirmBox('Last chance. Really erase everything?', 'Erase all data', 'Erase'))) return;
    resetState();
    try { indexedDB.deleteDatabase('macros-photos'); } catch (e) { /* no photos */ }   // progress photos go too
    location.hash = '#/today'; location.reload();
  },
  'install-help': () => openInstallHelp(),
  'snap-list': () => openSnapshots(),
  'snap-merge': async (el) => {
    const snap = snapCache.find((x) => x.key === el.dataset.key);
    if (!snap) return;
    const n = mergeInto(S, normalize(snap.json));
    save(true); closeModal(); rerender();
    msgBox({ title: 'Restore point added back', ico: 'check', text: `<p>Added back ${n.food} food entries, ${n.weights} weigh-ins and ${n.workouts} workouts. Nothing on this phone was removed.</p>` });
  },
});

// Sync now: the button fills as each reminder goes out
function queueAlerts(first) {
  return withBusy('ntfy-sync', { label: 'Queuing', ms: 2500 }, async (c) => {
    try {
      const r = await syncPush({ force: true, onProgress: (d, t) => { if (t) c.set('Queuing', d / t, (d + 1) / t); } });
      c.done(r.queued ? `Queued ${r.queued}` : 'Up to date');
      toast(first ? `Queued ${r.queued} reminders` : r.queued ? `Queued ${r.queued} new reminders` : 'Already up to date', 'bell');
    } catch (e) { ntfyProblem(e, e.queued ? `Queued ${e.queued}, then it stopped.` : ''); }
  });
}
// Say what went wrong in a box you can read, not a two-second toast
function ntfyProblem(e, lead = '') {
  const title = { offline: 'Can\'t reach ntfy.sh', limit: 'ntfy.sh is rate-limiting', refused: 'Topic refused', server: 'ntfy.sh is down' }[e.kind] || 'Alert not sent';
  msgBox({ title, ico: 'warn', text: `${lead ? `<p>${esc(lead)}</p>` : ''}<p>${esc(e.message || String(e))}</p>` });
}

// ================= Restore points =================
// The window opens right away with skeleton rows; the saved copies fill in when they've been read
let snapCache = [];
let snapRows = null;
async function openSnapshots() {
  snapRows = null;
  openModal(renderSnapshots);
  try { snapCache = await listSnapshots(); } catch (e) { snapCache = []; }
  snapRows = snapHtml();
  drawModals();
  handoff(document.getElementById('snap-list'));
}
function snapHtml() {
  const fmtAt = (at) => { const d = new Date(at); return `${prettyDay(dayKey(d))} ${fmtTime(`${d.getHours()}:${d.getMinutes()}`)}`; };
  const rows = snapCache.map((s) => {
    let sm = null;
    try { sm = summarize(JSON.parse(s.json)); } catch (e) { /* unreadable */ }
    return `<div class="row static"><span class="row-main"><span class="row-name">${esc(s.label)}</span>
      <span class="row-sub">${esc(fmtAt(s.at))}${sm ? ` · ${sm.food} food · ${sm.weights} weigh-ins · ${sm.workouts} workouts` : ''}</span></span>
      ${sm ? btn('Add back', 'snap-merge', { data: `data-key="${esc(s.key)}"` }) : ''}</div>`;
  }).join('');
  return rows || '<p class="empty">No restore points yet - the first one is saved the next time you open the app.</p>';
}
function renderSnapshots() {
  const now = summarize(S);
  return win('Restore Points', `
    <p class="muted small">Copies saved automatically on this phone. <b>Add back</b> puts back anything missing from that point - it never deletes what you have now.</p>
    <p class="small">Right now: ${now.food} food entries, ${now.weights} weigh-ins, ${now.workouts} workouts.</p>
    <div class="list" id="snap-list">${snapRows != null ? snapRows : skLabel('Reading the saved copies...') + skRows(3)}</div>
    <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'hourglass' });
}

// ================= Install help =================
export function openInstallHelp() {
  const ios = isIOS(); const android = isAndroid();
  const iosSteps = `<ol class="steps">
      <li>Open this page in <b>Safari</b> (not Chrome or an in-app browser).</li>
      <li>Tap the <b>Share</b> button (square with an arrow up) at the bottom of the screen.</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
      <li>Keep the name <b>Macros</b> and tap <b>Add</b>.</li>
      <li>Open it from the new icon. It runs full-screen and works offline.</li>
    </ol>`;
  const androidSteps = `<ol class="steps">
      <li>Open this page in <b>Chrome</b>.</li>
      <li>Tap the <b>three dots</b> menu (top right).</li>
      <li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>
      <li>Tap <b>Install</b>. The Macros icon shows up on your home screen.</li>
    </ol>`;
  openModal(() => win('Add to Home Screen', `
    ${isStandalone() ? `<p class="ok-line">${icon('check', 16)} You're running the installed app. You're all set.</p>` : ''}
    ${ios || !android ? group('iPhone', iosSteps) : ''}
    ${android || !ios ? group('Android', androidSteps) : ''}
    <p class="muted small">Important on iPhone: the home-screen app keeps its own data, separate from Safari. Do your logging from the icon.</p>
    <p class="muted small"><b>Removing the app from your home screen deletes its data.</b> Before removing or re-adding it (or moving phones), tap Export backup in Control Panel, and right after re-adding, tap Import backup.</p>
    <div class="btn-row">${btn('Got it', 'modal-close', { cls: 'primary grow' })}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'phone' }));
}

// ================= Reminders screen =================
const BLOCK_KINDS = { school: 'School', work: 'Work', other: 'Other' };

function rangeText(d) {
  const to = d.to || d.from;
  return to === d.from ? prettyDay(d.from) : `${prettyDay(d.from, { short: true })} - ${prettyDay(to, { short: true })}`;
}

export function renderReminders() {
  const sch = S.schedule;
  const N = S.notify;
  const today = dayKey();
  const busyRows = sch.busy.map((b) => `
    <button class="row" data-act="busy-edit" data-id="${b.id}">
      <span class="row-main"><span class="row-name">${esc(b.label)}</span><span class="row-sub">${BLOCK_KINDS[blockKind(b)]} · ${b.days.map((d) => DOW[d]).join(' ')} · ${fmtTime(b.start)} - ${fmtTime(b.end)}</span></span>
    </button>`).join('');
  const dates = (sch.dates || []).slice().sort((x, y) => (x.from < y.from ? -1 : 1));
  const upcoming = dates.filter((d) => (d.to || d.from) >= today);
  const past = dates.length - upcoming.length;
  const dateRows = upcoming.map((d) => `
    <button class="row" data-act="date-edit" data-id="${d.id}">
      <span class="row-main"><span class="row-name">${esc(d.label)}</span><span class="row-sub">${esc(rangeText(d))}${d.kind === 'early' && d.end ? ` · out at ${fmtTime(d.end)}` : ''}</span></span>
      <span class="tag kind-${d.kind}">${DATE_KINDS[d.kind]}</span>
    </button>`).join('');
  const remRows = S.reminders.map((r) => `
    <div class="row static ${r.on ? '' : 'off'}">
      <label class="check inline"><input type="checkbox" data-change="rem-toggle" data-id="${r.id}" ${r.on ? 'checked' : ''}><span class="sr">On</span></label>
      <button class="row-main link-row" data-act="rem-edit" data-id="${r.id}"><span class="row-name">${esc(r.id === 'gym' ? 'Lift reminders' : r.label)}</span><span class="row-sub">${r.id === 'gym' ? 'Pre-lift fuel + time to lift, from your lift plan' : `${fmtTime(remTime(r))}${relText(r)} · ${r.days.length === 7 ? 'every day' : r.days.map((d) => DOW[d]).join(' ')}`}</span></button>
    </div>`).join('');

  // the next 7 real days, with holidays / early dismissal / trips applied
  let anyMoved = false;
  const grid = `<div class="week-grid">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
    const key = addDays(today, i);
    const rule = dateRule(key);
    const plan = planFor(key);
    if (plan.some((it) => it.moved)) anyMoved = true;
    const busy = busyOn(key);
    const body = `${rule ? `<div class="wg-rule kind-${rule.kind}">${esc(rule.label)}</div>` : ''}
      ${[
    ...busy.map(([s, e, l]) => [s, `<div class="wg-busy"><b>${fmtTime(toHHMM(s))}</b> ${esc(l)} until ${fmtTime(toHHMM(e))}</div>`]),
    ...plan.map((it) => [Number(it.time.slice(0, 2)) * 60 + Number(it.time.slice(3, 5)), `<div class="wg-item ${it.moved ? 'moved' : ''}"><b>${fmtTime(it.time)}</b> ${esc(it.labels.join(' + '))}</div>`]),
  ].sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('') || '<div class="muted small">-</div>'}`;   // one time-sorted list: busy blocks sit among the reminders
    const head = `${i === 0 ? 'Today' : DOW[parseDay(key).getDay()]} ${shortDate(key)}`;
    // today is open; tap another day to see its times
    return i === 0
      ? `<div class="wg-day today"><div class="wg-h">${head}</div>${body}</div>`
      : `<details class="wg-day"><summary class="wg-h">${head}<span class="muted small">· ${rule ? `${esc(DATE_KINDS[rule.kind])} · ` : ''}${plan.reduce((a, it) => a + it.labels.length, 0)} reminders</span></summary>${body}</details>`;
  }).join('')}</div>`;

  const push = N.method === 'ntfy' && N.topic
    ? `<p class="ok-line">${icon('check', 16)} Phone alerts ON - ${esc(untilText())}</p>
       ${N.lastErr ? `<p class="caution-note">${icon('warn', 16)} Last try failed ${esc(fmtTime(`${new Date(N.lastErr.at).getHours()}:${new Date(N.lastErr.at).getMinutes()}`))}: ${esc(N.lastErr.text)}</p>` : ''}
       <p class="muted small">Topic: <code class="sel">${esc(N.topic)}</code></p>
       <p class="muted small">Alerts get queued ~2 days ahead every time you open Macros, so just keep using the app. Changed your schedule? Old alerts already queued (up to 2 days) still go out.</p>
       <div class="btn-row">${btn('Send test', 'ntfy-test')}${btn('Sync now', 'ntfy-sync')}${btn('Turn off', 'ntfy-off', { cls: 'danger' })}</div>`
    : `<ol class="steps">
        <li>Install the free <b>ntfy</b> app (App Store / Google Play).</li>
        <li>Tap ${btn('Set up phone alerts', 'ntfy-setup', { cls: 'primary' })} here - you'll get a private topic name.</li>
        <li>In ntfy tap <b>+</b>, paste the topic, subscribe, and allow notifications.</li>
      </ol>
      <p class="muted small">Real push notifications at the right times, no account needed. Reminder text (like "Log lunch") is sent through ntfy.sh - your food and weight data never leaves this phone.</p>`;

  const pushOn = N.method === 'ntfy' && N.topic;
  return win('Reminders', `
    ${pushOn ? '' : `<div class="alert soft push-banner">${icon('bell', 16)}<span><b>Reminders can't buzz your phone yet.</b> Set up phone alerts (2 minutes, free).</span>${btn('Set up', 'rem-goto-push', { cls: 'primary' })}</div>`}
    ${group('My week', `
      ${busyRows || '<p class="empty">No school/work blocks yet.</p>'}
      <div class="btn-row">${btn('+ Add school / work / practice', 'busy-add')}</div>
      <div class="grid2">
        ${field('Wake up', `<input class="inp" type="time" value="${sch.wake}" data-change="sch-wake">`)}
        ${field('Bedtime', `<input class="inp" type="time" value="${sch.sleep}" data-change="sch-sleep">`)}
      </div>`, { hint: ['remweek', 'Tell Macros when you\'re at school or work. Reminders that land in those blocks get moved to right before or after, and nothing fires while you\'re asleep.'] })}
    ${group('Days off & trips', `
      ${dateRows || '<p class="empty">No upcoming days off.</p>'}
      ${past ? `<p class="muted small">${past} past date${past > 1 ? 's' : ''} hidden.</p>` : ''}
      <div class="btn-row">${btn('+ Add dates', 'date-add')}${btn('Import schedule file', 'sched-import', { ico: 'floppy' })}</div>`, { hint: ['remdates', '<b>No school</b>: school blocks are skipped that day. <b>Early dismissal</b>: school ends at the time you set. <b>Out of town</b>: school and work are skipped; weigh-in, gym and after-school fuel reminders pause (meal reminders keep going).'] })}
    ${group('Reminders', remRows + `<div class="btn-row">${btn('+ Custom reminder', 'rem-add')}${btn('Restore defaults', 'rem-reset')}</div>`)}
    ${group('Next 7 days', `<p class="muted small">A striped edge = school or work (busy).${anyMoved ? ' <span class="moved-key">Highlighted</span> = moved to fit around school/work.' : ''} Tap a day to see its times.</p>${grid}`)}
    <div id="push-setup">${group('Phone alerts (push notifications)', push)}</div>
    ${group('Calendar alerts (backup option)', `
      <p class="muted small">Adds repeating events with alerts to your phone's calendar. Works with no extra app, but it only knows your normal week - not days off or trips (phone alerts do). Re-download if your schedule changes (delete the old "Macros" events first).</p>
      ${btn('Download calendar file', 'ics-download', { ico: 'calendar' })}`)}
  `, { ico: 'bell' });
}

function toHHMM(m) { return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }

// ---- busy block editor ----
function openBusy(b) {
  const isNew = !b;
  b = b || { id: 'b' + uid(), label: 'Work', kind: 'work', days: [6], start: '10:00', end: '16:00' };
  openModal(() => win(isNew ? 'Add Busy Block' : 'Edit Busy Block', `
    <form id="busy" onsubmit="return false">
      ${field('What is it?', `<input class="inp" name="label" value="${esc(b.label)}" list="busy-labels">
        <datalist id="busy-labels"><option value="School"><option value="Work"><option value="Practice"><option value="Church"><option value="Class"></datalist>`)}
      ${field('Type', select('kind', Object.entries(BLOCK_KINDS), blockKind(b)), { hint: 'School blocks are skipped on days off. Out-of-town dates skip everything.' })}
      ${field('Days', dayPicker('days', b.days))}
      <div class="grid2">
        ${field('Starts', `<input class="inp" type="time" name="start" value="${b.start}">`)}
        ${field('Ends', `<input class="inp" type="time" name="end" value="${b.end}">`)}
      </div>
      <p class="muted small">Different hours on different days (like work shifts)? Add one block per shift.</p>
      <div class="btn-row">${btn('Save', 'busy-save', { cls: 'primary grow', type: 'submit', data: `data-id="${b.id}"` })}${isNew ? '' : btn('Delete', 'busy-del', { cls: 'danger', data: `data-id="${b.id}"` })}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'calendar' }));
}

// ---- days off / early dismissal / trip editor ----
function openDate(d) {
  const isNew = !d;
  d = d || { id: 'd' + uid(), label: '', kind: 'off', from: dayKey(), to: dayKey(), end: '12:00' };
  openModal(() => win(isNew ? 'Add Dates' : 'Edit Dates', `
    <form id="dt" onsubmit="return false">
      ${field('What is it?', `<input class="inp" name="label" value="${esc(d.label)}" placeholder="e.g. Thanksgiving break">`)}
      ${field('Type', select('kind', [['off', 'No school'], ['early', 'Early dismissal'], ['away', 'Out of town']], d.kind))}
      <div class="grid2">
        ${field('From', `<input class="inp" type="date" name="from" value="${d.from}">`)}
        ${field('To', `<input class="inp" type="date" name="to" value="${d.to || d.from}">`)}
      </div>
      ${field('School lets out at (early dismissal only)', `<input class="inp" type="time" name="end" value="${d.end || '12:00'}">`)}
      <div class="btn-row">${btn('Save', 'date-save', { cls: 'primary grow', type: 'submit', data: `data-id="${d.id}"` })}${isNew ? '' : btn('Delete', 'date-del', { cls: 'danger', data: `data-id="${d.id}"` })}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'calendar' }));
}

// ---- schedule file import (a file Claude makes, or pasted text) ----
function openImport() {
  openModal(() => win('Import Schedule', `
    <p>Load a schedule file with your school hours and days off.</p>
    <label class="btn wide">${icon('floppy', 16)}<span>Choose schedule file</span><input type="file" accept=".json,application/json,text/plain" hidden data-change="sched-file"></label>
    ${field('...or paste it here', '<textarea id="sched-paste" class="inp" rows="4" placeholder="{&quot;type&quot;: &quot;macros-schedule&quot;, ...}"></textarea>')}
    <p class="muted small">School hours in the file replace your school hours. Your work blocks and reminders aren't touched.</p>
    <div class="btn-row">${btn('Import pasted text', 'sched-paste-go', { cls: 'primary grow' })}${btn('Cancel', 'modal-close')}</div>
  `, { cls: 'dialog', close: 'modal-close', ico: 'floppy' }));
}
async function doImport(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { msgBox({ title: 'Import failed', text: 'That isn\'t a schedule file.' }); return; }
  try {
    const r = importSchedule(data);
    closeModal(); schedChanged();
    msgBox({ title: 'Schedule imported', ico: 'calendar', text: `<p>Loaded ${r.blocks} weekly block${r.blocks === 1 ? '' : 's'} and ${r.dates} date${r.dates === 1 ? '' : 's'}${r.reminders ? `, and updated ${r.reminders} reminder${r.reminders === 1 ? '' : 's'}` : ''}.</p><p class="muted small">Check "Next 7 days" to see where reminders land.</p>` });
  } catch (e) {
    msgBox({ title: 'Import failed', text: 'That isn\'t a schedule file.' });
  }
}

// " (30 min before bedtime)" for reminders that follow bedtime / wake-up
function relText(r) {
  if (!r.rel) return '';
  const m = Number(r.off) || 0;
  const what = r.rel === 'bed' ? 'bedtime' : 'wake-up';
  return m === 0 ? ` (at ${what})` : ` (${Math.abs(m)}m ${m < 0 ? 'before' : 'after'} ${what === 'bedtime' ? 'bed' : what})`;
}

// ---- reminder editor ----
function openRem(r) {
  const isNew = !r;
  r = r || { id: 'r' + uid(), kind: 'custom', label: 'Reminder', msg: '', time: '17:00', days: [0, 1, 2, 3, 4, 5, 6], on: true, prefer: 'after' };
  openModal(() => win(isNew ? 'New Reminder' : 'Edit Reminder', `
    <form id="rem" onsubmit="return false">
      ${field('Title', `<input class="inp" name="label" value="${esc(r.label)}">`)}
      ${field('Message', `<input class="inp" name="msg" value="${esc(r.msg)}" placeholder="What should it say?">`)}
      ${field('Preferred time', `<input class="inp" type="time" name="time" value="${remTime(r)}">`, { hint: r.rel ? `Follows your ${r.rel === 'bed' ? 'bedtime' : 'wake-up time'}${relText(r)}. Pick a different time to pin it to that time instead.` : '' })}
      ${field('Days', dayPicker('days', r.days))}
      ${field('If it lands during school/work, move it', select('prefer', [['after', 'right after'], ['before', 'right before']], r.prefer))}
      <div class="btn-row">${btn('Save', 'rem-save', { cls: 'primary grow', type: 'submit', data: `data-id="${r.id}"` })}${isNew || !String(r.id).startsWith('r') ? '' : btn('Delete', 'rem-del', { cls: 'danger', data: `data-id="${r.id}"` })}${btn('Cancel', 'modal-close')}</div>
    </form>`, { cls: 'dialog', close: 'modal-close', ico: 'bell' }));
}

function schedChanged() {
  save();
  if (S.notify.method === 'ntfy') { S.notify.lastSync = 0; syncPush({ force: true }).catch(() => {}); }
  rerender();
}

on({
  'rem-goto-push': () => { const el = document.getElementById('push-setup'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'busy-add': () => openBusy(null),
  'busy-edit': (el) => openBusy(S.schedule.busy.find((b) => b.id === el.dataset.id)),
  'busy-save': (el) => {
    const v = formData(document.getElementById('busy'));
    if (!v.days.length) { toast('Pick at least one day', 'warn'); return; }
    if (toMin(v.end) <= toMin(v.start)) { toast('End time must be after start', 'warn'); return; }
    const b = { id: el.dataset.id, label: v.label.trim() || 'Busy', kind: v.kind || 'other', days: v.days.map(Number), start: v.start, end: v.end };
    const i = S.schedule.busy.findIndex((x) => x.id === b.id);
    if (i >= 0) S.schedule.busy[i] = b; else S.schedule.busy.push(b);
    closeModal(); schedChanged();
  },
  'busy-del': (el) => { S.schedule.busy = S.schedule.busy.filter((b) => b.id !== el.dataset.id); closeModal(); schedChanged(); },
  'date-add': () => openDate(null),
  'date-edit': (el) => openDate((S.schedule.dates || []).find((d) => d.id === el.dataset.id)),
  'date-save': (el) => {
    const v = formData(document.getElementById('dt'));
    if (!v.from) { toast('Pick a start date', 'warn'); return; }
    const to = v.to && v.to >= v.from ? v.to : v.from;
    const d = { id: el.dataset.id, label: v.label.trim() || DATE_KINDS[v.kind], kind: v.kind, from: v.from, to };
    if (v.kind === 'early') d.end = v.end || '12:00';
    S.schedule.dates = (S.schedule.dates || []).filter((x) => x.id !== d.id).concat(d).sort((x, y) => (x.from < y.from ? -1 : 1));
    closeModal(); schedChanged();
  },
  'date-del': (el) => { S.schedule.dates = (S.schedule.dates || []).filter((d) => d.id !== el.dataset.id); closeModal(); schedChanged(); },
  'sched-import': () => openImport(),
  'sched-file': async (el) => { const f = el.files && el.files[0]; if (f) doImport(await f.text()); },
  'sched-paste-go': () => { const t = document.getElementById('sched-paste'); if (t && t.value.trim()) doImport(t.value); else toast('Paste the schedule text first', 'warn'); },
  'sch-wake': (el) => { S.schedule.wake = el.value || '06:00'; schedChanged(); },
  'sch-sleep': (el) => { S.schedule.sleep = el.value || '22:30'; schedChanged(); },
  'rem-toggle': (el) => { const r = S.reminders.find((x) => x.id === el.dataset.id); if (r) r.on = el.checked; schedChanged(); },
  'rem-edit': (el) => (el.dataset.id === 'gym' ? openLiftPlan() : openRem(S.reminders.find((x) => x.id === el.dataset.id))),
  'rem-add': () => openRem(null),
  'rem-save': (el) => {
    const v = formData(document.getElementById('rem'));
    if (!v.days.length) { toast('Pick at least one day', 'warn'); return; }
    const old = S.reminders.find((x) => x.id === el.dataset.id);
    // a sleep reminder keeps following bedtime / wake-up unless its time was changed by hand
    if (old && old.rel && v.time !== remTime(old)) { delete old.rel; delete old.off; }
    const r = { ...(old || { kind: 'custom', on: true }), id: el.dataset.id, label: v.label.trim() || 'Reminder', msg: v.msg.trim(), time: v.time, days: v.days.map(Number), prefer: v.prefer };
    if (old) Object.assign(old, r); else S.reminders.push(r);
    closeModal(); schedChanged();
  },
  'rem-del': (el) => { S.reminders = S.reminders.filter((r) => r.id !== el.dataset.id); closeModal(); schedChanged(); },
  'rem-reset': async () => {
    if (!(await confirmBox('Restore the default reminders? Custom reminders are removed.'))) return;
    S.reminders = DEFAULT_REMINDERS(); schedChanged();
  },
  'ics-download': async () => {
    await saveFile('macros-reminders.ics', buildICS(), 'text/calendar');
    msgBox({ title: 'Calendar file', ico: 'calendar', text: `<p>${isIOS() ? 'Open the file and tap <b>Add All</b> to put the reminders in your Calendar. If it saved to Files, open it from the Files app.' : 'Open the downloaded file with your Calendar app and import it.'}</p>` });
  },
  'ntfy-setup': async () => {
    S.notify.topic = S.notify.topic || newTopic();
    S.notify.method = 'ntfy';
    S.notify.sent = {}; S.notify.lastSync = 0; save(true);
    try { await navigator.clipboard.writeText(S.notify.topic); } catch (e) { /* ignore */ }
    rerender();
    await msgBox({ title: 'Phone alerts', ico: 'bell', text: `<p>Your private topic (copied to clipboard):</p><p><code class="sel">${esc(S.notify.topic)}</code></p><p>In the <b>ntfy</b> app: tap <b>+</b>, paste it, tap <b>Subscribe</b>, and allow notifications. Then come back and tap <b>Send test</b>.</p>` });
    await queueAlerts(true);
    rerender();
  },
  'ntfy-test': () => withBusy('ntfy-test', { label: 'Sending', ms: 1500 }, async (c) => {
    try { await sendTest(); c.done('Sent'); toast('Test sent - check your phone', 'bell'); rerender(); } catch (e) { ntfyProblem(e); rerender(); }
  }),
  'ntfy-sync': async () => {
    await queueAlerts(false);
    rerender();
  },
  'ntfy-off': async () => {
    if (!(await confirmBox('Turn off phone alerts? (Already-queued alerts for the next day or two will still arrive.)'))) return;
    S.notify.method = 'none'; save(); rerender();
  },
});

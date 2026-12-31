// AI workout builder: tell it your gear and how long you have, and Claude builds one workout from the app's
// exercise library around what's recovered and what's lacking (lowest ranks, fewest sets this week). You see the
// plan first, then start it (the normal logger and coach take over) or keep it as a program day.
import { soreMuscles } from './checkin.js';
import { S, save, getEx, allExercises, activeWorkout, doneWorkouts, currentWeight } from './store.js';
import { esc, num, uid, buzz } from './util.js';
import { win, group, btn, field, on, openModal, closeModal, drawModals, rerender, toast } from './ui.js';
import { icon } from './icons.js';
import { startBusy, isBusy, skLabel, skRows, handoff, expectedMs } from './wait.js';
import { getKey, keySetup, askClaude, addSpend } from './ai.js';
import { startWorkout } from './gym.js';
import { exerciseRanks, muscleRanks, metaFor, TIERS } from './strength.js';
import { goalMode } from './coach.js';
import { PHASES } from './calc.js';
import { GEAR, TIMES, candidates, muscleStatus, basis, requestText, cleanPlan, SYSTEM, SCHEMA } from './aiwo-core.js';

const wo = { status: 'idle', plan: null, error: '', cost: 0, note: '', saved: false };

function conf() {
  const c = S.settings.aiwo || (S.settings.aiwo = { gear: [], dbMax: '', min: 60 });
  if (!Array.isArray(c.gear)) c.gear = [];
  if (!TIMES.includes(c.min)) c.min = 60;
  return c;
}

export function openAIWorkout() {
  Object.assign(wo, { status: wo.status === 'loading' ? 'loading' : wo.plan ? 'done' : 'idle', error: '' });
  openModal(renderAIWO, { full: true });
}

// Everything the request needs, worked out on the phone
function context() {
  const c = conf();
  const now = Date.now();
  const list = candidates(c.gear, allExercises(), metaFor);
  const status = muscleStatus(doneWorkouts(), now, metaFor);
  for (const m of soreMuscles()) if (status[m]) status[m].sore = true;   // marked sore in this morning's check-in
  const ranks = muscleRanks(exerciseRanks());
  return { c, now, list, status, ranks };
}

function lifterLine() {
  const p = S.profile || {};
  const ht = p.heightIn ? `${Math.floor(p.heightIn / 12)}'${p.heightIn % 12}"` : '';
  const bw = Math.round(currentWeight() || p.startWeight || 0);
  const phase = PHASES[p.phase] ? PHASES[p.phase].label : '';
  const gaining = p.goalWeight && bw && p.goalWeight > bw;
  return [
    `${p.age || 17}-year-old ${p.sex === 'f' ? 'female' : 'male'} football defensive lineman (${p.position || 'DE/DT'})${ht ? `, ${ht}` : ''}${bw ? `, ${bw} lb` : ''}.`,
    phase ? `Season: ${phase}.` : '',
    `Goal: ${goalMode() === 'strength' ? 'get stronger' : 'build muscle'}${gaining ? ` while gaining weight (aiming for ${p.goalWeight} lb)` : ''}.`,
  ].filter(Boolean).join(' ');
}

const restTxt = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);
const listTxt = (a, n = 6) => (a.length > n ? `${a.slice(0, n).join(', ')} and ${a.length - n} more` : a.join(', '));

function renderAIWO() {
  if (!getKey()) {
    return win('AI Workout Builder', `
      <p>Pick the gear you have and how long you've got, and Claude builds a workout around your weakest muscles and the ones that have recovered.</p>
      ${group('One-time setup: API key', keySetup())}
      <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>
    `, { cls: 'full-win', close: 'modal-close', ico: 'star' });
  }
  const { c, list, status, ranks } = context();
  const b = basis(status, ranks, TIERS);
  const busy = wo.status === 'loading';

  const gear = `
    <p class="aiwo-quick">Tap what you have, or pick <button class="link-btn tc-l" data-act="aiwo-gear-all">everything</button>${c.gear.length ? ` or <button class="link-btn tc-l" data-act="aiwo-gear-none">none</button>` : ''}.</p>
    <div class="chips aiwo-gear">${GEAR.map(([k, l]) => { const onNow = c.gear.includes(k); return `<button class="btn chip ${onNow ? 'on' : ''}" data-act="aiwo-gear" data-k="${k}" aria-pressed="${onNow}">${esc(l)}</button>`; }).join('')}</div>
    ${c.gear.includes('dumbbell') ? field('Heaviest dumbbell (lb each, optional)', `<input class="inp" type="number" inputmode="numeric" min="5" step="5" value="${esc(c.dbMax || '')}" placeholder="e.g. 70" data-change="aiwo-dbmax">`) : ''}
    <p class="muted small">${c.gear.length ? 'Saved for next time.' : 'Nothing picked: bodyweight moves only.'}</p>`;

  const today = `
    <p class="aiwo-lbl">How long do you have?</p>
    <div class="chips seg aiwo-time">${TIMES.map((m) => `<button class="btn chip ${c.min === m ? 'on' : ''}" data-act="aiwo-min" data-v="${m}" aria-pressed="${c.min === m}">${m}m</button>`).join('')}</div>
    ${field('Anything else? (optional)', `<textarea id="aiwo-note" class="inp" rows="2" data-input="aiwo-note" placeholder="e.g. knees sore, game Friday, want more arms">${esc(wo.note)}</textarea>`)}`;

  const based = `
    <dl class="aiwo-basis">
      ${b.sore.length ? `<dt>Sore today</dt><dd>${esc(listTxt(b.sore))} <span class="muted">- from your morning check-in, so they get skipped</span></dd>` : ''}
      <dt>Recovering</dt><dd>${b.recovering.length ? `${esc(listTxt(b.recovering))} <span class="muted">- trained hard in the last 48 h, so they sit this one out</span>` : 'Nothing - everything has had 48 h to recover'}</dd>
      <dt>Behind this week</dt><dd>${b.behind.length ? `${esc(listTxt(b.behind))} <span class="muted">sets of the week's aim</span>` : 'Nothing - every muscle is on pace'}</dd>
      <dt>Weakest ranks</dt><dd>${b.weakest.length ? esc(b.weakest.join(', ')) : 'No ranked lifts yet'}</dd>
      ${b.unranked.length ? `<dt>Not ranked yet</dt><dd>${esc(listTxt(b.unranked))}</dd>` : ''}
    </dl>
    <p class="muted small">${list.length} exercises in the library fit your gear.</p>`;

  let out = '';
  if (busy) {
    const secs = Math.round(expectedMs(S.settings.aiwoTimes, 20000) / 1000);
    out = group('Your workout', `${skLabel(`Claude is building it - usually about ${secs} seconds`)}<div class="aiwo-list">${skRows(5)}</div>`);
  } else if (wo.status === 'error') {
    out = `<div class="alert">${icon('warn', 16)} ${esc(wo.error)}</div>`;
  } else if (wo.status === 'done' && wo.plan) {
    const p = wo.plan;
    const sets = p.items.reduce((a, x) => a + x.sets, 0);
    const mins = p.minutes || Math.round(6 + p.items.reduce((a, x) => a + x.sets * (x.rest / 60 + 1), 0));
    const act = activeWorkout();
    out = group(esc(p.name), `
      ${p.summary ? `<p>${esc(p.summary)}</p>` : ''}
      ${p.leftOut ? `<p class="aiwo-left">${icon('hourglass', 16)}<span>${esc(p.leftOut)}</span></p>` : ''}
      <div class="aiwo-list">${p.items.map((x, i) => { const n = getEx(x.ex).name; return `
        <div class="row static aiwo-row">
          <button class="row-main link-row" data-act="ex-info" data-id="${esc(x.ex)}"><span class="row-name">${esc(n)}</span>
            <span class="row-sub">${x.sets} x ${esc(x.reps)} · RPE ${x.rpe} · rest ${restTxt(x.rest)}</span>
            ${x.why ? `<span class="row-sub aiwo-why">${esc(x.why)}</span>` : ''}</button>
          <button class="btn row-x" data-act="aiwo-del" data-i="${i}" aria-label="Remove ${esc(n)}"${p.items.length < 2 ? ' disabled' : ''}></button>
        </div>`; }).join('')}</div>
      <p class="muted small">About ${mins} min · ${p.items.length} exercises · ${sets} sets.${p.dropped ? ` Left out ${p.dropped} that ${p.dropped > 1 ? 'aren\'t' : 'isn\'t'} in your library.` : ''} This one cost about ${wo.cost < 0.01 ? 'less than 1 cent' : `${(wo.cost * 100).toFixed(1)} cents`}.</p>
      <div class="btn-row">${btn('Start this workout', 'aiwo-start', { cls: 'primary grow', ico: 'dumbbell', disabled: !!act })}</div>
      ${act ? '<p class="muted small">Finish the workout in progress first to start this one.</p>' : ''}
      <div class="btn-row">${btn(wo.saved ? 'Saved to My program' : 'Save as a program day', 'aiwo-save', { cls: 'grow', ico: wo.saved ? 'check' : 'floppy', disabled: wo.saved })}</div>`);
  }

  return win('AI Workout Builder', `
    ${group('Your gear', gear)}
    ${group('Today', today)}
    ${group('What it goes by', based)}
    <div class="btn-row">${btn(busy ? 'Building...' : wo.plan ? 'Make a different one' : 'Make my workout', 'aiwo-run', { cls: 'primary grow', ico: 'star', disabled: busy })}</div>
    <div id="aiwo-out">${out}</div>
    <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>
  `, { cls: 'full-win', close: 'modal-close', ico: 'star' });
}

async function run() {
  if (isBusy('aiwo-run')) return;
  const note = document.getElementById('aiwo-note');
  if (note) wo.note = note.value;
  const { c, list, status, ranks } = context();
  const avoid = wo.plan ? wo.plan.items.map((x) => getEx(x.ex).name) : [];
  wo.status = 'loading'; wo.error = '';
  const t0 = Date.now(), expect = expectedMs(S.settings.aiwoTimes, 20000);
  const job = startBusy('aiwo-run', { label: 'Reading your training', to: 0.1, ms: 600 });
  drawModals();
  const timers = [];
  const onSend = () => {
    job.stage('Building your workout', 0.94, Math.max(4000, expect));
    timers.push(setTimeout(() => job.label('Taking a bit longer'), Math.max(8000, expect * 1.4)));
  };
  const when = new Date().toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
  const text = requestText({ list, status, ranks, tiers: TIERS, gear: c.gear, dbMax: num(c.dbMax, 0) || '', minutes: c.min, note: wo.note.trim().slice(0, 300), lifter: lifterLine(), when, avoid });
  let r;
  try {
    r = await askClaude({ system: SYSTEM, content: [{ type: 'text', text }], schema: SCHEMA, effort: 'medium', onSend,
      refusal: 'Claude couldn\'t build that one. Change the note and try again.', cutOff: 'The plan got cut off. Tap Make my workout again.' });
  } catch (e) {
    r = { error: 'Something went wrong talking to Claude. Try again.' };
  } finally {
    timers.forEach(clearTimeout);
    job.end();
  }
  addSpend(r.cost);
  let plan = null;
  if (!r.error) {
    plan = cleanPlan(r.result, list);
    if (plan.items.length < 2) r = { ...r, error: 'Claude\'s plan didn\'t match your exercise list. Tap the button to try again.' };
    else S.settings.aiwoTimes = [...(S.settings.aiwoTimes || []), Date.now() - t0].slice(-5);
  }
  save();
  if (r.error) Object.assign(wo, { status: 'error', error: r.error });
  else { Object.assign(wo, { status: 'done', plan, cost: r.cost || 0, saved: false }); buzz(20); }
  drawModals();
  const res = document.getElementById('aiwo-out');
  handoff(res);
  if (res) res.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const items = () => wo.plan.items.map(({ ex, sets, reps }) => ({ ex, sets, reps }));

on({
  'aiwo-gear': (el) => {
    const c = conf(); const k = el.dataset.k;
    c.gear = c.gear.includes(k) ? c.gear.filter((x) => x !== k) : [...c.gear, k];
    save(); drawModals();
  },
  'aiwo-gear-all': () => { conf().gear = GEAR.map(([k]) => k); save(); drawModals(); },
  'aiwo-gear-none': () => { conf().gear = []; save(); drawModals(); },
  'aiwo-dbmax': (el) => { conf().dbMax = el.value ? String(num(el.value, 0) || '') : ''; save(); },
  'aiwo-min': (el) => { conf().min = Number(el.dataset.v); save(); drawModals(); },
  'aiwo-note': (el) => { wo.note = el.value; },
  'aiwo-run': run,
  'aiwo-del': (el) => {
    if (!wo.plan || wo.plan.items.length < 2) return;
    wo.plan.items.splice(Number(el.dataset.i), 1); wo.saved = false; drawModals();
  },
  'aiwo-start': () => {
    if (!wo.plan || activeWorkout()) return;
    const p = wo.plan;
    closeModal();
    startWorkout({ id: null, name: p.name, items: items() });
  },
  'aiwo-save': () => {
    if (!wo.plan || wo.saved) return;
    S.templates.push({ id: 't' + uid(), name: wo.plan.name, items: items() });
    wo.saved = true; save(); rerender(); drawModals();
    toast(`Saved "${wo.plan.name}" to My program`, 'check');
  },
});

// Warm-up and cool-down routines: a few minutes of moves from the exercise library, each with its looping
// demo and a countdown that moves on by itself (a beep and a buzz at each switch). Pause, back and skip any time.
import { S, save, getEx } from './store.js';
import { dayKey, esc, buzz, HAPTIC } from './util.js';
import { win, btn, on, openModal, closeModal, drawModals, toast, beep, exLink } from './ui.js';
import { icon } from './icons.js';
import { exAnimHtml, startExAnim } from './exanim.js';

// [exercise id, seconds, cue]. "each side" moves get a beep halfway so you know to switch.
export const ROUTINES = [
  { id: 'lift', name: 'Pre-lift warm-up', when: 'Before any lift', steps: [
    ['jumping-jacks', 45, 'Easy pace - just get warm.'],
    ['arm-circles', 30, 'Small to big, both directions.'],
    ['band-pull-apart', 40, 'Squeeze your shoulder blades. About 15 reps.'],
    ['worlds-greatest', 60, '30 seconds each side.', true],
    ['leg-swings', 40, 'Front-to-back, then side-to-side. 20 seconds each leg.', true],
    ['inchworm', 45, 'Walk out to a push-up, walk back. Slow.'],
  ], after: 'Then 2 light sets of your first lift before the real ones.' },
  { id: 'practice', name: 'Pre-practice dynamic', when: 'Before practice or a game', steps: [
    ['high-knees', 30, 'Quick feet, knees to hip height.'],
    ['butt-kicks', 30, 'Heels to glutes, stay tall.'],
    ['a-skip', 40, 'Drive the knee, punch the ground under you.'],
    ['carioca', 40, 'Hips loose. Switch directions halfway.', true],
    ['lunge-twist', 45, 'Long step, rotate over the front leg.'],
    ['leg-swings', 40, '20 seconds each leg.', true],
    ['scorpion', 40, 'Face down, swing a heel to the other hand. Alternate.'],
    ['worlds-greatest', 60, '30 seconds each side.', true],
    ['sprint-10', 60, '3 build-up starts: 70%, 80%, 90%. Walk back between.'],
  ], after: 'You\'re ready to go.' },
  { id: 'hips', name: 'Hip mobility for your stance', when: 'Any day - tight hips cost you get-off', steps: [
    ['hip-cars', 40, 'Slow circles. 20 seconds each leg.', true],
    ['ninety-ninety', 60, 'Switch side to side without your hands if you can.'],
    ['frog-stretch', 45, 'Rock back slowly. Breathe.'],
    ['couch-stretch', 60, '30 seconds each side. Squeeze the glute.', true],
    ['pigeon', 60, '30 seconds each side.', true],
    ['hip-flexor-stretch', 60, '30 seconds each side. Tuck the hips under.', true],
    ['butterfly', 45, 'Sit tall, knees down gently.'],
  ], after: 'Do this most days and your stance gets lower and quicker.' },
  { id: 'cool', name: 'Cool-down', when: 'After a lift or practice', steps: [
    ['ham-stretch', 60, '30 seconds each leg.', true],
    ['quad-stretch', 60, '30 seconds each leg.', true],
    ['figure-four', 60, '30 seconds each side.', true],
    ['childs-pose', 45, 'Arms long, breathe into your back.'],
    ['chest-stretch', 45, 'Doorway or a post. Easy.'],
    ['lat-stretch', 45, 'Long arms, sit back.'],
    ['calf-stretch', 45, 'Straight knee. Switch halfway.', true],
  ], after: 'Now eat: protein and carbs.' },
];
export const routineMins = (r) => Math.round(r.steps.reduce((a, s) => a + s[1], 0) / 60);
const byId = (id) => ROUTINES.find((r) => r.id === id);

// The list on the Football screen
export function warmupsView() {
  const done = (S.warmups || {})[dayKey()] || [];
  return ROUTINES.map((r) => `<div class="wu-card panel sunken">
      <div class="wu-head"><b>${esc(r.name)}</b><span class="muted small">${routineMins(r)} min · ${r.steps.length} moves</span></div>
      <p class="muted small">${esc(r.when)}</p>
      <p class="small ex-line">${r.steps.map((s) => exLink(s[0], { inline: true })).join(' · ')}</p>
      <div class="btn-row">${btn(done.includes(r.id) ? 'Do it again' : 'Start', 'wu-start', { cls: done.includes(r.id) ? 'grow' : 'primary grow', data: `data-id="${r.id}"`, ico: 'play' })}${done.includes(r.id) ? `<span class="ok-line small">${icon('check', 14)} done today</span>` : ''}</div>
    </div>`).join('');
}

// ---------- the player ----------
let P = null;   // { r, i, left, endsAt, paused, timer, half }
const SND = () => S.settings.sound !== false;

function stepMs() { return P.r.steps[P.i][1] * 1000; }
function startStep(i) {
  P.i = i; P.left = stepMs(); P.half = false;
  P.endsAt = P.paused ? 0 : Date.now() + P.left;
}
function remaining() { return P.paused ? P.left : Math.max(0, P.endsAt - Date.now()); }
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function tick() {
  if (!P) return;
  if (!document.querySelector('.wu-win')) { stop(); return; }   // the window went away some other way
  const left = remaining();
  const st = P.r.steps[P.i];
  const t = document.getElementById('wu-time');
  if (t) t.textContent = mmss(left);
  const f = document.getElementById('wu-fill');
  if (f) f.style.width = `${(100 * (1 - left / (st[1] * 1000))).toFixed(1)}%`;
  if (st[3] && !P.half && left <= (st[1] * 1000) / 2) {   // halfway on an each-side move: switch
    P.half = true; if (SND()) beep([660], 0.1); buzz(HAPTIC.press);
    const c = document.getElementById('wu-switch'); if (c) c.hidden = false;
  }
  if (left <= 0 && !P.paused) next(true);
}

function next(auto = false) {
  if (!P) return;
  if (P.i >= P.r.steps.length - 1) { finish(); return; }
  if (auto && SND()) beep([880, 1175], 0.1);
  buzz(HAPTIC.success);
  startStep(P.i + 1);
  drawModals();
}

function finish() {
  const r = P.r;
  stop();
  const k = dayKey();
  if (!S.warmups) S.warmups = {};
  const L = (S.warmups[k] = S.warmups[k] || []);
  if (!L.includes(r.id)) L.push(r.id);
  const keys = Object.keys(S.warmups).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - 120))) delete S.warmups[old];
  save();
  closeModal();
  if (SND()) beep([784, 988, 1175], 0.12);
  buzz(HAPTIC.success);
  toast(`${esc(r.name)} done. ${esc(r.after)}`, 'check');
}

function stop() {
  if (P && P.timer) clearInterval(P.timer);
  P = null;
}

function playerWin() {
  if (!P) return '';
  const st = P.r.steps[P.i];
  const nx = P.r.steps[P.i + 1];
  const left = remaining();
  return win(P.r.name, `
    <div class="wu-top"><span class="muted small">Move ${P.i + 1} of ${P.r.steps.length}</span><span class="wu-dots" aria-hidden="true">${P.r.steps.map((_, j) => `<i class="${j < P.i ? 'done' : j === P.i ? 'on' : ''}"></i>`).join('')}</span></div>
    <h3 class="wu-name">${exLink(st[0])}</h3>
    <div class="wu-demo">${exAnimHtml(st[0])}</div>
    <div class="wu-clock"><b class="vt" id="wu-time" role="timer" aria-live="off">${mmss(left)}</b>${P.paused ? '<span class="tag">Paused</span>' : ''}</div>
    <div class="wu-bar"><span id="wu-fill" style="width:${(100 * (1 - left / (st[1] * 1000))).toFixed(1)}%"></span></div>
    <p class="wu-cue">${esc(st[2])}</p>
    <p class="wu-switch" id="wu-switch" ${st[3] && P.half ? '' : 'hidden'}>${icon('right', 10)} Switch sides</p>
    <p class="muted small wu-next">${nx ? `Up next: ${esc(getEx(nx[0]).name)}` : `Last one. ${esc(P.r.after)}`}</p>
    <div class="btn-row cols-3">
      ${btn('Back', 'wu-back', { disabled: P.i === 0, ico: 'left' })}
      ${btn(P.paused ? 'Go' : 'Pause', 'wu-pause', { cls: 'primary', ico: P.paused ? 'play' : 'pause' })}
      ${btn(nx ? 'Next' : 'Finish', 'wu-next', { ico: 'right' })}
    </div>
  `, { cls: 'full-win wu-win', close: 'modal-close', ico: 'stopwatch' });
}

export function startRoutine(id) {
  const r = byId(id);
  if (!r) return;
  stop();
  P = { r, i: 0, paused: false };
  startStep(0);
  P.timer = setInterval(tick, 250);
  openModal(playerWin, { onClose: stop });
  startExAnim();
  if (SND()) beep([880], 0.08);
}

on({
  'wu-start': (el) => startRoutine(el.dataset.id),
  'wu-pause': () => {
    if (!P) return;
    if (P.paused) { P.paused = false; P.endsAt = Date.now() + P.left; } else { P.left = remaining(); P.paused = true; }
    buzz(HAPTIC.press); drawModals();
  },
  'wu-next': () => next(false),
  'wu-back': () => { if (P && P.i > 0) { startStep(P.i - 1); drawModals(); } },
});

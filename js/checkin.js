// Morning check-in: last night's sleep (already logged) + how sore you are + your energy -> a green, yellow or
// red day. Red eases the coach's weights and points you at the short version; the AI workout builder steers
// around anything you marked sore. Joint pain always means red and "tell your athletic trainer".
import { S, save } from './store.js';
import { dayKey, esc, buzz, HAPTIC } from './util.js';
import { btn, on, rerender, toast } from './ui.js';
import { icon } from './icons.js';
import { nightOf, nightMins, hm } from './sleep.js';

// areas you can tap -> the muscles they cover (same keys as the muscle map)
export const AREAS = [
  ['chest', 'Chest', ['chest']],
  ['shoulders', 'Shoulders', ['delts', 'reardelts', 'traps']],
  ['arms', 'Arms', ['biceps', 'triceps', 'forearms']],
  ['back', 'Back', ['lats', 'upperback', 'lowerback']],
  ['core', 'Core', ['abs', 'obliques']],
  ['quads', 'Quads', ['quads', 'adductors']],
  ['hams', 'Hamstrings', ['hams']],
  ['glutes', 'Glutes', ['glutes']],
  ['calves', 'Calves', ['calves']],
  ['neck', 'Neck', ['neck']],
];
const ENERGY = [[1, 'Drained'], [2, 'OK'], [3, 'Fired up']];
export const DAYS = {
  green: { label: 'Green day', line: 'Fully charged. Go after it - this is a day to push for reps and PRs.' },
  yellow: { label: 'Yellow day', line: 'Normal day. Do the plan with clean reps; skip the extra sets if they feel slow.' },
  red: { label: 'Red day', line: 'Take it easy: the short version, weights eased a little, perfect technique. Eat and sleep big.' },
};

const C = () => { if (!S.checkin || typeof S.checkin !== 'object') S.checkin = {}; return S.checkin; };
export const checkinOf = (k = dayKey()) => C()[k] || null;
const draft = {};   // today's taps before Done (kept off the saved data until then)

// sleep: at goal 2, okay 1, under 6.5 h 0 (not logged counts as okay)
function sleepPts() {
  const n = nightOf();
  if (!n) return 1;
  const m = nightMins(n);
  const goal = (Number(S.sleep.goal) || 9) * 60;
  return m >= goal - 10 ? 2 : m >= 6.5 * 60 ? 1 : 0;
}
export function scoreOf(c) {
  if (!c) return null;
  if (c.pain) return 'red';
  const sore = (c.sore || []).length;
  const pts = sleepPts() + (Number(c.energy) || 2) - 1 + (sore === 0 ? 2 : sore <= 2 ? 1 : 0);
  return pts >= 5 ? 'green' : pts >= 3 ? 'yellow' : 'red';
}
export const readiness = (k = dayKey()) => { const c = checkinOf(k); return c ? c.day || scoreOf(c) : null; };
// muscle keys marked sore today (for the AI workout builder)
export function soreMuscles(k = dayKey()) {
  const c = checkinOf(k);
  if (!c) return [];
  return AREAS.filter(([id]) => (c.sore || []).includes(id)).flatMap(([, , ms]) => ms);
}
export const soreNames = (k = dayKey()) => { const c = checkinOf(k); return c ? AREAS.filter(([id]) => (c.sore || []).includes(id)).map(([, l]) => l) : []; };

// The morning card on Today (until it's done, 4 AM - 2 PM)
export function checkinCard(now = new Date()) {
  const k = dayKey(now);
  const h = now.getHours();
  if (checkinOf(k) || (!draft[k] && (h < 4 || h >= 14))) return '';
  const d = draft[k] || (draft[k] = { sore: [], energy: 0, pain: false });
  const n = nightOf();
  const sleepTxt = n ? `${icon('moon', 14)} <span>Last night <b>${hm(nightMins(n))}</b></span>` : `${icon('moon', 14)} <span>Sleep not logged yet - it counts as okay.</span>`;
  return `<div class="ci">
    <p class="ci-sleep">${sleepTxt}</p>
    <div class="ci-q">Energy</div>
    <div class="ci-chips" role="group" aria-label="Energy">${ENERGY.map(([v, l]) => `<button type="button" class="btn chip ${d.energy === v ? 'on' : ''}" data-act="ci-energy" data-v="${v}" aria-pressed="${d.energy === v}">${l}</button>`).join('')}</div>
    <div class="ci-q">Sore anywhere? <span class="muted small">tap all that apply</span></div>
    <div class="ci-chips wrap" role="group" aria-label="Sore areas">${AREAS.map(([id, l]) => `<button type="button" class="btn chip ${d.sore.includes(id) ? 'on' : ''}" data-act="ci-sore" data-id="${id}" aria-pressed="${d.sore.includes(id)}">${l}</button>`).join('')}
      <button type="button" class="btn chip ci-pain ${d.pain ? 'on' : ''}" data-act="ci-pain" aria-pressed="${d.pain}">Joint pain</button></div>
    <div class="btn-row">${btn('Done', 'ci-done', { cls: 'primary grow', disabled: !d.energy })}</div>
  </div>`;
}

// One line for the Training card once it's done
export function readinessLine(k = dayKey()) {
  const c = checkinOf(k);
  if (!c) return '';
  const day = c.day || scoreOf(c);
  const sore = soreNames(k);
  return `<div class="rd-line rd-${day}"><span class="rd-dot" aria-hidden="true"></span><span><b>${DAYS[day].label}.</b> ${DAYS[day].line}${sore.length ? ` Sore: ${esc(sore.join(', ').toLowerCase())}.` : ''}${c.pain ? ' <b>Joint pain: tell your athletic trainer before you lift or practice.</b>' : ''}</span><button class="link-btn" data-act="ci-redo" aria-label="Redo the morning check-in">redo</button></div>`;
}

on({
  'ci-energy': (el) => { const d = draft[dayKey()]; if (!d) return; d.energy = Number(el.dataset.v); buzz(HAPTIC.press); rerender(); },
  'ci-sore': (el) => {
    const d = draft[dayKey()]; if (!d) return;
    const i = d.sore.indexOf(el.dataset.id);
    if (i >= 0) d.sore.splice(i, 1); else d.sore.push(el.dataset.id);
    buzz(HAPTIC.press); rerender();
  },
  'ci-pain': () => { const d = draft[dayKey()]; if (!d) return; d.pain = !d.pain; buzz(HAPTIC.press); rerender(); },
  'ci-done': () => {
    const k = dayKey();
    const d = draft[k];
    if (!d || !d.energy) { toast('Pick your energy first', 'warn'); return; }
    const c = { energy: d.energy, sore: d.sore.slice(), pain: d.pain, t: Date.now() };
    c.day = scoreOf(c);
    C()[k] = c;
    // keep about 3 months
    const keys = Object.keys(C()).sort();
    for (const old of keys.slice(0, Math.max(0, keys.length - 92))) delete C()[old];
    delete draft[k];
    save(); buzz(HAPTIC.success);
    toast(`${DAYS[c.day].label}${c.day === 'red' ? ' - easy does it' : c.day === 'green' ? ' - go get it' : ''}`, c.day === 'red' ? 'warn' : 'check');
    rerender();
  },
  'ci-redo': () => {
    const k = dayKey(); const c = checkinOf(k);
    if (c) draft[k] = { sore: (c.sore || []).slice(), energy: c.energy, pain: !!c.pain };
    delete C()[k]; save(); rerender();
  },
});

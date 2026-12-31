// A bit of celebration for real wins: finishing a workout and reaching the day's calorie goal.
// A pixel firework burst (drawn on a low-res canvas scaled up, so every spark is a crisp square; sparks blink
// out instead of fading), a short 8-bit chime, and a buzz. Reduce Motion skips the burst; the message still shows.
// The calorie one fires once a day, the moment a log takes today's total past the goal.
import { S, save, totals, targets } from './store.js';
import { dayKey, fmt, buzz, esc } from './util.js';
import { tune } from './ui.js';
import { icon } from './icons.js';

const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
export const cheerOn = () => S.settings.cheer !== false;
const soundOn = () => S.settings.cheerSound !== false;

const PAL = ['#ffa53c', '#ffd98e', '#f6e3c4', '#7fd8ff', '#b9cf72', '#ff8a6a'];
const PX = 4;   // CSS px per spark pixel

// One or more bursts. at: [{ x, y }] in CSS px (defaults around the upper middle of the screen)
let live = null;
export function burst(at, { sparks = 56 } = {}) {
  if (reduce() || !cheerOn()) return;
  const W = innerWidth, H = innerHeight;
  const cw = Math.ceil(W / PX), ch = Math.ceil(H / PX);
  if (!live) {
    const cv = document.createElement('canvas');
    cv.className = 'cheer-cv'; cv.setAttribute('aria-hidden', 'true');
    cv.width = cw; cv.height = ch;
    document.body.appendChild(cv);
    live = { cv, g: cv.getContext('2d'), parts: [], t0: performance.now(), last: performance.now(), raf: 0 };
  }
  const now = performance.now();
  (at || [{ x: W * 0.5, y: H * 0.3 }]).forEach((p, i) => {
    const bx = p.x / PX, by = p.y / PX, delay = i * 170;
    for (let k = 0; k < sparks; k++) {
      const a = (k / sparks) * Math.PI * 2 + Math.random() * 0.3;
      const sp = 20 + Math.random() * 36;                       // spark pixels per second
      live.parts.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 14, born: now + delay,
        life: 900 + Math.random() * 650, c: PAL[(k + i * 2) % PAL.length], big: Math.random() < 0.35 });
    }
  });
  if (!live.raf) live.raf = requestAnimationFrame(step);
}
function step(now) {
  const L = live; if (!L) return;
  const dt = Math.min(0.05, (now - L.last) / 1000); L.last = now;
  const g = L.g; g.clearRect(0, 0, L.cv.width, L.cv.height);
  let alive = 0;
  for (const p of L.parts) {
    if (now < p.born) { alive++; continue; }
    const age = now - p.born;
    if (age > p.life) continue;
    alive++;
    p.vy += 30 * dt; p.vx *= 0.985; p.vy *= 0.985;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const u = age / p.life;
    if (u > 0.7 && Math.floor(age / 70) % 2) continue;          // blink out at the end
    const s = p.big && u < 0.55 ? 2 : 1;
    g.fillStyle = p.c;
    g.fillRect(Math.round(p.x), Math.round(p.y), s, s);
    if (p.big && u < 0.3) { g.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 0.5, 1, 1); g.fillRect(Math.round(p.x) + s, Math.round(p.y) + 0.5, 1, 1); }
  }
  if (alive) L.raf = requestAnimationFrame(step);
  else { L.cv.remove(); live = null; }
}

const TUNES = {
  workout: [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.24]],
  pr: [[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.08], [1319, 0.28]],
  cal: [[784, 0.08], [988, 0.08], [1175, 0.08], [1568, 0.26]],
  sleep: [[392, 0.12], [523, 0.12], [659, 0.12], [784, 0.34]],
};
// PR songs: pick one in Control Panel > Appearance (all original little square-wave tunes)
export const PR_SONGS = [
  ['fanfare', 'Fanfare', [[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.08], [1319, 0.28]]],
  ['kickoff', 'Kickoff', [[392, 0.09], [523, 0.09], [659, 0.09], [784, 0.18], [659, 0.09], [784, 0.32]]],
  ['endzone', 'End zone run', [[523, 0.05], [587, 0.05], [659, 0.05], [698, 0.05], [784, 0.05], [880, 0.05], [988, 0.05], [1047, 0.3]]],
  ['arcade', 'Arcade win', [[784, 0.07], [988, 0.07], [1175, 0.07], [1568, 0.07], [1175, 0.07], [1568, 0.3]]],
  ['levelup', 'Level up', [[523, 0.07], [784, 0.07], [659, 0.07], [1047, 0.07], [784, 0.07], [1319, 0.3]]],
  ['bighit', 'Big hit', [[196, 0.1], [262, 0.1], [196, 0.07], [392, 0.12], [523, 0.32]]],
];
export const prSong = () => (PR_SONGS.find((x) => x[0] === S.settings.prSong) || PR_SONGS[0])[2];
const BUZZ = { workout: [14, 70, 22], pr: [14, 60, 14, 60, 14, 60, 40], cal: [12, 50, 12, 90, 30], sleep: [10, 90, 24] };
export function chime(kind) {
  if (cheerOn() && soundOn()) tune(kind === 'pr' ? prSong() : TUNES[kind] || TUNES.workout, kind === 'sleep' ? 0.05 : 0.07);
  buzz(BUZZ[kind] || BUZZ.workout);
}

// The workout's own summary window is the message; this adds the burst over it and the chime
export function cheerWorkout(big = false) {
  chime(big ? 'pr' : 'workout');
  const W = innerWidth, H = innerHeight;
  burst(big ? [{ x: W * 0.5, y: H * 0.2 }, { x: W * 0.22, y: H * 0.32 }, { x: W * 0.78, y: H * 0.3 }] : [{ x: W * 0.3, y: H * 0.22 }, { x: W * 0.7, y: H * 0.26 }]);
}

// A banner across the top that goes away by itself (or on a tap)
let banTimer = 0;
export function banner(title, sub, ico = 'trophy') {
  document.querySelectorAll('.cheer-ban').forEach((b) => b.remove());
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'cheer-ban'; b.setAttribute('role', 'status');
  b.innerHTML = `<span class="cb-ico">${icon(ico, 32)}</span><span class="cb-txt"><b>${esc(title)}</b><span>${esc(sub)}</span></span>`;
  const close = () => { clearTimeout(banTimer); b.classList.add('out'); setTimeout(() => b.remove(), reduce() ? 0 : 260); };
  b.addEventListener('click', close);
  document.body.appendChild(b);
  clearTimeout(banTimer); banTimer = setTimeout(close, 4200);
  return b;
}

// ---- calorie goal: once a day, when a log crosses it ----
function calState(k) { const t = totals(k).cal, goal = targets(k).cal; return { t, goal, over: goal > 0 && t >= goal }; }
export function checkCalGoal() {
  if (!S.setupDone) return;
  const k = dayKey();
  if (S.cheer && S.cheer.cal === k) return;
  const d = S.days && S.days[k];
  if (!d || !d.food || !d.food.length) return;
  const { t, goal, over } = calState(k);
  if (!over) return;
  S.cheer = { ...(S.cheer || {}), cal: k };
  save();
  if (!cheerOn()) return;
  chime('cal');
  const b = banner('Calorie goal hit!', `${fmt(Math.round(t))} of ${fmt(Math.round(goal))} today. That's how the bulk works.`, 'burger');
  const r = b.getBoundingClientRect();
  burst([{ x: r.left + r.width * 0.2, y: r.bottom + 46 }, { x: r.left + r.width * 0.8, y: r.bottom + 60 }], { sparks: 48 });   // below the banner, so its words stay clear
}

// Already past the goal when the app opens (logged on another device, or before this version)? Don't cheer late.
let started = false;
export function startCheer() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const k = dayKey();
  if (S.setupDone && !(S.cheer && S.cheer.cal === k) && calState(k).over) S.cheer = { ...(S.cheer || {}), cal: k };
  let t = 0;
  window.addEventListener('macros:save', () => { clearTimeout(t); t = setTimeout(checkCalGoal, 250); });
}

// Morning: slept your goal (sleep.js calls this once a morning)
export function cheerSleep(slept, streak = 0) {
  chime('sleep');
  if (!cheerOn()) return;
  const b = banner(`Slept ${slept} - goal hit!`, streak > 1 ? `${streak} nights in a row. That's when muscle gets built.` : 'That\'s when muscle gets built. Same time tonight?', 'moon');
  const r = b.getBoundingClientRect();
  burst([{ x: r.left + r.width * 0.5, y: r.bottom + 50 }], { sparks: 40 });
}


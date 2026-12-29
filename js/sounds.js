// Sleep Sounds: play one sound or a mix of any of them, each with its own volume, plus a master volume, a sleep
// timer that fades out, ready-made mixes and your own saved ones. The app remembers your last mix.
//
// How it plays on iPhone: Web Audio goes quiet when the screen locks, but an <audio> element keeps going (and it
// plays even with the silent switch on). So the mix is rendered into one seamless 60-second WAV loop (by
// soundworker.js) and looped in an <audio> element. A change to the mix renders a new loop, which a second element
// picks up at the same spot before the first one stops, so the sound doesn't cut out. The lock screen gets
// play/pause/stop through Media Session, and the sleep timer swaps in a version that fades to silence.
import { S, save } from './store.js';
import { win, group, btn, on, rerender, toast, promptBox, confirmBox } from './ui.js';
import { icon } from './icons.js';
import { esc, buzz, HAPTIC } from './util.js';
import { SOUNDS, CATS, PRESETS, BY_ID, LOOP, render as renderHere, silence } from './soundgen.js';
import { soundIco } from './soundart.js';
import { startBusy, busyState, busyStrip } from './wait.js';

const TIMERS = [0, 15, 30, 45, 60, 90, 120];   // minutes
const FADE = 60;                                // seconds of fade-out at the end of the timer
const LAST_URL = './__sleep-sounds/last.wav';   // the last mix, kept so tonight's sounds start right away
const STORE = 'sleep-sounds';

export function soundCfg() {
  const s = S.sleep;
  if (!s.snd) s.snd = { mix: {}, vol: {}, master: 80, timer: 0, saved: [] };
  const c = s.snd;
  if (!c.mix) c.mix = {};
  if (!c.vol) c.vol = {};
  if (!Array.isArray(c.saved)) c.saved = [];
  for (const id of Object.keys(c.mix)) if (!BY_ID[id] || !(c.mix[id] > 0)) delete c.mix[id];
  return c;
}
const partsOf = (mix = soundCfg().mix) => Object.entries(mix).filter(([id, v]) => BY_ID[id] && v > 0).map(([id, v]) => ({ id, v: Math.round(v) })).sort((a, b) => (a.id < b.id ? -1 : 1));
const keyOf = (parts, master) => JSON.stringify([parts.map((p) => [p.id, p.v]), master]);
const sameSet = (a, b) => { const ka = Object.keys(a).filter((k) => a[k] > 0).sort(), kb = Object.keys(b).filter((k) => b[k] > 0).sort(); return ka.length === kb.length && ka.every((k, i) => k === kb[i]); };

export function mixLabel(mix = soundCfg().mix) {
  const ids = Object.keys(mix).filter((id) => BY_ID[id] && mix[id] > 0);
  if (!ids.length) return '';
  const named = soundCfg().saved.find((m) => sameSet(m.mix, mix)) || PRESETS.find((p) => sameSet(p.mix, mix));
  if (named) return named.name;
  const names = ids.sort((a, b) => mix[b] - mix[a]).map((id) => BY_ID[id].name);
  return names.length <= 3 ? names.join(' + ') : `${names.slice(0, 2).join(' + ')} + ${names.length - 2} more`;
}

// ---------------- the player ----------------
const P = { on: false, paused: false, busy: false, key: '', endAt: 0, left: 0, fading: false };
let els = null, cur = 0, swapping = false, unlocked = false, silentUrl = '';
let worker, wseq = 0;
const pending = new Map();

function makeWorker() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./soundworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      if (e.data.prog) { if (p.onProg) p.onProg(e.data.prog); return; }   // how far along it is
      pending.delete(e.data.id);
      if (e.data.err) p.reject(new Error(e.data.err)); else p.resolve(e.data.wav);
    };
    worker.onerror = (e) => {   // the worker couldn't start: make the sounds on the page instead
      e.preventDefault();
      worker = null;
      for (const [id, p] of pending) { pending.delete(id); here(p.req, p.onProg).then(p.resolve, p.reject); }
    };
  } catch (err) { worker = null; }
  return worker;
}
const here = (req, onProg) => new Promise((res, rej) => setTimeout(() => { try { res(renderHere(req, onProg)); } catch (err) { rej(err); } }, 20));
function renderMix(req, onProg) {
  const w = makeWorker();
  if (!w) return here(req, onProg);
  return new Promise((resolve, reject) => {
    const id = ++wseq;
    pending.set(id, { resolve, reject, req, onProg });
    w.postMessage({ id, req });
  });
}

function audioEls() {
  if (els) return els;
  els = [0, 1].map(() => {
    const a = document.createElement('audio');
    a.preload = 'auto'; a.loop = true;
    a.setAttribute('playsinline', ''); a.setAttribute('webkit-playsinline', '');
    a.className = 'ss-audio';
    a.addEventListener('pause', () => { if (!swapping && a === els[cur] && P.on && !P.paused && !a.ended) { P.paused = true; pauseTimer(); refresh(); } });
    a.addEventListener('play', () => { if (!swapping && a === els[cur] && P.on && P.paused) { P.paused = false; resumeTimer(); refresh(); } });
    a.addEventListener('ended', () => { if (a === els[cur] && P.fading) stopSounds(); });
    a.addEventListener('timeupdate', checkTimer);
    document.body.appendChild(a);
    return a;
  });
  return els;
}
function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* not supported */ } }

// Must run inside the tap: iPhone only lets an element play with sound after a tap has started it once
function unlock() {
  const [a, b] = audioEls();
  session('playback');
  if (unlocked) return;
  unlocked = true;
  silentUrl = URL.createObjectURL(new Blob([silence()], { type: 'audio/wav' }));
  for (const el of [b, a]) { el.src = silentUrl; const pr = el.play(); if (pr && pr.catch) pr.catch(() => {}); }
}

const loaded = (el) => new Promise((resolve, reject) => {
  if (el.readyState >= 1) return resolve();
  const done = (ok) => { el.removeEventListener('loadedmetadata', yes); el.removeEventListener('error', no); clearTimeout(t); ok ? resolve() : reject(new Error('audio failed to load')); };
  const yes = () => done(true), no = () => done(false);
  const t = setTimeout(() => done(el.readyState >= 1), 8000);
  el.addEventListener('loadedmetadata', yes); el.addEventListener('error', no);
});

// Hand over to the other element, starting at the same point in the loop
async function swapTo(url, { loop = true, at = null } = {}) {
  const old = els[cur], nxt = els[1 - cur];
  const t0 = performance.now(), from = at != null ? at : (P.key && !old.paused && old.loop ? old.currentTime : 0);
  swapping = true;
  try {
    nxt.loop = loop;
    nxt.src = url;
    await loaded(nxt);
    try { nxt.currentTime = at != null ? at : (from + (performance.now() - t0) / 1000) % LOOP; } catch (e) { /* not seekable yet */ }
    if (!P.paused) await nxt.play();
    cur = 1 - cur;
    old.pause();
    const prev = old.dataset.url;
    old.dataset.url = '';
    nxt.dataset.url = url;
    if (prev) setTimeout(() => URL.revokeObjectURL(prev), 2000);
  } finally { swapping = false; }
}

async function loopFor(parts, key, onProg) {
  try {
    const c = await caches.open(STORE), hit = await c.match(LAST_URL);
    if (hit && hit.headers.get('x-mix') === key) return await hit.arrayBuffer();
  } catch (e) { /* no cache: just make it */ }
  return renderMix({ parts, master: soundCfg().master }, onProg);
}
let keepTimer = 0;
function keepLast(wav, key) {   // save the settled mix (not every slider step) so it starts instantly next time
  clearTimeout(keepTimer);
  keepTimer = setTimeout(async () => {
    try { const c = await caches.open(STORE); await c.put(LAST_URL, new Response(new Blob([wav], { type: 'audio/wav' }), { headers: { 'content-type': 'audio/wav', 'x-mix': key } })); } catch (e) { /* storage full or blocked */ }
  }, 2500);
}

let rendering = false, again = false, making = null, playingIds = new Set();
async function update() {
  if (!P.on) return;
  if (rendering) { again = true; return; }
  rendering = true;
  try {
    for (;;) {
      again = false;
      const c = soundCfg(), parts = partsOf(c.mix);
      if (!parts.length) { stopSounds(); break; }
      const key = keyOf(parts, c.master);
      if (key === P.key && !P.fading) break;
      if (!P.key) P.busy = true;
      // progress for the sounds being added: on their tiles, on the player bar and in its status line
      const job = startBusy('ss-make', { label: 'Getting sounds ready', to: 0.9, ms: 1200 });
      making = new Set(parts.map((p) => p.id).filter((id) => !playingIds.has(id)));
      refresh();
      let wav;
      try {
        wav = await loopFor(parts, key, (pr) => job.set(pr.label ? `Making ${pr.label}` : 'Mixing', pr.p, pr.next));
        if (!P.on) break;
        if (again && P.key) continue;   // already changed again: make the newer one instead
        job.set('Starting', 1);
        await swapTo(URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })), { loop: true });
      } finally { job.end(); making = null; }
      playingIds = new Set(parts.map((p) => p.id));
      P.key = key; P.fading = false; P.busy = false;
      keepLast(wav, key);
      media();
      refresh();
      if (!again) break;
    }
  } catch (err) {
    console.error('sleep sounds', err);
    if (!P.key) { P.on = false; toast('Couldn\'t start the sound - tap Play again', 'warn'); }
  } finally { rendering = false; P.busy = false; making = null; refresh(); }
}

export function playSounds() {
  const c = soundCfg();
  if (!partsOf(c.mix).length) { toast('Pick a sound first', 'warn'); return; }
  unlock();
  const resume = P.on && P.key;
  P.on = true; P.paused = false;
  if (resume) { const pr = els[cur].play(); if (pr && pr.catch) pr.catch(() => {}); resumeTimer(); }
  else startTimer();
  media();
  refresh();
  update();
}
export function pauseSounds() {
  if (!P.on) return;
  P.paused = true;
  if (els) els[cur].pause();
  pauseTimer(); media(); refresh();
}
export function stopSounds() {
  const was = P.on;
  Object.assign(P, { on: false, paused: false, busy: false, key: '', endAt: 0, left: 0, fading: false });
  playingIds = new Set();
  if (els) for (const e of els) { e.pause(); const u = e.dataset.url; if (u) { e.dataset.url = ''; setTimeout(() => URL.revokeObjectURL(u), 2000); } }
  session('auto');
  try { if (navigator.mediaSession) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } } catch (e) { /* ignore */ }
  if (was) refresh();
}
export const soundsOn = () => P.on;
export const _player = P;   // for tests
export const soundsPlaying = () => P.on && !P.paused;

let hooked = false;
function media() {
  const ms = navigator.mediaSession;
  if (!ms) return;
  try {
    if (P.on && typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({ title: mixLabel() || 'Sleep sounds', artist: 'Sleep sounds', album: 'Macros',
        artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] });
    }
    ms.playbackState = P.on ? (P.paused ? 'paused' : 'playing') : 'none';
    if (!hooked) {
      hooked = true;
      const set = (a, fn) => { try { ms.setActionHandler(a, fn); } catch (e) { /* not supported */ } };
      set('play', () => playSounds());
      set('pause', () => pauseSounds());
      set('stop', () => stopSounds());
      for (const a of ['seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']) set(a, null);
    }
  } catch (e) { /* ignore */ }
}

// ---------------- sleep timer ----------------
function startTimer() { const m = soundCfg().timer; P.fading = false; P.left = 0; P.endAt = m > 0 ? Date.now() + m * 60000 : 0; }
function pauseTimer() { if (P.endAt) { P.left = Math.max(1000, P.endAt - Date.now()); P.endAt = 0; } }
function resumeTimer() { if (P.left) { P.endAt = Date.now() + P.left; P.left = 0; } }
let fadeReq = 0;
async function startFade(left) {
  P.fading = true;
  const my = ++fadeReq, c = soundCfg(), el = els[cur];
  const secs = Math.max(5, Math.min(FADE, left / 1000));
  try {
    const wav = await renderMix({ parts: partsOf(c.mix), master: c.master, from: (el.currentTime + 0.5) % LOOP, secs, fade: true });
    if (!P.on || !P.fading || my !== fadeReq) return;
    await swapTo(URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })), { loop: false, at: 0 });
  } catch (err) { console.error('fade', err); }
}
function checkTimer() {
  if (!P.on) return;
  if (!P.paused && P.endAt) {
    const left = P.endAt - Date.now();
    if (left <= FADE * 1000 && !P.fading) startFade(left);
    if (left < -8000) { stopSounds(); return; }   // the fade didn't get to play: stop anyway
  }
  tickText();
}
setInterval(checkTimer, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkTimer(); refresh(); } });

const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };
function statusText() {
  const job = busyState('ss-make');
  if (job && (P.busy || (making && making.size))) return job.real ? `${job.label} · ${Math.round(job.shown * 100)}%` : job.label;
  if (P.busy) return 'Getting sounds ready...';
  if (!P.on) return partsOf().length ? 'Tap play to start' : 'Tap a sound to start';
  if (P.paused) return P.left ? `Paused · ${mmss(P.left)} left on the timer` : 'Paused';
  if (P.fading) return 'Fading out...';
  return P.endAt ? `Playing · stops in ${mmss(P.endAt - Date.now())}` : 'Playing';
}

// ---------------- keeping the screen in step without redrawing it (a redraw would drop a slider mid-drag) ----------------
function tickText() {
  for (const el of document.querySelectorAll('.ss-status')) el.textContent = statusText();
}
function refresh() {
  const playing = P.on && !P.paused;
  const busyNow = !!(P.busy || (making && making.size));
  for (const b of document.querySelectorAll('.ss-play')) {
    b.dataset.act = playing ? 'ss-pause' : 'ss-play';
    b.classList.toggle('on', playing && !P.busy);
    b.classList.toggle('making', P.busy);
    b.setAttribute('aria-label', P.busy ? 'Getting sounds ready' : playing ? 'Pause' : 'Play');
    b.innerHTML = icon(P.busy ? 'hourglass' : playing ? 'pause' : 'play', 24);
  }
  for (const n of document.querySelectorAll('.ss-now')) { n.classList.toggle('live', P.on); n.classList.toggle('making', busyNow); }
  for (const t of document.querySelectorAll('.ss-tile')) t.classList.toggle('making', !!(making && making.has(t.dataset.id)));
  for (const n of document.querySelectorAll('.ss-label')) n.textContent = mixLabel() || 'Nothing picked yet';
  tickText();
  const t = document.getElementById('tray-snd');
  if (t) t.innerHTML = trayIcon();
}
export const trayIcon = () => (P.on ? icon('speaker', 14) : '');

// ---------------- screen ----------------
function nowBar() {
  const playing = P.on && !P.paused;
  const busyNow = !!(P.busy || (making && making.size));
  return `<div class="ss-now sunken ${P.on ? 'live' : ''} ${busyNow ? 'making' : ''}">
    <button class="btn ss-play ${playing && !P.busy ? 'on' : ''} ${P.busy ? 'making' : ''}" data-act="${playing ? 'ss-pause' : 'ss-play'}" aria-label="${P.busy ? 'Getting sounds ready' : playing ? 'Pause' : 'Play'}">${icon(P.busy ? 'hourglass' : playing ? 'pause' : 'play', 24)}</button>
    <div class="ss-np"><b class="ss-label">${esc(mixLabel() || 'Nothing picked yet')}</b><span class="ss-status muted small" data-busy-label="ss-make">${statusText()}</span></div>
    <button class="btn ss-stop" data-act="ss-stop">Stop</button>
    <div class="ss-prog">${busyStrip('ss-make')}</div>
  </div>`;
}

export function renderSounds() {
  const c = soundCfg();
  const tile = (s) => {
    const v = c.mix[s.id];
    const onNow = v > 0;
    return `<div class="ss-tile ${onNow ? 'on' : ''} ${making && making.has(s.id) ? 'making' : ''}" data-id="${s.id}">
      <button class="ss-tog" data-act="ss-tog" data-id="${s.id}" aria-pressed="${onNow}" title="${esc(s.desc)}">${soundIco(s.id, 32)}<span class="ss-name">${esc(s.name)}</span></button>
      ${onNow ? `<input type="range" class="ss-vol" min="1" max="100" step="1" value="${Math.round(v)}" data-input="ss-vol" data-change="ss-keep" data-id="${s.id}" aria-label="${esc(s.name)} volume">` : ''}
      ${onNow ? `<div class="ss-tprog">${busyStrip('ss-make')}</div>` : ''}
    </div>`;
  };
  const tmin = (m) => (m ? (m < 60 ? `${m}m` : `${m / 60}h`) : 'Off');
  const has = partsOf(c.mix).length > 0;
  const saved = c.saved.map((m, i) => `<div class="ss-saved">
      <button class="btn chip ${sameSet(m.mix, c.mix) ? 'on' : ''}" data-act="ss-load" data-saved="${i}">${esc(m.name)}</button>
      <button class="btn ss-del" data-act="ss-del" data-i="${i}" aria-label="Delete ${esc(m.name)}">${icon('close', 8)}</button>
    </div>`).join('');
  return win('Sleep Sounds', `
    ${nowBar()}
    <label class="field ss-master"><span class="field-label">Volume</span>
      <input type="range" min="0" max="100" step="1" value="${c.master}" data-input="ss-master" data-change="ss-keep" aria-label="Volume"></label>
    ${group('Sleep timer', `<div class="chips seg ss-timer">${TIMERS.map((m) => `<button class="btn chip ${c.timer === m ? 'on' : ''}" data-act="ss-timer" data-v="${m}">${tmin(m)}</button>`).join('')}</div>
      <p class="muted small">${c.timer ? `Fades out over the last minute, then stops.` : 'Plays until you stop it.'}</p>`)}
    ${group('Mixes', `<div class="chips ss-mixes">${PRESETS.map((p) => `<button class="btn chip ss-mix ${sameSet(p.mix, c.mix) ? 'on' : ''}" data-act="ss-load" data-preset="${p.id}"><span class="ss-mix-ico" aria-hidden="true">${Object.keys(p.mix).slice(0, 2).map((id) => soundIco(id, 20)).join('')}</span><span>${esc(p.name)}</span></button>`).join('')}</div>
      ${saved ? `<div class="group-sub muted small">Your mixes</div><div class="chips ss-mine">${saved}</div>` : ''}
      <div class="btn-row">${btn('+ Save this mix', 'ss-save-mix', { disabled: !has })}${has ? btn('Clear', 'ss-clear') : ''}</div>`)}
    ${CATS.map(([cat, label]) => group(label, `<div class="ss-grid">${SOUNDS.filter((s) => s.cat === cat).map(tile).join('')}</div>`)).join('')}
    ${group('Good to know', `<ul class="tips">
      <li>Tap any sounds to play them together, and slide to set each one's volume.</li>
      <li>Keeps playing with the screen locked and with the silent switch on. Pause or stop it from the lock screen.</li>
      <li>Every sound is made on your phone - no downloads, works offline. The first time a sound plays it takes a second to make.</li>
      <li>Delta and theta waves need headphones: each ear gets a slightly different tone.</li>
    </ul>`)}
  `, { ico: 'speaker' });
}

// The Sleep page's little player
export function soundsCard() {
  const c = soundCfg();
  return group('Sleep sounds', `${nowBar()}
    <div class="btn-row">${btn('Open sounds', 'nav', { ico: 'speaker', data: 'data-to="#/sounds"' })}${c.timer ? `<span class="muted small ss-tnote">Timer: ${c.timer < 60 ? `${c.timer} min` : `${c.timer / 60} h`}</span>` : ''}</div>`);
}

function setMix(mix) {
  const c = soundCfg();
  c.mix = { ...mix };
  for (const [id, v] of Object.entries(mix)) c.vol[id] = v;
  save();
}

on({
  'ss-play': () => { buzz(HAPTIC.press); playSounds(); },
  'ss-pause': () => { buzz(HAPTIC.tap); pauseSounds(); },
  'ss-stop': () => { buzz(HAPTIC.tap); stopSounds(); },
  'ss-tog': (el) => {
    const c = soundCfg(), id = el.dataset.id;
    if (!BY_ID[id]) return;
    buzz(HAPTIC.tap);
    if (c.mix[id] > 0) { c.vol[id] = c.mix[id]; delete c.mix[id]; }
    else c.mix[id] = c.vol[id] || 50;
    save();
    if (!partsOf(c.mix).length) stopSounds();
    else if (c.mix[id] > 0 && (!P.on || P.paused)) playSounds();   // tapping a sound plays it
    else update();
    rerender();
  },
  'ss-vol': (el) => {
    const c = soundCfg(), id = el.dataset.id;
    if (!(c.mix[id] > 0)) return;
    c.mix[id] = c.vol[id] = Number(el.value) || 1;
    for (const n of document.querySelectorAll('.ss-label')) n.textContent = mixLabel();
    update();
  },
  'ss-master': (el) => { soundCfg().master = Number(el.value); update(); },
  'ss-keep': () => save(),
  'ss-timer': (el) => {
    const c = soundCfg();
    c.timer = Number(el.dataset.v) || 0;
    save();
    if (P.on) {
      fadeReq++;
      const wasFading = P.fading;
      P.fading = false; P.left = 0;
      if (P.paused) { P.left = c.timer ? c.timer * 60000 : 0; P.endAt = 0; } else P.endAt = c.timer ? Date.now() + c.timer * 60000 : 0;
      if (wasFading) { P.key = ''; update(); }   // put the full loop back
    }
    rerender();
  },
  'ss-load': (el) => {
    const c = soundCfg();
    const m = el.dataset.preset ? PRESETS.find((p) => p.id === el.dataset.preset) : c.saved[Number(el.dataset.saved)];
    if (!m) return;
    buzz(HAPTIC.tap);
    setMix(m.mix);
    playSounds();
    rerender();
  },
  'ss-clear': () => { setMix({}); stopSounds(); rerender(); },
  'ss-save-mix': async () => {
    const c = soundCfg();
    if (!partsOf(c.mix).length) return;
    const name = await promptBox({ title: 'Save this mix', label: 'Name', value: '', placeholder: mixLabel() });
    if (name == null) return;
    const nm = (name.trim() || mixLabel()).slice(0, 30);
    const i = c.saved.findIndex((m) => m.name.toLowerCase() === nm.toLowerCase());
    const entry = { name: nm, mix: { ...c.mix } };
    if (i >= 0) c.saved[i] = entry; else c.saved.push(entry);
    save();
    toast(`Saved "${nm}"`);
    rerender();
  },
  'ss-del': async (el) => {
    const c = soundCfg(), m = c.saved[Number(el.dataset.i)];
    if (!m) return;
    if (!(await confirmBox(`Delete your mix "${esc(m.name)}"?`, 'Delete mix', 'Delete'))) return;
    c.saved.splice(Number(el.dataset.i), 1);
    save();
    rerender();
  },
});


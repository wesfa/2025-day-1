// Win9x-style UI building blocks + modal stack + action registry.
import { icon } from './icons.js';
import { busyButton } from './wait.js';
import { esc, clamp, r0 } from './util.js';
import { S, save, getEx } from './store.js';

// ---------- Exercise names ----------
// Any exercise name on screen is a link to its info window (demo, muscles, how-to): the 'ex-info' action in gym.js.
// inline: a name inside a line of text ("Squat · Bench · Row"), with a tall tap area that doesn't move the text.
export function exLink(id, { label, inline = false, cls = '' } = {}) {
  const name = label != null ? label : getEx(id).name;
  return `<button type="button" class="ex-link${inline ? ' inl' : ''}${cls ? ' ' + cls : ''}" data-act="ex-info" data-id="${esc(id)}" aria-label="${esc(name)}, exercise info">${esc(name)}</button>`;
}
export const exLinks = (ids, sep = ' · ') => ids.map((id) => exLink(id, { inline: true })).join(sep);

// ---------- Action registry (event delegation) ----------
// Any element with data-act="name" calls actions[name](el, event) on click.
// Inputs/selects with data-change="name" call actions[name](el, event) on change.
export const actions = {};
export function on(map) { Object.assign(actions, map); }

let rerenderFn = () => {};
let navFn = (hash) => { location.hash = hash; };
export function setNavigate(fn) { navFn = fn; }
// Navigate without the async hashchange closing dialogs opened right after
export function go(hash) { navFn(hash); }
export function setRerender(fn) { rerenderFn = fn; }
export function rerender() { rerenderFn(); }

// ---------- Building blocks ----------
export function win(title, body, { ico = '', cls = '', close = '', id = '' } = {}) {
  return `
  <section class="win ${cls}" ${id ? `id="${id}"` : ''}>
    <header class="titlebar">
      ${ico ? `<span class="tb-ico">${icon(ico, 16)}</span>` : ''}
      <span class="tb-title">${title}</span>
      <span class="tb-btns">
        ${close ? `<button class="tb-btn" data-act="${close}" aria-label="Close">${icon('close', 8)}</button>` : `<span class="tb-btn deco">${icon('min', 8)}</span><span class="tb-btn deco">${icon('max', 8)}</span>`}
      </span>
    </header>
    <div class="win-body">${body}</div>
  </section>`;
}

export function group(label, body, { cls = '', right = '', hint: h = null } = {}) {
  const q = h ? hintQ(h[0]) : '';
  return `<section class="group ${cls} ${right ? 'has-right' : ''}"><div class="group-title">${label}${q}</div>${right ? `<div class="group-right">${right}</div>` : ''}${h ? hint(h[0], h[1]) : ''}${body}</section>`;
}

// How-to tips show once as a balloon you can close; after that a small "?" in the section header brings it back
const hintSeen = (id) => !!(S.hints && S.hints[id]);
export function hint(id, html) {
  if (hintSeen(id)) return '';
  return `<div class="hint" role="note"><span class="hint-i" aria-hidden="true">?</span><div class="hint-t">${html}</div><button class="hint-x" data-act="hint-x" data-id="${id}" aria-label="Got it - hide this tip">${icon('close', 8)}</button></div>`;
}
export function hintQ(id) {
  return hintSeen(id) ? `<button class="hint-q" data-act="hint-q" data-id="${id}" aria-label="Show the tip">?</button>` : '';
}

// Segmented Win95 progress bar
// cap: going past max is a problem (turns red). Off for goals where more is fine (fiber, potassium).
export function bar(value, max, { cls = '', label = '', cap = true } = {}) {
  value = Number.isFinite(value) ? value : 0;
  const pct = max > 0 ? clamp((value / max) * 100, 0, 100) : 0;
  const over = cap && max > 0 && value > max * 1.05;
  return `<div class="progress ${cls} ${over ? 'over' : ''}" role="progressbar" aria-valuenow="${r0(value)}" aria-valuemax="${r0(max)}" ${label ? `aria-label="${esc(label)}"` : ''}><div class="fill" style="width:${pct}%;--pw:${pct}%${pct > 0 ? ';--pmin:8px' : ''}"></div></div>`;
}

export function btn(label, act, { cls = '', data = '', ico = '', type = 'button', disabled = false } = {}) {
  if (/^\+ /.test(label) && !/\bprimary\b/.test(cls)) cls += ' add-act';   // every "+ Add ..." looks the same: amber outline
  const inner = `${ico ? icon(ico, 16) : ''}${ico && label ? '<span>' + label + '</span>' : label}`;
  const busy = busyButton(act, inner, disabled);   // its job is still running (the screen was redrawn mid-job)
  if (busy) return `<button type="${type}" class="btn busy ${cls}" data-act="${act}" ${data} ${busy.attrs}>${busy.inner}</button>`;
  return `<button type="${type}" class="btn ${cls}" data-act="${act}" ${data} ${disabled ? 'disabled' : ''}>${inner}</button>`;
}

export function field(label, inner, { hint = '' } = {}) {
  return `<label class="field"><span class="field-label">${label}</span>${inner}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
}

export function numInput(name, value, { step = 'any', min = '', max = '', placeholder = '', cls = '', data = '' } = {}) {
  return `<input class="inp ${cls}" type="number" inputmode="decimal" step="${step}" ${min !== '' ? `min="${min}"` : ''} ${max !== '' ? `max="${max}"` : ''} name="${name}" value="${value ?? ''}" placeholder="${placeholder}" ${data}>`;
}

export function select(name, options, value, { data = '' } = {}) {
  return `<select class="inp" name="${name}" ${data}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}

export function dayPicker(name, days) {
  const L = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return `<div class="daypick">${L.map((l, i) => `<label class="daybox"><input type="checkbox" name="${name}" value="${i}" ${days.includes(i) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
}

export function formData(root) {
  const out = {};
  root.querySelectorAll('input, select, textarea').forEach((el) => {
    if (!el.name) return;
    if (el.type === 'checkbox') {
      if (el.value && el.value !== 'on') {
        out[el.name] = out[el.name] || [];
        if (el.checked) out[el.name].push(el.value);
      } else out[el.name] = el.checked;
    } else if (el.type === 'radio') {
      if (el.checked) out[el.name] = el.value;
    } else out[el.name] = el.value;
  });
  return out;
}

// ---------- Modals ----------
const stack = [];
const root = () => document.getElementById('modals');

export function openModal(render, opts = {}) {
  stack.push({ render, opts });
  drawModals();
  return stack.length;
}
export function closeModal() {
  const m = stack.pop();
  if (m && m.opts.onClose) m.opts.onClose();
  drawModals();
}
export function closeAllModals() {
  while (stack.length) stack.pop();
  drawModals();
}
export function modalOpen() { return stack.length > 0; }

// A redraw that starts while one is running (a field that loses focus mid-redraw fires its change handler) waits its turn
let drawing = false;
let drawAgain = false;
export function drawModals() {
  if (drawing) { drawAgain = true; return; }
  drawing = true;
  try { drawNow(); } finally { drawing = false; }
  if (drawAgain) { drawAgain = false; drawModals(); }
}
// A closed window leaves a copy behind for a moment that folds away (CSS .m-out), so closing has motion
// too - while the real stack is already updated (nothing waits on the animation). The copy can't be
// tapped and has no ids, so it never answers for the live window underneath.
// (It also drops the modal-wrap class, so nothing that looks for open windows can find it.)
function ghost(nodes) {
  if (!nodes.length || reduceMotion()) return;
  let box = document.getElementById('modal-ghosts');
  if (!box) { box = document.createElement('div'); box.id = 'modal-ghosts'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box); }
  for (const n of nodes) {
    const body = n.querySelector('.win-body');
    const top = body ? Number(body.dataset.st || body.scrollTop) : 0;   // moving the node resets its scroll
    n.classList.remove('m-in', 'modal-wrap'); n.classList.add('modal-ghost'); n.removeAttribute('data-modal');
    n.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    n.querySelectorAll('[data-act],[data-change],[data-input]').forEach((x) => { x.removeAttribute('data-act'); x.removeAttribute('data-change'); x.removeAttribute('data-input'); });
    box.appendChild(n);
    if (body) body.scrollTop = top;
    setTimeout(() => n.remove(), 200);
  }
}
// a new dialog's zoom frame starts on the control that was just tapped (falls back to the middle of the window)
let lastTap = null;
document.addEventListener('pointerdown', (e) => {
  const t = e.target && e.target.closest && e.target.closest('button, [data-act], a, label');
  lastTap = t ? { r: t.getBoundingClientRect(), at: Date.now() } : null;
}, { capture: true, passive: true });
function zoomFromTap(wrap) {
  if (!wrap || wrap.classList.contains('full') || !lastTap || Date.now() - lastTap.at > 500) return;
  const win = wrap.querySelector(':scope > .win'); if (!win) return;
  const w = win.getBoundingClientRect(); const t = lastTap.r;
  if (!w.width || !t.width) return;
  const z = [t.top - w.top, w.right - t.right, w.bottom - t.bottom, t.left - w.left].map(Math.round);
  wrap.style.setProperty('--z0', z.map((v) => `${v}px`).join(' '));
  wrap.style.setProperty('--z1', z.map((v) => `${Math.round(v / 2)}px`).join(' '));
  wrap.classList.add('zr');
}
const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function drawNow() {
  const el = root();
  if (!el) return;
  const prevCount = el.children.length;
  if (!stack.length) { ghost([...el.children]); el.innerHTML = ''; document.body.classList.remove('has-modal'); return; }
  document.body.classList.add('has-modal');
  // Keep scroll position of the top modal body across re-renders
  const prevBody = el.querySelector('.modal-wrap:last-child .win-body');
  const prevScroll = prevBody ? prevBody.scrollTop : 0;
  const gone = prevCount > stack.length ? [...el.children].slice(stack.length) : [];
  for (const g of gone) { const b = g.querySelector('.win-body'); if (b) b.dataset.st = b.scrollTop; }   // read before it's detached
  // only a window that has just opened gets the opening animation (a redraw of one already open doesn't)
  el.innerHTML = stack.map((m, i) => `<div class="modal-wrap ${m.opts.full ? 'full' : ''} ${i >= prevCount ? 'm-in' : ''}" style="z-index:${100 + i}" data-modal="${i}"><div class="modal-back" ${m.opts.sticky ? '' : 'data-act="modal-close"'}></div>${m.render()}</div>`).join('');
  ghost(gone);
  if (stack.length > prevCount) zoomFromTap(el.lastElementChild);
  if (prevCount === stack.length) {
    const body = el.querySelector('.modal-wrap:last-child .win-body');
    if (body) body.scrollTop = prevScroll;
  } else {
    const auto = el.querySelector('.modal-wrap:last-child [autofocus]');
    if (auto && !('ontouchstart' in window)) setTimeout(() => auto.focus(), 30);
  }
}

on({ 'modal-close': () => closeModal() });

// Win95 message box. Returns a promise of the clicked button value.
// stack: one full-width button per row (a menu); a button can carry a class: ['Remove', 'remove', 'danger']
export function msgBox({ title = 'Macros', text = '', ico = 'warn', buttons = [['OK', true]], stack = false }) {
  return new Promise((resolve) => {
    const id = 'mb' + Math.random().toString(36).slice(2, 7);
    on({
      // resolve BEFORE closing: closing fires onClose, which would resolve(false) first
      [id]: (el) => { resolve(el.dataset.v === 'true' ? true : el.dataset.v === 'false' ? false : el.dataset.v); closeModal(); },
    });
    openModal(() => win(esc(title), `
      <div class="msgbox"><div class="msgbox-ico">${icon(ico, 32)}</div><div class="msgbox-text">${text}</div></div>
      <div class="btn-row ${stack ? 'mb-stack' : 'mb-pair'}">${buttons.map(([l, v, c]) => `<button class="btn ${c || ''}" data-act="${id}" data-v="${v}">${l}</button>`).join('')}</div>`,
    { cls: 'dialog', close: 'modal-close', ico }), { sticky: true, onClose: () => resolve(false) });   // the title bar carries the same icon as every window
  });
}
// Cancel on the left, the answer on the right; an answer that throws something away is red
// (with no answer given, a question that starts "Delete ..." gets a Delete button instead of Yes)
export function confirmBox(text, title = 'Confirm', yes = '', ico = 'warn') {
  const verb = (String(text).match(/^(Delete|Remove|Replace|Restore|Turn off|Clear|Reset)\b/) || [])[1];
  const label = yes || verb || 'Yes';
  const bad = /^(delete|remove|clear|reset|erase|discard|replace)/i.test(label);
  return msgBox({ title, text, ico, buttons: [['Cancel', false], [label, true, bad ? 'danger-fill' : 'primary']] });
}

export function promptBox({ title = 'Macros', label = '', value = '', type = 'text', placeholder = '' }) {
  return new Promise((resolve) => {
    const id = 'pb' + Math.random().toString(36).slice(2, 7);
    on({
      [id]: (el) => {
        const v = el.dataset.v === 'ok' ? document.getElementById(id + '-in').value : null;
        resolve(v); closeModal();
      },
    });
    openModal(() => win(esc(title), `
      <form onsubmit="return false">
        ${field(label, `<input id="${id}-in" class="inp" type="${type}" ${type === 'number' ? 'inputmode="decimal" step="any"' : ''} value="${esc(value)}" placeholder="${esc(placeholder)}" autofocus>`)}
        <div class="btn-row mb-pair"><button type="button" class="btn" data-act="${id}" data-v="cancel">Cancel</button><button type="submit" class="btn primary" data-act="${id}" data-v="ok">OK</button></div>
      </form>`, { cls: 'dialog', close: 'modal-close' }), { sticky: true, onClose: () => resolve(null) });
  });
}

// ---------- Toast (balloon tip) ----------
let toastTimer;
let toastUndo = null;
// opts.undo: a function; the tip shows an Undo button for 5 seconds
export function toast(text, ico = 'check', opts = {}) {
  const el = document.getElementById('toast');
  if (!el) return;
  toastUndo = opts.undo || null;
  el.innerHTML = `${icon(ico, 16)}<span>${text}</span>${toastUndo ? '<button class="toast-undo" data-act="toast-undo">Undo</button>' : ''}`;
  el.classList.toggle('has-undo', !!toastUndo);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('show'); toastUndo = null; }, toastUndo ? 5000 : 2000);
}
on({
  'hint-x': (el) => { S.hints = { ...(S.hints || {}), [el.dataset.id]: 1 }; save(); rerender(); },
  'hint-q': (el) => { const h = { ...(S.hints || {}) }; delete h[el.dataset.id]; S.hints = h; save(); rerender(); },
  'toast-undo': () => {
    const fn = toastUndo; toastUndo = null;
    const el = document.getElementById('toast');
    clearTimeout(toastTimer); if (el) el.classList.remove('show');
    if (fn) fn();
  },
});

// ---------- Sound ----------
let ctx;
export function beep(freqs = [880, 660, 880], dur = 0.12) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    let t = ctx.currentTime;
    for (const f of freqs) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur);
      t += dur + 0.03;
    }
  } catch (e) { /* no audio */ }
}
// a little tune: [[freq, seconds], ...] played one after another (same unlocked audio as beep)
export function tune(notes, vol = 0.07) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    let t = ctx.currentTime + 0.01;
    for (const [f, d] of notes) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
      t += d + 0.02;
    }
  } catch (e) { /* no audio */ }
}
// iOS needs audio unlocked from a user gesture
export function unlockAudio() {
  if (ctx && ctx.state === 'running') return;   // every tap calls this: keep it free once audio is on
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { /* ignore */ }
}

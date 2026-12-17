// Phone vibrations.
//
// Android (and most browsers): the Vibration API.
// iPhone Safari has no vibrate(). Its only buzz is the "tick" a native switch (<input type=checkbox switch>, iOS 18+)
// plays when it flips. How we get that tick depends on the iOS version:
//   - up to iOS 26.4: clicking a hidden switch's <label> from script flips it, within a second of a real tap.
//   - iOS 26.5+: only a REAL tap can flip it. So when a finger lifts off a button, we slip an invisible <label> under
//     that spot; the tap's click lands on it, bubbles to the button as usual, and if the app asks for a buzz while
//     that click is running, the label gets a switch and the same real tap flips it: one tick.
//   - while dragging (swipe to delete): a finger that holds a switch and slides across its middle flips it, no tap
//     needed. Rows that want a tick mid-swipe get an invisible switch over them (dragSurface); when the swipe asks
//     for a tick we shift that switch so the finger's next move crosses its middle. A switch under the finger also
//     stops the page from scrolling, so swipe.js scrolls the page itself for touches that start on one.
// The technique for the iOS 26.5+ cases follows the open-source "vibration" library (MIT, ilyassesalama/vibration);
// this is our own smaller version of it, fitted to how this app handles taps.

const HOLD = 250;       // WebKit starts tracking a held switch 200ms after the touch starts
const WIDE = 4000;      // the drag switch is made this wide so no real swipe reaches its ends
const SIDES = [WIDE / 4, (WIDE * 3) / 4];

function detect() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'none';
  try { const f = localStorage.getItem('debug:haptics'); if (f) return f; } catch (e) { /* private mode */ }
  if (typeof navigator.vibrate === 'function') return 'vibrate';
  const ios = navigator.maxTouchPoints > 0 && window.CSS && CSS.supports('-webkit-touch-callout', 'none');
  if (!ios || !('switch' in HTMLInputElement.prototype)) return 'none';
  // Does a scripted label click still reach its control as a trusted click? (It stopped in iOS 26.5.)
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  label.appendChild(box);
  let trusted = false;
  box.addEventListener('click', (e) => { trusted = e.isTrusted; e.preventDefault(); });
  label.click();
  return trusted ? 'ios-old' : 'ios-tap';
}

export const engine = detect();
const isIOS = engine === 'ios-old' || engine === 'ios-tap';

const mkSwitch = (css) => {
  const s = document.createElement('input');
  s.type = 'checkbox';
  s.setAttribute('switch', '');
  s.tabIndex = -1;
  s.setAttribute('aria-hidden', 'true');
  if (css) s.style.cssText = css;
  return s;
};

// ---------- iOS up to 26.4: click a hidden label ----------
let oldLabel = null;
function oldTick() {
  if (!oldLabel) {
    oldLabel = document.createElement('label');
    oldLabel.appendChild(mkSwitch());
  }
  oldLabel.click();   // never in the page, so its clicks reach nobody else
}

// ---------- iOS 26.5+: ride the real tap ----------
let tap = null;     // the touch that may become a tap: { act, x, y, off }
let relay = null;   // { label, sw, running, timer }

// The relay only goes inside plain app buttons. Form fields, links and labels keep their native tap untouched.
function relayable(t) {
  if (!(t instanceof Element) || t.closest('input, textarea, select, option, label, a[href], summary, [contenteditable], .hx-drag')) return null;
  const act = t.closest('[data-act]');
  if (!act || act.disabled || !/^(BUTTON|DIV|SPAN|LI)$/.test(act.tagName)) return null;
  return act;
}

function dropRelay() {
  if (!relay) return;
  clearTimeout(relay.timer);
  relay.label.remove();
  relay = null;
}

function placeRelay({ act, x, y }) {
  const label = document.createElement('label');
  label.className = 'hx-relay';
  label.setAttribute('aria-hidden', 'true');
  const base = 'position:fixed;display:block;margin:0;padding:0;border:0;background:none;z-index:2147483647;pointer-events:auto;contain:strict;' +
    '-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;';
  label.style.cssText = base + 'left:0;top:0;width:100px;height:100px';
  act.appendChild(label);
  // position:fixed lands relative to the viewport unless an ancestor (the blurred windows) traps it: measure and correct
  const o = label.getBoundingClientRect();
  const sx = o.width / 100 || 1, sy = o.height / 100 || 1;
  const b = act.getBoundingClientRect();
  const l = Math.max(x - 12, Math.min(b.left, x - 1)), t = Math.max(y - 12, Math.min(b.top, y - 1));
  const r = Math.min(x + 12, Math.max(b.right, x + 1)), btm = Math.min(y + 12, Math.max(b.bottom, y + 1));
  label.style.cssText = base + `left:${(l - o.left) / sx}px;top:${(t - o.top) / sy}px;width:${(r - l) / sx}px;height:${(btm - t) / sy}px`;
  relay = { label, sw: null, running: false, timer: setTimeout(dropRelay, 700) };
}

/** The app's click handler skips preventDefault() for this target: cancelling the click would cancel the tick. */
export const isRelay = (t) => !!(relay && t === relay.label);

if (engine === 'ios-tap') {
  const opt = { capture: true, passive: true };
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (!e.isPrimary) { if (tap) tap.off = true; return; }
    if (relay && e.target === relay.label && tap) { tap = { ...tap, x: e.clientX, y: e.clientY, off: false }; return; }  // quick second tap
    dropRelay();
    const act = relayable(e.target);
    tap = act ? { act, x: e.clientX, y: e.clientY, off: false } : null;
  }, opt);
  window.addEventListener('pointermove', (e) => {
    if (tap && e.isPrimary && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) tap.off = true;
  }, opt);
  window.addEventListener('pointercancel', () => { tap = null; dropRelay(); }, opt);
  window.addEventListener('scroll', () => { if (tap) tap.off = true; if (relay && !relay.running) dropRelay(); }, opt);
  window.addEventListener('pointerup', (e) => {
    if (!tap || tap.off || !e.isPrimary || e.pointerType === 'mouse' || !tap.act.isConnected) return;
    placeRelay(tap);
  }, opt);
  window.addEventListener('click', (e) => {
    if (!relay) return;
    if (relay.sw && e.target === relay.sw) { e.stopImmediatePropagation(); return; }  // the switch flip: the tick played, nobody else needs it
    if (e.target === relay.label && !relay.running) {
      relay.running = true;   // buzz() during this click puts a switch in the label
      const r = relay;
      setTimeout(() => { if (relay === r) dropRelay(); }, 0);
    }
  }, true);
  for (const ev of ['input', 'change']) window.addEventListener(ev, (e) => { if (relay && relay.sw && e.target === relay.sw) e.stopImmediatePropagation(); }, true);
}

function relayTick() {
  if (!relay || !relay.running || relay.sw) return false;
  relay.sw = mkSwitch('display:none');
  relay.label.appendChild(relay.sw);   // the label's default action now clicks it with the user's real tap
  return true;
}

// ---------- iOS: ticks while a finger drags ----------
let drag = null;    // { sw, host, x, side, t0, pending, move, crossed, id }
let surfaces = 0;

const SW_REST = '-webkit-appearance:none;appearance:none;position:absolute;left:0;top:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;pointer-events:auto;';

function placeDrag(d) {
  const box = d.host.getBoundingClientRect();
  const left = d.x - box.left - SIDES[d.side];
  d.sw.style.cssText = `-webkit-appearance:none;appearance:none;position:absolute;top:0;left:${left}px;width:${WIDE}px;height:8px;margin:0;padding:0;border:0;opacity:0;pointer-events:none;`;
  void d.sw.offsetWidth;   // WebKit reads the switch's layout as soon as our listeners finish
}

function cross(d) {
  d.side = d.side ? 0 : 1;
  d.crossed = true;
  placeDrag(d);
}

function installDrag() {
  const opt = { capture: true, passive: true };
  window.addEventListener('touchstart', (e) => {
    const sw = e.target;
    if (drag || !(sw instanceof HTMLInputElement) || !sw.classList.contains('hx-sw') || e.targetTouches.length !== 1) return;
    const t = e.changedTouches[0];
    drag = { sw, host: sw.parentElement, x: t.clientX, side: 0, t0: performance.now(), pending: false, move: null, crossed: false, id: t.identifier };
    placeDrag(drag);
  }, opt);
  window.addEventListener('touchmove', (e) => {
    if (!drag || e.target !== drag.sw) return;
    const t = [...e.changedTouches].find((c) => c.identifier === drag.id);
    if (!t) return;
    drag.x = t.clientX; drag.move = e; drag.crossed = false;
    if (drag.pending && performance.now() - drag.t0 >= HOLD) { drag.pending = false; cross(drag); } else placeDrag(drag);
  }, opt);
  const end = (e) => {
    if (!drag || e.target !== drag.sw || [...e.touches].some((c) => c.identifier === drag.id)) return;
    const { sw, t0 } = drag;
    drag = null;
    // take the switch out before WebKit sees the touchend: no flip, no click and no tick on release
    sw.style.display = 'none';
    void sw.offsetWidth;
    setTimeout(() => { sw.style.cssText = SW_REST; }, Math.max(0, t0 + HOLD + 50 - performance.now()));
  };
  window.addEventListener('touchend', end, opt);
  window.addEventListener('touchcancel', end, opt);
  for (const ev of ['click', 'input', 'change']) {
    window.addEventListener(ev, (e) => { if (e.target instanceof Element && e.target.classList.contains('hx-sw')) e.stopImmediatePropagation(); }, true);
  }
}

/**
 * Cover `el` with an invisible switch so iPhones can tick while a finger drags across it. Does nothing elsewhere
 * (everyone else can vibrate mid-drag already). Touches that start on it don't scroll or click by themselves:
 * swipe.js handles both. Returns true when a surface was added.
 */
export function dragSurface(el) {
  if (!isIOS || el.querySelector(':scope > .hx-drag')) return false;
  if (!surfaces++) installDrag();
  const host = document.createElement('span');
  host.className = 'hx-drag';
  host.setAttribute('aria-hidden', 'true');
  const sw = mkSwitch(SW_REST);
  sw.classList.add('hx-sw');
  host.appendChild(sw);
  el.appendChild(host);
  return true;
}

/** True while a finger that started on a drag surface is down. */
export const dragging = () => !!drag;

function dragTick() {
  if (!drag) return null;
  if (performance.now() - drag.t0 < HOLD) { drag.pending = true; return true; }  // plays on the first move after the hold
  if (window.event === drag.move) { if (!drag.crossed) cross(drag); } else drag.pending = true;
  return true;
}

// ---------- the one call the app uses ----------
/** pattern: ms, or [on, off, on, ...] like navigator.vibrate. iPhones play one tick for any pattern. */
export function haptic(pattern) {
  try {
    if (engine === 'vibrate') return navigator.vibrate(pattern);
    if (!isIOS) return false;
    const d = dragTick();
    if (d !== null) return d;
    if (engine === 'ios-tap') return relayTick();
    // iOS 18 - 26.4: one tick per "on" part (up to three), chained by timers so the tap still counts
    const p = Array.isArray(pattern) ? pattern : [pattern];
    oldTick();
    let t = 0;
    for (let i = 2; i < p.length && i <= 4; i += 2) {
      t += Math.max(90, (p[i - 2] || 0) + (p[i - 1] || 0));
      setTimeout(oldTick, t);
    }
    return true;
  } catch (e) { return false; }  // haptics are a nice-to-have
}

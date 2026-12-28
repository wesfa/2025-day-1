// Swipe a row left to delete it: sets in the workout logger, foods in the diary.
// Markup:
//   <div class="swipe-row">
//     <button class="swipe-trash" data-act="..." aria-label="Delete ...">trash icon</button>   (red, behind the row)
//     <div|button class="swipe-front">the row itself</div>
//   </div>
// A short swipe reveals the red delete button (tap it to delete); a long one (past ~45% of the row) deletes when you
// let go. The moment the row passes that point - finger still down - the phone gives one small tick and the trash
// lights up, so you know letting go will delete. Slide back and it un-arms. No "are you sure?": Undo is in the toast.
import { buzz, HAPTIC } from './util.js';
import { dragSurface, engine } from './haptics.js';

const OPEN_AT = 84;     // px the row slides to show the delete button
const DEL_AT = 0.45;    // past this share of the row's width, letting go deletes
let sw = null;
let swallow = { row: null, until: 0 };  // a swipe (or a tap that closes an open row) must not also count as a tap on that row

// iPhone: a tick mid-swipe needs an invisible switch under the finger (haptics.js). Food rows get one over the
// whole row; set rows only over the set number and "previous" cells so the weight/reps boxes still type normally.
const SURF = '.fd-swipe > .swipe-front:not(.hx-host), .set-swipe .set-n:not(.hx-host), .set-swipe .set-prev:not(.hx-host)';
if (engine === 'ios-old' || engine === 'ios-tap') {
  const add = () => document.querySelectorAll(SURF).forEach((el) => { if (dragSurface(el)) el.classList.add('hx-host'); });
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  add();
}

function closeSwipes(except) {
  document.querySelectorAll('.swipe-row.open').forEach((w) => {
    if (w === except) return;
    w.classList.remove('open', 'arm');
    const r = w.querySelector('.swipe-front'); if (r) r.style.transform = '';
  });
}

// iPhone: a switch under the finger stops iOS from scrolling, so touches that start on one move the page here.
// While the finger is down the page content (#app) slides with `top` and the real scroll position is left alone
// (iOS keeps its own copy of it; writing it every frame makes the two fight and the page flicker). The moment the
// finger lifts, the real scroll position takes over in one write and Safari itself does the glide (a native smooth
// scroll). Never keep gliding by hand: iOS's copy would go stale, and the next ordinary flick would start from the
// old spot - the page jumped back to where the drag began, then scrolled down again.
const DECEL = 0.002;  // per ms: about iOS's normal scroll deceleration
const MAX_V = 6;      // px/ms: fastest glide start
let pan = null;       // { app, y0, lo, hi, off }

function panStart() {
  const app = document.getElementById('app');
  if (!app) return false;
  const se = document.scrollingElement || document.documentElement;
  window.scrollTo(0, window.scrollY);   // stops a glide that's still running, so y0 is where the page really is
  const y0 = window.scrollY;
  const max = Math.max(0, se.scrollHeight - window.innerHeight);
  pan = { app, y0, lo: Math.min(0, y0 - max), hi: y0, off: 0 };
  app.classList.add('hx-pan');
  return true;
}
function panTo(off) {
  off = Math.max(pan.lo, Math.min(pan.hi, off));
  pan.off = off;
  pan.app.style.top = `${Math.round(off)}px`;
  return off;
}
function panEnd(v = 0) {   // v: px/ms the finger was moving when it let go (+ = down). Hand over, then glide natively.
  if (!pan) return;
  const { app, y0, off, lo, hi } = pan;
  pan = null;
  app.style.top = '';
  app.classList.remove('hx-pan');
  const at = y0 - Math.round(off);
  window.scrollTo(0, at);
  if (Math.abs(v) > 0.1) {
    const dist = Math.max(lo - off, Math.min(hi - off, v / DECEL));   // how far a flick that fast coasts, kept in the page
    if (Math.abs(dist) > 4) window.scrollTo({ top: at - dist, behavior: 'smooth' });
  }
}

document.addEventListener('pointerdown', (e) => {
  if (pan) panEnd();   // a new touch stops a glide where it is
  const row = e.target.closest && e.target.closest('.swipe-row > .swipe-front');
  const trash = e.target.closest && e.target.closest('.swipe-trash');
  closeSwipes(row ? row.parentElement : trash ? trash.parentElement : null);
  if (!row || e.button > 0 || row.classList.contains('set-head')) return;
  const open = row.parentElement.classList.contains('open');
  sw = { row, wrap: row.parentElement, x0: e.clientX, y0: e.clientY, dx: 0, base: open ? -OPEN_AT : 0, on: false, id: e.pointerId,
    armed: false, surf: !!e.target.closest('.hx-drag'), scroll: null };
});

document.addEventListener('pointermove', (e) => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x0; const dy = e.clientY - sw.y0;
  if (sw.scroll) {
    const s = sw.scroll;
    if (pan) panTo(dy - s.dy0);
    s.pts.push([e.timeStamp, e.clientY]);
    while (s.pts.length > 2 && e.timeStamp - s.pts[0][0] > 100) s.pts.shift();
    return;
  }
  if (!sw.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {   // it's a scroll
      if (!sw.surf) { sw = null; return; }                      // the browser scrolls it
      sw.scroll = { dy0: dy, pts: [[e.timeStamp, e.clientY]] };
      sw.row.classList.add('hx-panning');                       // it's a scroll, not a press: no pressed look
      panStart();
      return;
    }
    if (Math.abs(dx) < 10 || (dx > 0 && !sw.base)) return;
    sw.on = true;
    sw.wrap.classList.add('swiping');
    if (document.activeElement && sw.row.contains(document.activeElement)) document.activeElement.blur();
  }
  sw.dx = Math.min(0, sw.base + dx);
  sw.row.style.transform = `translateX(${sw.dx}px)`;
  const armed = sw.dx < -sw.row.offsetWidth * DEL_AT;
  if (armed !== sw.armed) {
    sw.armed = armed;
    sw.wrap.classList.toggle('arm', armed);
    if (armed) buzz(HAPTIC.tick);   // one small tick while you're still holding: let go now and it's deleted
  }
});

function endSwipe(e) {
  if (!sw || (e && e.pointerId !== sw.id)) return;
  const { row, wrap, dx, on, base, surf, scroll, armed } = sw;
  sw = null;
  if (scroll) {
    row.classList.remove('hx-panning');
    const p = scroll.pts; const a = p[0], b = p[p.length - 1];
    // speed over the last 100ms of movement; a finger that stopped before lifting doesn't glide
    let v = b[0] > a[0] && e && e.timeStamp - b[0] < 60 ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
    v = Math.max(-MAX_V, Math.min(MAX_V, v));
    panEnd(e && e.type === 'pointerup' ? v : 0);
    return;
  }
  if (!on) {
    // tapping a row that's slid open just closes it
    if (base) { swallow = { row, until: Date.now() + 400 }; row.style.transform = ''; wrap.classList.remove('open'); return; }
    // a touch that started on an iPhone tick switch makes no click of its own: pass the tap on to what's under it
    if (surf && e && e.type === 'pointerup') {
      const under = document.elementsFromPoint(e.clientX, e.clientY).find((n) => !n.closest('.hx-drag'));
      if (under && row.contains(under)) under.click();
    }
    return;
  }
  swallow = { row, until: Date.now() + 400 };
  wrap.classList.remove('swiping');
  if (document.activeElement && row.contains(document.activeElement)) document.activeElement.blur();
  if (armed && dx < -row.offsetWidth * DEL_AT) {
    // the row steps off, then the gap closes in steps so the rows below don't jump (CSS .gone / .collapse)
    wrap.classList.add('gone', 'open');
    row.style.transform = 'translateX(-110%)';
    const trash = wrap.querySelector('.swipe-trash');
    // once it's off, delete for real (totals change right away); a stand-in of the same height then closes the gap
    setTimeout(() => {
      if (!trash) return;
      const h = wrap.offsetHeight, parent = wrap.parentElement;
      const at = [...parent.children].indexOf(wrap), path = pathTo(parent), cls = parent.className;
      trash.click();
      const p2 = path && nodeAt(path);
      if (!p2 || p2.className !== cls || reduceMotion()) return;
      const gap = document.createElement('div');
      gap.className = 'swipe-gap'; gap.setAttribute('aria-hidden', 'true'); gap.style.height = `${h}px`;
      p2.insertBefore(gap, p2.children[at] || null);
      void gap.offsetHeight; gap.classList.add('collapse'); gap.style.height = '0px';
      setTimeout(() => gap.remove(), 140);
    }, 60);
  } else if (dx < -48) {
    wrap.classList.remove('arm');
    row.style.transform = `translateX(${-OPEN_AT}px)`; wrap.classList.add('open');
  } else {
    wrap.classList.remove('arm');
    row.style.transform = ''; wrap.classList.remove('open');
  }
}
document.addEventListener('pointerup', endSwipe);
document.addEventListener('pointercancel', endSwipe);

// The click that follows a swipe would open the row (a food's edit dialog): eat it before the app sees it
window.addEventListener('click', (e) => {
  if (!swallow.row || Date.now() > swallow.until) return;
  if (swallow.row.contains(e.target)) { swallow.row = null; e.preventDefault(); e.stopPropagation(); }
}, true);

// Where a node sits under #app as child positions, so the same spot can be found again after a redraw
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function pathTo(n) {
  const app = document.getElementById('app'); const out = [];
  while (n && n !== app) { const p = n.parentElement; if (!p) return null; out.unshift([...p.children].indexOf(n)); n = p; }
  return n === app ? out : null;
}
function nodeAt(path) {
  let n = document.getElementById('app');
  for (const i of path) { n = n && n.children[i]; }
  return n || null;
}

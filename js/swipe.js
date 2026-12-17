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
let glide = 0;          // momentum scroll frame (iPhone rows, below)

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

// A switch under the finger stops iOS from scrolling, so touches that start on one scroll the page themselves.
function scrollerOf(el) {
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement || document.documentElement;
}
function fling(el, v) {   // v: px/ms the content was moving when the finger let go
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(32, now - last); last = now;
    const before = el.scrollTop;
    el.scrollTop = before + v * dt;
    v *= Math.pow(0.997, dt);
    glide = Math.abs(v) > 0.02 && el.scrollTop !== before ? requestAnimationFrame(step) : 0;
  };
  glide = requestAnimationFrame(step);
}

document.addEventListener('pointerdown', (e) => {
  if (glide) { cancelAnimationFrame(glide); glide = 0; }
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
    s.el.scrollTop = s.top0 - dy;
    s.pts.push([e.timeStamp, e.clientY]);
    while (s.pts.length > 2 && e.timeStamp - s.pts[0][0] > 100) s.pts.shift();
    return;
  }
  if (!sw.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {   // it's a scroll
      if (!sw.surf) { sw = null; return; }                      // the browser scrolls it
      const el = scrollerOf(sw.row);
      sw.scroll = { el, top0: el.scrollTop + dy, pts: [[e.timeStamp, e.clientY]] };
      el.scrollTop = sw.scroll.top0 - dy;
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
    const p = scroll.pts; const a = p[0], b = p[p.length - 1];
    const v = b[0] > a[0] ? -(b[1] - a[1]) / (b[0] - a[0]) : 0;
    if (e && e.type === 'pointerup' && Math.abs(v) > 0.1) fling(scroll.el, v);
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
    row.style.transform = 'translateX(-110%)';
    wrap.classList.add('open');
    const trash = wrap.querySelector('.swipe-trash');
    setTimeout(() => trash && trash.click(), 160);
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

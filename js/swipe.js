// Swipe a row left to delete it: sets in the workout logger, foods in the diary.
// Markup:
//   <div class="swipe-row">
//     <button class="swipe-trash" data-act="..." aria-label="Delete ...">trash icon</button>   (red, behind the row)
//     <div|button class="swipe-front">the row itself</div>
//   </div>
// A short swipe reveals the red delete button (tap it to delete); a long one (past ~45% of the row) deletes when you
// let go. The moment the row passes that point the trash lights up (and phones that can, tick), so you know letting
// go will delete. Slide back and it un-arms. No "are you sure?": Undo is in the toast.
// Rows never get in the way of scrolling: an up/down drag that starts on a row is Safari's own scroll, the same
// momentum, the same tap-to-stop, as everywhere else in the app.
import { buzz, HAPTIC } from './util.js';

const OPEN_AT = 84;     // px the row slides to show the delete button
const DEL_AT = 0.45;    // past this share of the row's width, letting go deletes
let sw = null;
let swallow = { row: null, until: 0 };  // a swipe (or a tap that closes an open row) must not also count as a tap on that row

function closeSwipes(except) {
  document.querySelectorAll('.swipe-row.open').forEach((w) => {
    if (w === except) return;
    w.classList.remove('open', 'arm');
    const r = w.querySelector('.swipe-front'); if (r) r.style.transform = '';
  });
}

document.addEventListener('pointerdown', (e) => {
  const row = e.target.closest && e.target.closest('.swipe-row > .swipe-front');
  const trash = e.target.closest && e.target.closest('.swipe-trash');
  closeSwipes(row ? row.parentElement : trash ? trash.parentElement : null);
  if (!row || e.button > 0 || row.classList.contains('set-head')) return;
  const open = row.parentElement.classList.contains('open');
  sw = { row, wrap: row.parentElement, x0: e.clientX, y0: e.clientY, dx: 0, base: open ? -OPEN_AT : 0, on: false, id: e.pointerId,
    armed: false };
});

document.addEventListener('pointermove', (e) => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x0; const dy = e.clientY - sw.y0;
  if (!sw.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }   // it's a scroll: Safari's own
    if (Math.abs(dx) < 10 || (dx > 0 && !sw.base)) return;
    sw.on = true;
    sw.wrap.classList.add('swiping');
    if (document.activeElement && sw.row.contains(document.activeElement)) document.activeElement.blur();
  }
  sw.dx = Math.min(0, sw.base + dx);
  sw.row.style.transform = `translateX(${sw.dx}px)`;
  sw.wrap.style.setProperty('--rev', `${-sw.dx}px`);   // the trash icon sits in the middle of the strip that's showing
  sw.wrap.classList.toggle('rev', -sw.dx >= 44);
  const armed = sw.dx < -sw.row.offsetWidth * DEL_AT;
  if (armed !== sw.armed) {
    sw.armed = armed;
    sw.wrap.classList.toggle('arm', armed);
    if (armed) buzz(HAPTIC.tick);   // one small tick while you're still holding: let go now and it's deleted
  }
});

function endSwipe(e) {
  if (!sw || (e && e.pointerId !== sw.id)) return;
  const { row, wrap, dx, on, base, armed } = sw;
  sw = null;
  if (!on) {
    // tapping a row that's slid open just closes it
    if (base) { swallow = { row, until: Date.now() + 400 }; row.style.transform = ''; wrap.classList.remove('open'); }
    return;
  }
  swallow = { row, until: Date.now() + 400 };
  wrap.classList.remove('swiping');
  if (document.activeElement && row.contains(document.activeElement)) document.activeElement.blur();
  if (armed && dx < -row.offsetWidth * DEL_AT) {
    if (e && e.type === 'pointerup') buzz(HAPTIC.tick);   // and one as it goes (letting go counts as a tap, so iPhones play it)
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
    row.style.transform = `translateX(${-OPEN_AT}px)`; wrap.classList.add('open'); wrap.style.setProperty('--rev', `${OPEN_AT}px`);
  } else {
    wrap.classList.remove('arm');
    row.style.transform = ''; wrap.classList.remove('open', 'rev');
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

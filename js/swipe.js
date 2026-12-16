// Swipe a row left to delete it: sets in the workout logger, foods in the diary.
// Markup:
//   <div class="swipe-row">
//     <button class="swipe-trash" data-act="..." aria-label="Delete ...">trash icon</button>   (red, behind the row)
//     <div|button class="swipe-front">the row itself</div>
//   </div>
// A short swipe reveals the red delete button (tap it to delete); a long one (past ~45% of the row) deletes right
// away by pressing that button for you. No "are you sure?" - the gesture is the confirmation.

const OPEN_AT = 84;   // px the row slides to show the delete button
let sw = null;
let swallow = { row: null, until: 0 };  // a swipe (or a tap that closes an open row) must not also count as a tap on that row

function closeSwipes(except) {
  document.querySelectorAll('.swipe-row.open').forEach((w) => {
    if (w === except) return;
    w.classList.remove('open');
    const r = w.querySelector('.swipe-front'); if (r) r.style.transform = '';
  });
}

document.addEventListener('pointerdown', (e) => {
  const row = e.target.closest && e.target.closest('.swipe-row > .swipe-front');
  const trash = e.target.closest && e.target.closest('.swipe-trash');
  closeSwipes(row ? row.parentElement : trash ? trash.parentElement : null);
  if (!row || e.button > 0 || row.classList.contains('set-head')) return;
  const open = row.parentElement.classList.contains('open');
  sw = { row, wrap: row.parentElement, x0: e.clientX, y0: e.clientY, dx: 0, base: open ? -OPEN_AT : 0, on: false, id: e.pointerId };
});

document.addEventListener('pointermove', (e) => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x0; const dy = e.clientY - sw.y0;
  if (!sw.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }  // it's a scroll
    if (Math.abs(dx) < 10 || (dx > 0 && !sw.base)) return;
    sw.on = true;
    sw.wrap.classList.add('swiping');
    if (document.activeElement && sw.row.contains(document.activeElement)) document.activeElement.blur();
  }
  sw.dx = Math.min(0, sw.base + dx);
  sw.row.style.transform = `translateX(${sw.dx}px)`;
});

function endSwipe(e) {
  if (!sw || (e && e.pointerId !== sw.id)) return;
  const { row, wrap, dx, on, base } = sw;
  sw = null;
  if (!on) {
    // tapping a row that's slid open just closes it
    if (base) { swallow = { row, until: Date.now() + 400 }; row.style.transform = ''; wrap.classList.remove('open'); }
    return;
  }
  swallow = { row, until: Date.now() + 400 };
  wrap.classList.remove('swiping');
  if (document.activeElement && row.contains(document.activeElement)) document.activeElement.blur();
  if (dx < -row.offsetWidth * 0.45) {
    row.style.transform = 'translateX(-110%)';
    wrap.classList.add('open');
    const trash = wrap.querySelector('.swipe-trash');
    setTimeout(() => trash && trash.click(), 160);
  } else if (dx < -48) {
    row.style.transform = `translateX(${-OPEN_AT}px)`; wrap.classList.add('open');
  } else {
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

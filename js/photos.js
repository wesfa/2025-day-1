// Progress photos: front / side / back, kept ONLY on this phone in their own database (never in backups or
// restore points, never sent anywhere). The camera shows a faint copy of your last photo of that pose so you
// can line up the same way, with a 10-second timer so you can step back. Thumbnails stay pixelated until you
// tap Show, so scrolling past the Weight screen with someone next to you is fine. Compare any two dates.
import { S, save } from './store.js';
import { dayKey, prettyDay, esc, r1, buzz, HAPTIC, uid } from './util.js';
import { win, group, btn, on, rerender, toast, openModal, closeModal, drawModals, confirmBox, beep } from './ui.js';
import { icon } from './icons.js';
import { skBlock } from './wait.js';

export const POSES = [['front', 'Front'], ['side', 'Side'], ['back', 'Back']];
const DB = 'macros-photos';
const ST = 'p';

// ---------- storage ----------
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(ST, mode);
    const out = fn(t.objectStore(ST));
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = () => rej(t.error);
  });
}
let list = null;          // metadata + thumbnails, newest first (loaded once)
let loading = null;
const urls = new Map();   // id -> object URL (full photo), made when needed
function load() {
  if (loading) return loading;
  loading = tx('readonly', (s) => s.getAll()).then((all) => {
    list = (all || []).map((p) => ({ ...p, thumbUrl: p.thumb ? URL.createObjectURL(p.thumb) : '' })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.t - a.t));
    rerender(); drawModals();
  }).catch(() => { list = []; rerender(); });
  return loading;
}
async function fullUrl(id) {
  if (urls.has(id)) return urls.get(id);
  const p = await tx('readonly', (s) => s.get(id));
  if (!p || !p.blob) return '';
  const u = URL.createObjectURL(p.blob);
  urls.set(id, u);
  return u;
}
async function put(p) {
  await tx('readwrite', (s) => s.put(p));
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
async function del(id) { await tx('readwrite', (s) => s.delete(id)); }

const ofPose = (pose) => (list || []).filter((p) => p.pose === pose);
const weightNear = (k) => {
  const ks = Object.keys(S.weights || {}).filter((d) => d <= k).sort();
  const d = ks[ks.length - 1];
  return d && (Date.parse(k) - Date.parse(d)) / 86400000 <= 7 ? S.weights[d] : null;
};

// ---------- the group on the Weight screen ----------
let show = false;          // thumbnails visible (this visit only)
let pose = 'front';
export function photosGroup() {
  if (!list) { load(); return group('Progress photos', `<div class="ph-grid">${skBlock('ph-sk')}${skBlock('ph-sk')}${skBlock('ph-sk')}</div>`); }
  const mine = ofPose(pose);
  const latest = list[0];
  const ago = latest ? Math.round((Date.parse(dayKey()) - Date.parse(latest.date)) / 86400000) : null;
  const tiles = mine.slice(0, 9).map((p) => `<button class="ph-tile ${show ? '' : 'hide'}" data-act="ph-view" data-id="${p.id}" aria-label="${esc(POSES.find((x) => x[0] === p.pose)[1])} photo, ${esc(prettyDay(p.date, { abs: true }))}">
      ${show ? `<img src="${p.thumbUrl}" alt="" width="96" height="128">` : `<canvas class="ph-mosaic" width="8" height="11" data-src="${p.thumbUrl}"></canvas>`}
      <span class="ph-date">${esc(prettyDay(p.date, { abs: true }))}</span></button>`).join('');
  setTimeout(paintMosaics, 0);
  return group('Progress photos', `
    <p class="muted small">${icon('phone', 12)} Only on this phone - not in backups, never uploaded. Same spot, same light, once a month.</p>
    ${ago != null && ago >= 28 ? `<div class="alert soft">${icon('camera', 16)}<span>Last photos ${Math.round(ago / 7)} weeks ago. Time for new ones.</span></div>` : ''}
    <div class="chips seg ph-poses">${POSES.map(([k, l]) => `<button class="btn chip ${k === pose ? 'on' : ''}" data-act="ph-pose" data-p="${k}" aria-pressed="${k === pose}">${l} <span class="muted small">${ofPose(k).length}</span></button>`).join('')}</div>
    ${mine.length ? `<div class="ph-grid">${tiles}</div>` : `<p class="empty">No ${pose} photos yet.</p>`}
    <div class="btn-row">${btn('Take photos', 'ph-cam', { cls: 'primary grow', ico: 'camera' })}${mine.length ? btn(show ? 'Hide' : 'Show', 'ph-show') : ''}${mine.length >= 2 ? btn('Compare', 'ph-compare') : ''}</div>`);
}
// hidden thumbnails: an 8x11 mosaic of the photo, scaled up with hard pixels (no blur filters)
function paintMosaics() {
  document.querySelectorAll('canvas.ph-mosaic[data-src]').forEach((cv) => {
    const img = new Image();
    img.onload = () => { const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(img, 0, 0, cv.width, cv.height); cv.removeAttribute('data-src'); };
    img.src = cv.dataset.src;
  });
}

// ---------- viewer + compare ----------
async function openViewer(id) {
  const p = (list || []).find((x) => x.id === id);
  if (!p) return;
  const u = await fullUrl(id);
  const w = weightNear(p.date);
  openModal(() => win(`${POSES.find((x) => x[0] === p.pose)[1]} · ${prettyDay(p.date, { abs: true })}`, `
    <img class="ph-full" src="${u}" alt="Progress photo">
    <p class="muted small">${w ? `${r1(w)} lb that week. ` : ''}Only on this phone.</p>
    <div class="btn-row">${btn('Save a copy', 'ph-share', { data: `data-id="${p.id}"` })}${btn('Delete', 'ph-del', { cls: 'danger', data: `data-id="${p.id}"` })}${btn('Close', 'modal-close', { cls: 'grow' })}</div>`,
  { cls: 'dialog ph-win', close: 'modal-close', ico: 'camera' }));
}
const cmp = { a: null, b: null };
async function openCompare() {
  const mine = ofPose(pose);
  if (mine.length < 2) return;
  cmp.a = mine[mine.length - 1].id; cmp.b = mine[0].id;   // first vs latest
  await Promise.all(mine.map((p) => fullUrl(p.id)));
  openModal(() => {
    const opts = (sel) => mine.map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(prettyDay(p.date, { abs: true }))}</option>`).join('');
    const side = (id, key) => {
      const p = mine.find((x) => x.id === id); const w = p && weightNear(p.date);
      return `<div class="ph-side"><select class="inp" data-change="ph-cmp" data-k="${key}" aria-label="${key === 'a' ? 'Before' : 'After'} date">${opts(id)}</select>
        <img src="${urls.get(id) || ''}" alt="${key === 'a' ? 'Before' : 'After'} photo"><span class="ph-w">${w ? `${r1(w)} lb` : ''}</span></div>`;
    };
    const pa = mine.find((x) => x.id === cmp.a); const pb = mine.find((x) => x.id === cmp.b);
    const wa = pa && weightNear(pa.date); const wb = pb && weightNear(pb.date);
    const days = pa && pb ? Math.abs(Math.round((Date.parse(pb.date) - Date.parse(pa.date)) / 86400000)) : 0;
    return win(`Compare · ${POSES.find((x) => x[0] === pose)[1]}`, `
      <div class="ph-cmp">${side(cmp.a, 'a')}${side(cmp.b, 'b')}</div>
      <p class="ph-sum">${days} days apart${wa && wb ? ` · ${wb - wa >= 0 ? '+' : ''}${r1(wb - wa)} lb` : ''}</p>
      <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>`, { cls: 'full-win', close: 'modal-close', ico: 'camera' });
  });
}

// ---------- camera ----------
const cam = { stream: null, pose: 'front', ghost: true, count: 0, timer: 0, shot: null, shotUrl: '', ghostUrl: '', noCam: false };
function stopCam() {
  clearInterval(cam.timer); cam.timer = 0; cam.count = 0;
  if (cam.stream) { cam.stream.getTracks().forEach((t) => t.stop()); cam.stream = null; }
  if (cam.shotUrl) { URL.revokeObjectURL(cam.shotUrl); cam.shotUrl = ''; }
  cam.shot = null;
}
async function ghostFor(p) {
  const last = ofPose(p)[0];
  cam.ghostUrl = last ? await fullUrl(last.id) : '';
}
function camWin() {
  const posing = POSES.find((x) => x[0] === cam.pose)[1];
  if (cam.shot) {
    return win('Keep this one?', `
      <img class="ph-full" src="${cam.shotUrl}" alt="New ${posing} photo">
      <div class="btn-row cols-11">${btn('Retake', 'ph-retake')}${btn('Keep', 'ph-keep', { cls: 'primary', ico: 'check' })}</div>`, { cls: 'full-win ph-cam-win', close: 'ph-cam-close', ico: 'camera' });
  }
  return win('Progress Photo', `
    <div class="chips seg ph-poses">${POSES.map(([k, l]) => `<button class="btn chip ${k === cam.pose ? 'on' : ''}" data-act="ph-cpose" data-p="${k}" aria-pressed="${k === cam.pose}">${l}</button>`).join('')}</div>
    ${cam.noCam ? `<p>The live camera isn't available here. Take or pick a photo instead:</p>
      <label class="btn primary wide ph-file">${icon('camera', 16)}<span>Take a ${esc(posing.toLowerCase())} photo</span><input type="file" accept="image/*" capture="user" data-change="ph-file" hidden></label>`
    : `<div class="ph-view sunken" id="ph-view">
        <video id="ph-video" playsinline muted autoplay></video>
        ${cam.ghost && cam.ghostUrl ? `<img class="ph-ghost" src="${cam.ghostUrl}" alt="">` : ''}
        ${cam.count ? `<span class="ph-count vt" aria-live="assertive">${cam.count}</span>` : ''}
        <div class="ph-wait" id="ph-wait">${skBlock('ph-sk-big')}</div>
      </div>
      <p class="muted small">Prop the phone up at chest height, ${cam.pose === 'front' ? 'face it' : cam.pose === 'side' ? 'turn sideways' : 'turn your back to it'}, relaxed arms. ${cam.ghostUrl ? 'Line up with the faint outline of last time.' : ''}</p>
      <div class="btn-row cols-3">
        ${btn(cam.count ? 'Cancel' : '10 s timer', cam.count ? 'ph-cancel' : 'ph-timer', { cls: 'primary', ico: 'hourglass' })}
        ${btn('Now', 'ph-snap', { disabled: !!cam.count })}
        ${cam.ghostUrl ? btn(cam.ghost ? 'Ghost off' : 'Ghost on', 'ph-ghost') : '<span></span>'}
      </div>
      <label class="link-btn ph-pick">or pick a photo<input type="file" accept="image/*" data-change="ph-file" hidden></label>`}
  `, { cls: 'full-win ph-cam-win', close: 'ph-cam-close', ico: 'camera' });
}
async function startVideo() {
  const v = document.getElementById('ph-video');
  if (!v) return;
  try {
    if (!cam.stream) cam.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1706 } }, audio: false });
    const vv = document.getElementById('ph-video');
    if (!vv) return;
    vv.srcObject = cam.stream; await vv.play().catch(() => {});
    const w = document.getElementById('ph-wait'); if (w) w.remove();
  } catch (e) {
    cam.noCam = true; drawModals();
  }
}
function redrawCam() { drawModals(); setTimeout(startVideo, 0); }
async function openCamera() {
  stopCam();
  cam.pose = pose; cam.noCam = !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  await load();
  await ghostFor(cam.pose);
  openModal(camWin, { sticky: true, onClose: () => { stopCam(); rerender(); } });
  setTimeout(startVideo, 50);
}
// grab the frame mirrored (the way the preview looks, so next month's outline lines up)
function grab() {
  const v = document.getElementById('ph-video');
  if (!v || !v.videoWidth) { toast('Camera not ready yet', 'warn'); return; }
  const cv = document.createElement('canvas');
  cv.width = v.videoWidth; cv.height = v.videoHeight;
  const g = cv.getContext('2d');
  g.translate(cv.width, 0); g.scale(-1, 1); g.drawImage(v, 0, 0);
  cv.toBlob((b) => { if (!b) return; cam.shot = b; cam.shotUrl = URL.createObjectURL(b); buzz(HAPTIC.success); drawModals(); }, 'image/jpeg', 0.9);
}
// shrink to at most 1200 px on the long side (full) and 96 px wide (thumbnail)
function resized(blob, max, q) {
  return new Promise((res, rej) => {
    const img = new Image();
    const u = URL.createObjectURL(blob);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * s); cv.height = Math.round(img.naturalHeight * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(u);
      cv.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', q);
    };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('decode')); };
    img.src = u;
  });
}
async function keep(blob) {
  const k = dayKey();
  const full = await resized(blob, 1200, 0.85);
  const thumb = await resized(blob, 128, 0.7);
  // one photo per pose per day: a retake the same day replaces it
  const old = (list || []).find((p) => p.date === k && p.pose === cam.pose);
  const p = { id: old ? old.id : uid(), date: k, pose: cam.pose, t: Date.now(), blob: full, thumb };
  await put(p);
  if (urls.has(p.id)) { URL.revokeObjectURL(urls.get(p.id)); urls.delete(p.id); }
  list = [{ ...p, thumbUrl: URL.createObjectURL(thumb) }, ...(list || []).filter((x) => x.id !== p.id)];
  S.settings.photoLast = k; save();
}

on({
  'ph-pose': (el) => { pose = el.dataset.p; rerender(); },
  'ph-show': () => { show = !show; rerender(); },
  'ph-view': (el) => openViewer(el.dataset.id),
  'ph-compare': () => openCompare(),
  'ph-cmp': (el) => { cmp[el.dataset.k] = el.value; drawModals(); },
  'ph-share': async (el) => {
    const p = await tx('readonly', (s) => s.get(el.dataset.id));
    if (!p) return;
    const f = new File([p.blob], `progress-${p.pose}-${p.date}.jpg`, { type: 'image/jpeg' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
      else { const a = document.createElement('a'); a.href = await fullUrl(p.id); a.download = f.name; a.click(); }
    } catch (e) { /* cancelled */ }
  },
  'ph-del': async (el) => {
    if (!(await confirmBox('Delete this photo? It only exists on this phone, so it can\'t be brought back.', 'Delete photo', 'Delete'))) return;
    await del(el.dataset.id);
    list = (list || []).filter((p) => p.id !== el.dataset.id);
    closeModal(); rerender();
  },
  'ph-cam': () => openCamera(),
  'ph-cam-close': () => closeModal(),
  'ph-cpose': async (el) => { cam.pose = el.dataset.p; await ghostFor(cam.pose); redrawCam(); },
  'ph-ghost': () => { cam.ghost = !cam.ghost; redrawCam(); },
  'ph-snap': () => grab(),
  'ph-timer': () => {
    cam.count = 10; redrawCam();
    cam.timer = setInterval(() => {
      cam.count -= 1;
      if (cam.count <= 0) { clearInterval(cam.timer); cam.timer = 0; cam.count = 0; if (S.settings.sound !== false) beep([1175], 0.15); grab(); return; }
      if (cam.count <= 3 && S.settings.sound !== false) beep([880], 0.08);
      const c = document.querySelector('.ph-count'); if (c) c.textContent = cam.count;
    }, 1000);
  },
  'ph-cancel': () => { clearInterval(cam.timer); cam.timer = 0; cam.count = 0; redrawCam(); },
  'ph-retake': () => { if (cam.shotUrl) URL.revokeObjectURL(cam.shotUrl); cam.shot = null; cam.shotUrl = ''; redrawCam(); },
  'ph-keep': async () => {
    if (!cam.shot) return;
    try { await keep(cam.shot); } catch (e) { toast('Couldn\'t save the photo', 'warn'); return; }
    const posing = POSES.find((x) => x[0] === cam.pose)[1];
    const nextPose = POSES[(POSES.findIndex((x) => x[0] === cam.pose) + 1) % POSES.length][0];
    if (cam.shotUrl) URL.revokeObjectURL(cam.shotUrl);
    cam.shot = null; cam.shotUrl = '';
    toast(`${posing} photo saved`, 'camera');
    if (nextPose !== 'front') { cam.pose = nextPose; await ghostFor(nextPose); redrawCam(); } else { pose = 'front'; closeModal(); rerender(); }
  },
  'ph-file': async (el) => {
    const f = el.files && el.files[0];
    if (!f) return;
    cam.shot = f; cam.shotUrl = URL.createObjectURL(f); drawModals();
  },
});

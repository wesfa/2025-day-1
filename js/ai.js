// AI food logging: snap a photo and/or describe a meal, and Claude estimates the macros.
// Calls the Claude API straight from the phone with the user's own API key.
// The key is stored separately from app data, so it never ends up in backup files.
import { S, save, addEntry, MEALS } from './store.js';
import { dayKey, esc, r0, num, uid, fmt, prettyDay, buzz, HAPTIC } from './util.js';
import { win, group, btn, field, select, on, openModal, closeModal, closeAllModals, rerender, drawModals, toast, confirmBox } from './ui.js';
import { icon } from './icons.js';
import { ICON_KEYS, foodIco, iconByName } from './foodicons.js';
import { startBusy, isBusy, skBlock, skLine, handoff, expectedMs } from './wait.js';

const KEY_STORE = 'trenches:anthropic-key';

// [model id, label, input $/1M tokens, output $/1M tokens, server-side refusal fallback available]
export const AI_MODELS = [
  ['claude-opus-5-5', 'Claude Opus 5.5 - most accurate (~3 cents/photo)', 4, 20, true],
  ['claude-sonnet-5-5', 'Claude Sonnet 5.5 - balanced (~1.5 cents/photo)', 2, 10, true],
  ['claude-haiku-5-5', 'Claude Haiku 5.5 - cheapest (under 0.2 cents/photo)', 0.1, 0.5, false],
];
const DEFAULT_MODEL = 'claude-opus-5-5';

export function getKey() {
  try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; }
}
export function setKey(k) {
  try {
    if (k) localStorage.setItem(KEY_STORE, k.trim()); else localStorage.removeItem(KEY_STORE);
  } catch (e) { /* storage blocked */ }
}
export function aiModel() {
  const m = S.settings.aiModel;
  return AI_MODELS.some((x) => x[0] === m) ? m : DEFAULT_MODEL;
}
function monthKey() { return dayKey().slice(0, 7); }
export function aiSpend() {
  const s = S.settings.aiSpend;
  return s && s.month === monthKey() ? s : { month: monthKey(), usd: 0, count: 0 };
}

// ---------- The request ----------
const SYSTEM = `You estimate nutrition for a food log used by a high school football defensive lineman. The user sends a photo of food, a description, or both.

List each distinct food or drink as its own item with a short name, the portion you estimated (household units like oz, cups, slices, pieces), and calories, protein, carbs, and fat in grams, plus fiber in grams and sodium and potassium in milligrams, for that portion.

- When the description and the photo disagree, trust the description. The user knows what they ate, the brand, and how much.
- Judge portions from visual cues such as plate size (dinner plates are about 10-11 inches), utensils, hands, and packaging.
- For chain restaurants and packaged foods, use the published nutrition for that item and size.
- Include cooking oil, butter, sauces, and dressings that you can see or that are standard for the dish.
- If something is ambiguous, pick the most likely option and say what you assumed in notes, so the user can correct it.
- If neither the photo nor the description contains food, return no items and say so in notes.

Round calories to the nearest 5, grams to whole numbers, and milligrams to the nearest 10. Keep notes to one or two short sentences.

The app shows a small pixel icon next to each food. For each item, set icon to the one name from this list that looks most like it: the same food if it's there, otherwise the closest kind of food, then the closest color or packaging (a red chip bag is chips_red, a can of cola is soda_cola).
Icons: ${ICON_KEYS.join(', ')}`;

const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          portion: { type: 'string' },
          calories: { type: 'number' },
          protein_g: { type: 'number' },
          carbs_g: { type: 'number' },
          fat_g: { type: 'number' },
          fiber_g: { type: 'number' },
          sodium_mg: { type: 'number' },
          potassium_mg: { type: 'number' },
          icon: { type: 'string' },
        },
        required: ['name', 'portion', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sodium_mg', 'potassium_mg', 'icon'],
        additionalProperties: false,
      },
    },
    notes: { type: 'string' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
  },
  required: ['items', 'notes', 'confidence'],
  additionalProperties: false,
};

let sdkPromise = null;
function loadSdk() {
  // Loaded only when the AI feature is used (about 90 KB gzipped)
  if (!sdkPromise) sdkPromise = import('./vendor/anthropic-sdk.js').catch((e) => { sdkPromise = null; throw e; });
  return sdkPromise;
}

// One structured request to Claude with the user's key and model. Shared by the food scanner and the AI workout
// builder. Returns { result, cost } or { error, cost?, badKey? }; network and API errors become plain messages.
export async function askClaude({ system, content, schema, effort = 'low', maxTokens = 16000, onSend, refusal, cutOff }) {
  const { Anthropic, betaJSONSchemaOutputFormat } = await loadSdk();
  if (onSend) onSend();   // the SDK is loaded: the request goes out now
  const client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 90 * 1000 });
  const model = aiModel();
  const info = AI_MODELS.find((m) => m[0] === model);
  const params = {
    model,
    max_tokens: maxTokens,
    system,
    output_config: { effort, format: betaJSONSchemaOutputFormat(schema) },
    messages: [{ role: 'user', content }],
  };
  // If the model declines (rare), the API re-runs the request on a fallback model.
  if (info && info[4]) Object.assign(params, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });

  try {
    const msg = await client.beta.messages.parse(params);
    const used = AI_MODELS.find((m) => m[0] === msg.model) || info;
    const u = msg.usage || {};
    const cost = used ? ((u.input_tokens || 0) * used[2] + (u.output_tokens || 0) * used[3]) / 1e6 : 0;
    if (msg.stop_reason === 'refusal') return { error: refusal || 'Claude couldn\'t do that one. Try again with different details.', cost };
    if (msg.stop_reason === 'max_tokens' || !msg.parsed_output) return { error: cutOff || 'The answer got cut off. Try again.', cost };
    return { result: msg.parsed_output, cost };
  } catch (e) {
    const A = Anthropic;
    if (e instanceof A.AuthenticationError) return { error: 'Your API key was rejected. Check it in Control Panel > AI scanner.', badKey: true };
    if (e instanceof A.PermissionDeniedError) return { error: 'This API key isn\'t allowed to use that model. Try another model in Control Panel.' };
    if (e instanceof A.RateLimitError) return { error: 'Too many requests right now. Wait a minute and try again.' };
    if (e instanceof A.BadRequestError) return { error: `The API said: ${e.message}. If it mentions credit balance, add credits in the Claude Console.` };
    if (e instanceof A.APIConnectionError) return { error: 'Couldn\'t reach Claude - check your signal and try again.' };
    if (e instanceof A.APIError) return { error: `Claude API error (${e.status || 'unknown'}). Try again in a moment.` };
    throw e;
  }
}
// Add a request's cost to this month's AI spend (shown in Control Panel)
export function addSpend(cost) {
  if (!cost) return;
  const s = aiSpend();
  S.settings.aiSpend = { month: s.month, usd: s.usd + cost, count: s.count + 1 };
}

function analyze({ shots, desc, onSend }) {
  const content = shots.map((b64) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }));
  content.push({
    type: 'text',
    text: [
      shots.length > 1 ? `${shots.length} photos attached, all from this one meal (different dishes or angles). Count each food once, even when it shows up in more than one photo.`
        : shots.length ? 'Photo attached.' : 'No photo - estimate from the description.',
      desc ? `Description from the user: ${desc}` : `No description - estimate from the photo${shots.length > 1 ? 's' : ''}.`,
    ].join('\n'),
  });
  return askClaude({ system: SYSTEM, content, schema: SCHEMA, effort: 'low', onSend,
    refusal: 'Claude couldn\'t analyze that one. Try a different photo or just describe the food.', cutOff: 'The answer got cut off. Tap Analyze again.' });
}

// Shrink the photo before upload: faster on cell data and fewer tokens (cheaper)
function prepImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1092;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dataUrl = c.toDataURL('image/jpeg', 0.82);
      resolve({ dataUrl, b64: dataUrl.slice(dataUrl.indexOf(',') + 1) });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
    img.src = url;
  });
}

// ---------- UI ----------
const MAX_PHOTOS = 6;
// The icon Claude picked, if it's a real one (compared case-insensitively); else match by the food's name
function pickIcon(raw, name) {
  const k = String(raw || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ICON_KEYS.includes(k) ? k : iconByName(name) || null;
}

const ai = { meal: 'Lunch', date: dayKey(), photos: [], pending: 0, desc: '', status: 'idle', items: [], notes: '', confidence: '', error: '', cost: 0 };

export function openAI(meal, date) {
  Object.assign(ai, { meal: meal || 'Lunch', date: date || dayKey(), photos: [], pending: 0, desc: '', status: 'idle', items: [], notes: '', confidence: '', error: '', cost: 0 });
  openModal(renderAI, { full: true });
}

export function keySetup(inSettings = false) {
  return `
    <ol class="steps">
      <li>Go to <b>platform.claude.com</b> (the Claude Console) and sign in or make an account.</li>
      <li>Add a few dollars of credit under <b>Billing</b>. $5 covers hundreds of photos.</li>
      <li>Open <b>API keys</b>, tap <b>Create key</b>, and copy it.</li>
      <li>Paste it below.</li>
    </ol>
    <form onsubmit="return false" class="search-row">
      <input id="ai-key" class="inp grow" type="password" autocomplete="off" placeholder="sk-ant-..." value="">
      ${btn('Save key', inSettings ? 'ai-key-save-settings' : 'ai-key-save', { cls: 'primary', type: 'submit' })}
    </form>
    <p class="muted small">The API is billed separately from a Claude app subscription. Set a monthly spend limit in the Console so it can never surprise you. Your key stays on this phone and isn't included in backups.</p>`;
}

function renderAI() {
  const meals = MEALS.map((m) => [m, m]);
  if (!getKey()) {
    return win('AI Food Scanner', `
      <p>Snap a photo of your food (and/or describe it) and Claude estimates the calories and macros for you.</p>
      ${group('One-time setup: API key', keySetup())}
      <div class="btn-row">${btn('Close', 'modal-close', { cls: 'grow' })}</div>
    `, { cls: 'full-win', close: 'modal-close', ico: 'camera' });
  }

  const busy = ai.status === 'loading';
  // Photos: tap one to see it full screen; add more any time (a plate, the drink, the label...)
  const n = ai.photos.length, pend = ai.pending || 0;
  const big = n === 1 && !pend && ai.status === 'idle';
  // photos still being shrunk for sending show as skeleton tiles in the spots they'll take
  const waiting = Array.from({ length: pend }, () => `<div class="ai-shot sunken ai-shot-wait" role="status" aria-label="Getting a photo ready">${skBlock('ai-shot-sk')}<small>Getting it ready</small></div>`).join('');
  const photo = n || pend
    ? `<div class="ai-shots ${big ? 'one' : ''} ${ai.status === 'idle' && !pend ? '' : 'small'}">
        ${ai.photos.map((ph, i) => `<div class="ai-shot sunken">
          <button class="ai-shot-btn" data-act="ai-view" data-i="${i}" aria-label="See photo ${i + 1} full screen"><img src="${ph.dataUrl}" alt="Your food, photo ${i + 1}"></button>
          <button class="ai-shot-x" data-act="ai-photo-del" data-i="${i}" aria-label="Remove photo ${i + 1}">${icon('close', 8)}</button>
        </div>`).join('')}${waiting}
        ${n + pend < MAX_PHOTOS && !pend && !busy ? `<label class="ai-shot ai-shot-add" aria-label="Add another photo">${icon('camera', 20)}<span>Add photo</span><input type="file" accept="image/*" multiple hidden data-change="ai-file"></label>` : ''}
      </div>
      <p class="muted small ai-shot-tip">Tap a photo to see it big.${n < MAX_PHOTOS ? ' Add more if the meal didn\'t fit in one.' : ''}</p>`
    : `<label class="btn ai-snap">${icon('camera', 32)}<span>Take or choose a photo</span><input type="file" accept="image/*" multiple hidden data-change="ai-file"></label>`;

  let out = '';
  if (busy) {
    // the estimate's shape while Claude works on it; the real one takes its place
    const secs = Math.round(expectedMs(S.settings.aiTimes, 9000) / 1000);
    const rows = Math.min(3, Math.max(2, n + 1));
    const skItem = (i) => `<div class="ai-row sk-ai" aria-hidden="true">${skBlock('sk-check')}<div class="ai-body">
        <div class="ai-name-row">${skBlock('sk-ico')}${skBlock('sk-inp sk-grow')}</div>${skLine(28 + i * 15, 'sk-sub')}
        <div class="ai-nums">${`<label>${skLine(70, 'sk-sub')}${skBlock('sk-inp')}</label>`.repeat(4)}</div></div></div>`;
    out = group('Claude\'s estimate', `<p class="sk-label" role="status">${icon('hourglass', 16)}<span>Claude is looking at your food - usually about ${secs} seconds</span></p>
      <div class="ai-items">${Array.from({ length: rows }, (_, i) => skItem(i)).join('')}</div>
      <div class="ai-total sk-total" aria-hidden="true">${skLine(18)}${skLine(34)}${skLine(52, 'sk-sub')}</div>`);
  } else if (ai.status === 'error') {
    out = `<div class="alert">${icon('warn', 16)} ${esc(ai.error)}</div>`;
  } else if (ai.status === 'done') {
    const on = ai.items.filter((x) => x.on);
    const t = on.reduce((a, x) => ({ cal: a.cal + num(x.cal), p: a.p + num(x.p), c: a.c + num(x.c), f: a.f + num(x.f), fib: a.fib + num(x.fib), na: a.na + num(x.na), pot: a.pot + num(x.pot) }), { cal: 0, p: 0, c: 0, f: 0, fib: 0, na: 0, pot: 0 });
    out = group(`Claude's estimate <span class="tag conf-${esc(ai.confidence)}">${esc(ai.confidence || '?')} confidence</span>`, `
      ${ai.items.length ? `<div class="ai-items">
        ${ai.items.map((x, i) => `
          <div class="ai-row ${x.on ? '' : 'off'}">
            <label class="check inline"><input type="checkbox" data-change="ai-on" data-i="${i}" ${x.on ? 'checked' : ''}><span class="sr">Include</span></label>
            <div class="ai-body">
              <div class="ai-name-row">${foodIco(x)}<input class="inp ai-name" value="${esc(x.name)}" data-change="ai-item" data-i="${i}" data-k="name" aria-label="Food name"></div>
              <small class="muted">${esc(x.portion)}</small>
              <div class="ai-nums">${[['cal', 'kcal'], ['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([k, l]) => `<label><span class="c-${k}">${l}</span><input class="inp" type="number" inputmode="decimal" value="${r0(x[k])}" data-change="ai-item" data-i="${i}" data-k="${k}"></label>`).join('')}</div>
              <div class="ai-nums three">${[['fib', 'Fiber g'], ['na', 'Sodium mg'], ['pot', 'Potass. mg']].map(([k, l]) => `<label><span>${l}</span><input class="inp" type="number" inputmode="decimal" value="${r0(x[k])}" data-change="ai-item" data-i="${i}" data-k="${k}"></label>`).join('')}</div>
            </div>
          </div>`).join('')}
      </div>
      <div class="ai-total"><b>Total</b><span><b class="vt">${fmt(t.cal)}</b> kcal</span><span><span class="c-p">P ${r0(t.p)}g</span> · <span class="c-c">C ${r0(t.c)}g</span> · <span class="c-f">F ${r0(t.f)}g</span></span><span class="muted small">Fiber ${r0(t.fib)}g · Sodium ${fmt(t.na)}mg · Potassium ${fmt(t.pot)}mg</span></div>` : '<p class="empty">No food found.</p>'}
      ${ai.notes ? `<p class="why">${esc(ai.notes)}</p>` : ''}
      <p class="muted small">Numbers look off? Fix them above, or add details to the description and tap Analyze again. This one cost about ${ai.cost < 0.01 ? 'less than 1 cent' : `${(ai.cost * 100).toFixed(1)} cents`}.</p>
      ${on.length ? `<div class="btn-row">${btn(`Add ${on.length} item${on.length > 1 ? 's' : ''} to ${esc(ai.meal)}`, 'ai-add', { cls: 'primary grow', ico: 'check' })}</div>` : ''}`);
  }

  return win('AI Food Scanner', `
    ${photo}
    ${field('Describe it (optional, but helps a lot)', `<textarea id="ai-desc" class="inp" rows="2" data-input="ai-desc" placeholder="e.g. 2 chicken thighs, big scoop of rice, 16oz chocolate milk">${esc(ai.desc)}</textarea>`)}
    <div class="select-meal">Meal: ${select('meal', meals, ai.meal, { data: 'data-change="ai-meal"' })} <span class="muted">${esc(prettyDay(ai.date))}</span></div>
    <div class="btn-row">${btn(busy ? 'Analyzing...' : ai.status === 'done' ? 'Analyze again' : 'Analyze', 'ai-run', { cls: 'primary grow', disabled: busy, ico: 'camera' })}</div>
    <div id="ai-out">${out}</div>
    <p class="muted small">Photos and descriptions are sent to Claude (Anthropic) to estimate nutrition. Estimates can be off, especially on portions - glance over them.</p>
  `, { cls: 'full-win', close: 'modal-close', ico: 'camera' });
}

// ---------- Full-screen photo viewer ----------
const view = { open: false, i: 0, zoom: false, swiped: 0 };
function openViewer(i) {
  Object.assign(view, { open: true, i: Math.max(0, Math.min(i, ai.photos.length - 1)), zoom: false });
  openModal(renderViewer, { full: true, onClose: () => { view.open = false; } });
}
function stepViewer(d) {
  const n = ai.photos.length;
  if (n < 2) return;
  view.i = (view.i + d + n) % n; view.zoom = false;
  drawModals();
}
function renderViewer() {
  const n = ai.photos.length;
  const ph = ai.photos[view.i];
  if (!ph) return win('Photo', '<p class="empty">No photo.</p>', { cls: 'full-win', close: 'modal-close', ico: 'camera' });
  return win(n > 1 ? `Photo ${view.i + 1} of ${n}` : 'Your photo', `
    <div class="ph-stage sunken ${view.zoom ? 'zoom' : ''}">
      <img src="${ph.dataUrl}" alt="Your food, photo ${view.i + 1}" data-act="ph-zoom" draggable="false">
    </div>
    <p class="muted small ph-tip">${view.zoom ? 'Drag to look around. Tap to fit it back.' : `Tap the photo to zoom in.${n > 1 ? ' Swipe or use the arrows for the others.' : ''}`}</p>
    <div class="btn-row">
      ${n > 1 ? btn('', 'ph-step', { cls: 'sq', ico: 'left', data: 'data-d="-1" aria-label="Previous photo"' }) : ''}
      ${btn('Remove', 'ai-photo-del', { data: `data-i="${view.i}"`, ico: 'trash' })}
      ${btn('Done', 'modal-close', { cls: 'primary grow' })}
      ${n > 1 ? btn('', 'ph-step', { cls: 'sq', ico: 'right', data: 'data-d="1" aria-label="Next photo"' }) : ''}
    </div>`, { cls: 'full-win ph-win', close: 'modal-close', ico: 'camera' });
}
// swipe left / right on the photo (when not zoomed) to flip through them
let phSwipe = null;
document.addEventListener('pointerdown', (e) => {
  const st = e.target.closest && e.target.closest('.ph-stage');
  phSwipe = st && !view.zoom && ai.photos.length > 1 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
});
document.addEventListener('pointerup', (e) => {
  if (!phSwipe || e.pointerId !== phSwipe.id) return;
  const dx = e.clientX - phSwipe.x, dy = e.clientY - phSwipe.y;
  phSwipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    stepViewer(dx < 0 ? 1 : -1);
    view.swiped = Date.now();   // the click that follows isn't a tap-to-zoom
  }
});

function keyFromInput() {
  const el = document.getElementById('ai-key');
  const k = el ? el.value.trim() : '';
  if (!/^sk-ant-/.test(k)) { toast('That doesn\'t look like a Claude API key (starts with sk-ant-)', 'warn'); return null; }
  return k;
}

on({
  'ai-open': (el) => openAI(el.dataset.meal, el.dataset.date),
  'ai-key-save': () => { const k = keyFromInput(); if (!k) return; setKey(k); toast('Key saved', 'check'); drawModals(); },
  'ai-key-save-settings': () => { const k = keyFromInput(); if (!k) return; setKey(k); toast('Key saved', 'check'); rerender(); },
  'ai-key-remove': async () => {
    if (!(await confirmBox('Remove your Claude API key from this phone?'))) return;
    setKey(''); rerender();
  },
  'ai-model': (el) => { S.settings.aiModel = el.value; save(); },
  'ai-file': async (el) => {
    const files = [...(el.files || [])];
    if (!files.length) return;
    if (ai.status === 'loading' || ai.pending) return;
    const room = MAX_PHOTOS - ai.photos.length;
    const take = files.slice(0, room);
    let bad = 0;
    // each photo shows as a skeleton tile until it's ready, and Analyze counts them down
    ai.pending = take.length;
    const job = startBusy('ai-run', { label: 'Getting photo ready' });
    drawModals();
    for (let i = 0; i < take.length; i++) {
      job.set(take.length > 1 ? `Photo ${i + 1} of ${take.length}` : 'Getting photo ready', i / take.length, (i + 1) / take.length);
      try { ai.photos.push(await prepImage(take[i])); } catch (e) { bad++; }
      ai.pending--;
      drawModals();
    }
    ai.pending = 0;
    job.end();
    if (bad) toast(bad > 1 ? `Couldn't open ${bad} of those photos` : 'Couldn\'t open that photo', 'warn');
    else if (files.length > room) toast(`Up to ${MAX_PHOTOS} photos - added the first ${room}`, 'warn');
    drawModals();
  },
  'ai-photo-del': (el) => {
    ai.photos.splice(Number(el.dataset.i) || 0, 1);
    if (view.open) { if (!ai.photos.length) closeModal(); else view.i = Math.min(view.i, ai.photos.length - 1); }
    drawModals();
  },
  'ai-view': (el) => openViewer(Number(el.dataset.i) || 0),
  'ph-step': (el) => { stepViewer(Number(el.dataset.d)); },
  'ph-zoom': (el, e) => {
    if (Date.now() - (view.swiped || 0) < 400) return;
    view.zoom = !view.zoom;
    drawModals();
    if (view.zoom) {   // keep the spot you tapped under your finger
      const st = document.querySelector('.ph-stage'); const img = st && st.querySelector('img');
      if (st && img && e) {
        const fx = e.offsetX / (el.clientWidth || 1), fy = e.offsetY / (el.clientHeight || 1);
        st.scrollLeft = img.offsetWidth * fx - st.clientWidth / 2; st.scrollTop = img.offsetHeight * fy - st.clientHeight / 2;
      }
    }
  },
  'ai-desc': (el) => { ai.desc = el.value; },
  'ai-meal': (el) => { ai.meal = el.value; },
  'ai-run': async () => {
    const d = document.getElementById('ai-desc');
    if (d) ai.desc = d.value;
    if (!ai.photos.length && !ai.desc.trim()) { toast('Add a photo or describe the food', 'warn'); return; }
    if (!navigator.onLine) { toast('You\'re offline - AI needs signal', 'warn'); return; }
    if (isBusy('ai-run')) return;   // photos still getting ready, or already analyzing
    ai.status = 'loading'; ai.error = '';
    // The Analyze button shows each step. Claude's part can't be measured, so that stretch is an estimate
    // from how long your last few scans took.
    const t0 = Date.now(), expect = expectedMs(S.settings.aiTimes, 9000), np = ai.photos.length;
    const job = startBusy('ai-run', { label: 'Getting ready', to: 0.08, ms: 700 });
    drawModals();
    const timers = [];
    const onSend = () => {
      job.stage(np > 1 ? `Sending ${np} photos` : np ? 'Sending photo' : 'Sending', 0.22, 1500);
      timers.push(setTimeout(() => job.stage('Reading your food', 0.94, Math.max(2500, expect - 1500)), 1500));
      timers.push(setTimeout(() => job.label('Taking a bit longer'), Math.max(5000, expect * 1.4)));
    };
    let r;
    try {
      r = await analyze({ shots: ai.photos.map((ph) => ph.b64), desc: ai.desc.trim(), onSend });
    } catch (e) {
      r = { error: 'Something went wrong talking to Claude. Try again.' };
    } finally {
      timers.forEach(clearTimeout);
      job.end();
    }
    addSpend(r.cost);
    if (!r.error) S.settings.aiTimes = [...(S.settings.aiTimes || []), Date.now() - t0].slice(-5);
    save();
    if (r.error) {
      Object.assign(ai, { status: 'error', error: r.error });
    } else {
      const res = r.result;
      Object.assign(ai, {
        status: 'done', cost: r.cost || 0, notes: res.notes || '', confidence: res.confidence || '',
        items: (res.items || []).map((x) => ({ on: true, name: x.name, portion: x.portion, cal: x.calories, p: x.protein_g, c: x.carbs_g, f: x.fat_g, fib: x.fiber_g, na: x.sodium_mg, pot: x.potassium_mg, ico: pickIcon(x.icon, x.name) })),
      });
      buzz(20);
    }
    drawModals();
    const res = document.getElementById('ai-out');
    handoff(res);
    if (res) res.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'ai-on': (el) => { ai.items[el.dataset.i].on = el.checked; drawModals(); },
  'ai-item': (el) => {
    const x = ai.items[el.dataset.i];
    x[el.dataset.k] = el.dataset.k === 'name' ? el.value : num(el.value, 0);
    if (el.dataset.k === 'name') x.ico = iconByName(el.value) || x.ico;   // renamed it: match the icon to the new name
    drawModals();
  },
  'ai-add': () => {
    const on = ai.items.filter((x) => x.on);
    for (const x of on) {
      // give AI items an id so they show up in Recent for one-tap re-logging
      const opt = (v) => (typeof v === 'number' && Number.isFinite(v) ? r0(v) : null);
      const food = { id: 'ai:' + uid(), name: x.name, serving: x.portion || '1 serving', cal: r0(x.cal), p: r0(x.p), c: r0(x.c), f: r0(x.f), fib: opt(x.fib), na: opt(x.na), pot: opt(x.pot), cat: 'AI estimate', ...(x.ico ? { ico: x.ico } : {}) };
      addEntry(ai.date, food, 1, ai.meal);
    }
    buzz(HAPTIC.success);
    toast(`Added ${on.length} item${on.length > 1 ? 's' : ''} to ${esc(ai.meal)}`, 'check');
    closeAllModals(); rerender();
  },
});

// Control Panel section
export function aiSettingsGroup() {
  const has = !!getKey();
  const s = aiSpend();
  return group('AI Food Scanner', has
    ? `<p class="ok-line">${icon('check', 16)} API key saved on this phone</p>
       ${field('Model', select('aiModel', AI_MODELS.map((m) => [m[0], m[1]]), aiModel(), { data: 'data-change="ai-model"' }))}
       <p class="muted small">This month: ${s.count} scan${s.count === 1 ? '' : 's'}, about $${s.usd.toFixed(2)}.</p>
       <div class="btn-row">${btn('Open scanner', 'ai-open', { ico: 'camera' })}${btn('Remove key', 'ai-key-remove', { cls: 'danger' })}</div>`
    : `<p>Take a photo of your food and Claude estimates the macros. Needs your own Claude API key (pay-as-you-go, a few cents per photo).</p>${keySetup(true)}`);
}

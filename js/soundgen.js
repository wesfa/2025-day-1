// Sleep sounds, made from scratch. Every sound here is synthesized from numbers - no recordings - as a 60-second
// loop that joins up with no seam. Pure functions with no DOM, so they run in the sound worker (soundworker.js),
// on the page, or in Node tests.
//
// How the loops stay seamless: noise is filtered "around the circle" (the filter warms up on the end of the loop
// before it runs from the start), every steady tone has a whole number of cycles per loop, and one-off events
// (drops, chirps, ticks) that run past the end wrap round to the start.

export const RATE = 32000;              // samples per second
export const LOOP = 60;                 // seconds per loop
export const N = RATE * LOOP;
const CR = 64;                          // slow envelopes are worked out every 64 samples (2 ms)
const M = N / CR;
const TAU = Math.PI * 2;
const OFF = Math.round(N * 0.381966);   // the right ear hears "wide" sounds from a different point in the loop

export const CATS = [['noise', 'Noise'], ['water', 'Rain & water'], ['nature', 'Nature'], ['travel', 'Drives & travel'], ['home', 'Home'], ['tones', 'Calm tones']];

// lvl evens out how loud each sound feels; wide = stereo spread (off for sounds with a steady pitch or beat)
export const SOUNDS = [
  { id: 'white', name: 'White noise', cat: 'noise', lvl: 0.42, wide: 1, desc: 'An even hiss across every pitch' },
  { id: 'pink', name: 'Pink noise', cat: 'noise', lvl: 0.6, wide: 1, desc: 'Softer than white, like steady rain' },
  { id: 'brown', name: 'Brown noise', cat: 'noise', lvl: 1, wide: 1, desc: 'Deep and rumbly, like a far-off waterfall' },
  { id: 'black', name: 'Black noise', cat: 'noise', lvl: 0.5, wide: 1, desc: 'Almost silence - a very faint, deep rumble' },
  { id: 'green', name: 'Green noise', cat: 'noise', lvl: 0.75, wide: 1, desc: 'The middle pitches, like a calm river' },
  { id: 'grey', name: 'Grey noise', cat: 'noise', lvl: 0.7, wide: 1, desc: 'Tuned to sound equally loud at every pitch' },
  { id: 'blue', name: 'Blue noise', cat: 'noise', lvl: 0.32, wide: 1, desc: 'Bright and airy, like a fine spray' },

  { id: 'rain', name: 'Rain', cat: 'water', lvl: 0.8, wide: 1, desc: 'Steady rain outside' },
  { id: 'drizzle', name: 'Light rain', cat: 'water', lvl: 0.8, wide: 1, desc: 'A soft drizzle' },
  { id: 'downpour', name: 'Heavy rain', cat: 'water', lvl: 0.75, wide: 1, desc: 'A full downpour' },
  { id: 'tent', name: 'Rain on a tent', cat: 'water', lvl: 0.9, wide: 1, desc: 'Drops tapping on the fabric above you' },
  { id: 'window', name: 'Rain on a window', cat: 'water', lvl: 0.85, wide: 1, desc: 'Drops ticking on the glass, heard from inside' },
  { id: 'thunder', name: 'Thunder', cat: 'water', lvl: 1, wide: 0, desc: 'Rolling thunder now and then' },
  { id: 'ocean', name: 'Ocean waves', cat: 'water', lvl: 0.9, wide: 1, desc: 'Waves rolling in and washing out' },
  { id: 'lake', name: 'Lake shore', cat: 'water', lvl: 1, wide: 1, desc: 'Little waves lapping at the shore' },
  { id: 'stream', name: 'Stream', cat: 'water', lvl: 0.8, wide: 1, desc: 'A babbling brook' },
  { id: 'waterfall', name: 'Waterfall', cat: 'water', lvl: 0.75, wide: 1, desc: 'A big, steady rush of water' },
  { id: 'underwater', name: 'Underwater', cat: 'water', lvl: 1, wide: 1, desc: 'Deep, muffled and calm, with bubbles' },

  { id: 'crickets', name: 'Crickets', cat: 'nature', lvl: 0.6, wide: 1, desc: 'A field of crickets at night' },
  { id: 'cicadas', name: 'Cicadas', cat: 'nature', lvl: 0.45, wide: 1, desc: 'A summer evening buzz' },
  { id: 'frogs', name: 'Frogs', cat: 'nature', lvl: 0.7, wide: 1, desc: 'Peepers and croakers by a pond' },
  { id: 'owls', name: 'Owls', cat: 'nature', lvl: 0.75, wide: 1, desc: 'Soft hoots calling across the woods' },
  { id: 'loons', name: 'Loons', cat: 'nature', lvl: 0.65, wide: 1, desc: 'Long calls echoing over a lake' },
  { id: 'whales', name: 'Whale song', cat: 'nature', lvl: 0.8, wide: 1, desc: 'Slow songs from deep water' },
  { id: 'birds', name: 'Morning birds', cat: 'nature', lvl: 0.55, wide: 1, desc: 'Birdsong at dawn - nice for naps or waking up' },
  { id: 'wind', name: 'Wind', cat: 'nature', lvl: 0.85, wide: 1, desc: 'Gusts rising and falling' },
  { id: 'leaves', name: 'Wind in trees', cat: 'nature', lvl: 0.7, wide: 1, desc: 'Leaves rustling in a breeze' },
  { id: 'fire', name: 'Campfire', cat: 'nature', lvl: 0.85, wide: 1, desc: 'A crackling fire' },
  { id: 'chimes', name: 'Wind chimes', cat: 'nature', lvl: 0.5, wide: 1, desc: 'Soft chimes in a light breeze' },
  { id: 'cave', name: 'Cave drips', cat: 'nature', lvl: 0.75, wide: 1, desc: 'Water dripping in a big echoing cave' },

  { id: 'carrain', name: 'Car in the rain', cat: 'travel', lvl: 1, wide: 1, desc: 'A night drive with rain drumming on the roof' },
  { id: 'highway', name: 'Distant highway', cat: 'travel', lvl: 1, wide: 1, desc: 'The far-off hum of a highway at night' },
  { id: 'train', name: 'Train', cat: 'travel', lvl: 0.95, wide: 0, desc: 'Clickety-clack on the rails' },
  { id: 'plane', name: 'Plane cabin', cat: 'travel', lvl: 1, wide: 1, desc: 'The steady roar of a long flight' },
  { id: 'boat', name: 'Boat', cat: 'travel', lvl: 0.85, wide: 1, desc: 'A wooden boat creaking on calm water' },
  { id: 'spaceship', name: 'Spaceship', cat: 'travel', lvl: 1, wide: 1, desc: 'A deep engine hum drifting through space' },

  { id: 'fan', name: 'Fan', cat: 'home', lvl: 0.9, wide: 1, desc: 'A box fan on medium' },
  { id: 'ac', name: 'Air conditioner', cat: 'home', lvl: 0.9, wide: 1, desc: 'Cool air and a low hum' },
  { id: 'dryer', name: 'Clothes dryer', cat: 'home', lvl: 0.95, wide: 0, desc: 'A warm tumble and hum' },
  { id: 'hairdryer', name: 'Hair dryer', cat: 'home', lvl: 0.5, wide: 1, desc: 'A strong, steady whoosh' },
  { id: 'shower', name: 'Shower', cat: 'home', lvl: 0.6, wide: 1, desc: 'Running water in the bathroom' },
  { id: 'clock', name: 'Clock', cat: 'home', lvl: 0.55, wide: 0, desc: 'A small clock ticking' },
  { id: 'oldclock', name: 'Grandfather clock', cat: 'home', lvl: 0.65, wide: 0, desc: 'A slow, deep tick-tock' },
  { id: 'heart', name: 'Heartbeat', cat: 'home', lvl: 1, wide: 0, desc: 'A slow, steady heartbeat' },
  { id: 'womb', name: 'Womb', cat: 'home', lvl: 1, wide: 0, desc: 'A muffled heartbeat and whoosh' },
  { id: 'purr', name: 'Cat purring', cat: 'home', lvl: 1, wide: 0, desc: 'A cat purring on your chest' },

  { id: 'drone', name: 'Deep hum', cat: 'tones', lvl: 0.75, wide: 0, desc: 'A warm, low chord' },
  { id: 'bowl', name: 'Singing bowl', cat: 'tones', lvl: 0.55, wide: 0, desc: 'A bowl struck now and then, ringing out' },
  { id: 'musicbox', name: 'Music box', cat: 'tones', lvl: 0.45, wide: 0, desc: 'A slow little tune' },
  { id: 'delta', name: 'Delta waves', cat: 'tones', lvl: 0.55, wide: 0, desc: 'A 2 Hz binaural beat - use headphones' },
  { id: 'theta', name: 'Theta waves', cat: 'tones', lvl: 0.55, wide: 0, desc: 'A 6 Hz binaural beat - use headphones' },
];
export const BY_ID = Object.fromEntries(SOUNDS.map((s) => [s.id, s]));

// Ready-made mixes (volumes 0-100)
export const PRESETS = [
  { id: 'drive', name: 'Rainy night drive', mix: { carrain: 75, drizzle: 25 } },
  { id: 'desert', name: 'Desert highway', mix: { crickets: 55, highway: 60, wind: 15 } },
  { id: 'storm', name: 'Thunderstorm', mix: { rain: 65, thunder: 55 } },
  { id: 'summer', name: 'Summer night', mix: { crickets: 55, frogs: 35, stream: 20 } },
  { id: 'forest', name: 'Night forest', mix: { crickets: 40, owls: 35, leaves: 30 } },
  { id: 'camp', name: 'Campfire', mix: { fire: 70, crickets: 30, wind: 15 } },
  { id: 'ocean', name: 'Ocean', mix: { ocean: 75, wind: 15 } },
  { id: 'cabin', name: 'Lake cabin', mix: { lake: 55, loons: 35, crickets: 25 } },
  { id: 'fanrain', name: 'Fan + rain', mix: { fan: 60, rain: 35 } },
  { id: 'flight', name: 'Night flight', mix: { plane: 75, brown: 15 } },
  { id: 'cozy', name: 'Cozy room', mix: { purr: 45, clock: 30, window: 40, fire: 25 } },
  { id: 'sleeper', name: 'Sleeper train', mix: { train: 70, drizzle: 25 } },
  { id: 'space', name: 'Deep space', mix: { spaceship: 70, drone: 30 } },
  { id: 'tentrain', name: 'Tent in a storm', mix: { tent: 70, thunder: 25 } },
  { id: 'deep', name: 'Deep sea', mix: { underwater: 60, whales: 40 } },
  { id: 'lullaby', name: 'Lullaby', mix: { musicbox: 55, pink: 20 } },
];

// ---------------- building blocks ----------------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedOf(id) { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const idx = (at) => ((Math.floor(at) % N) + N) % N;
const grid = (f) => Math.round(f * LOOP) / LOOP;   // a pitch with a whole number of cycles per loop

function white(r) { const b = new Float32Array(N); for (let i = 0; i < N; i++) b[i] = r() * 2 - 1; return b; }

// Run a filter around the loop: warm it up on the end first so its state at the start matches the end
function run(src, step, warm = 4 * RATE) {
  const out = new Float32Array(N);
  for (let i = N - Math.min(warm, N); i < N; i++) step(src[i], i);
  for (let i = 0; i < N; i++) out[i] = step(src[i], i);
  return out;
}
const chain = (...fs) => (x, i) => { for (const f of fs) x = f(x, i); return x; };

// RBJ biquads: lp, hp, bp (0 dB peak), peak, ls, hs
function biquad(type, f, q = 0.7071, db = 0) {
  const w = TAU * Math.min(f, RATE * 0.45) / RATE, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (db / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else {
    const sq = 2 * Math.sqrt(A) * al, sg = type === 'ls' ? 1 : -1;
    b0 = A * ((A + 1) - sg * (A - 1) * c + sq); b1 = sg * 2 * A * ((A - 1) - sg * (A + 1) * c); b2 = A * ((A + 1) - sg * (A - 1) * c - sq);
    a0 = (A + 1) + sg * (A - 1) * c + sq; a1 = -sg * 2 * ((A - 1) + sg * (A + 1) * c); a2 = (A + 1) + sg * (A - 1) * c - sq;
  }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let z1 = 0, z2 = 0;
  return (x) => { const y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; };
}
// State-variable filter whose pitch can move: fAt(j) gives the frequency at control step j
function svf(mode, fAt, q) {
  let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0, last = -1;
  const k = 1 / q;
  return (x, i) => {
    const j = (i / CR) | 0;
    if (j !== last) { last = j; const g = Math.tan(Math.PI * Math.min(fAt(j), RATE * 0.45) / RATE); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return mode === 'bp' ? k * v1 : v2;
  };
}
// Paul Kellet's pink filter
function pinkStep() {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return (x) => {
    b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
    const y = b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362; b6 = x * 0.115926;
    return y * 0.11;
  };
}
function brownStep(leak = 0.996) { let y = 0; return (x) => (y = leak * y + x * 0.06); }
const pink = (r) => run(white(r), pinkStep());
const brown = (r, leak) => run(white(r), chain(brownStep(leak), biquad('hp', 22)));

function rms(b) { let s = 0; for (let i = 0; i < b.length; i += 4) s += b[i] * b[i]; return Math.sqrt(s / (b.length / 4)) || 1e-9; }
function scaled(b, target) { const g = target / rms(b); for (let i = 0; i < b.length; i++) b[i] *= g; return b; }
function addTo(dst, src, g = 1) { for (let i = 0; i < N; i++) dst[i] += src[i] * g; return dst; }
const air = (r, amt) => scaled(run(white(r), chain(pinkStep(), biquad('lp', 600, 0.6), biquad('hp', 80, 0.6))), amt);

// A slow random wobble that loops: a few sine waves with whole cycles per loop. About -1..1, one value per control step.
function wobble(r, minC, maxC, parts = 4) {
  const comps = Array.from({ length: parts }, () => [minC + Math.floor(r() * (maxC - minC + 1)), r() * TAU, 0.4 + r()]);
  const out = new Float32Array(M);
  let peak = 0;
  for (let j = 0; j < M; j++) {
    let v = 0;
    for (const [c, p, a] of comps) v += a * Math.sin(TAU * c * j / M + p);
    out[j] = v; peak = Math.max(peak, Math.abs(v));
  }
  for (let j = 0; j < M; j++) out[j] /= peak || 1;
  return out;
}
// Read a control array at sample i (linear in between)
function at(c, i) { const p = i / CR, j = p | 0, f = p - j; const a = c[j % M], b = c[(j + 1) % M]; return a + (b - a) * f; }
const gateOf = (c, i) => Math.max(0, Math.min(1, (at(c, idx(i)) + 0.45) * 1.6));   // 0 = resting, 1 = going

// A steady sine that loops exactly (rotating phasor, renormalized now and then)
function osc(f) {
  const w = TAU * grid(f) / RATE, cw = Math.cos(w), sw = Math.sin(w);
  let c = 1, s = 0, n = 0;
  return () => {
    const v = s; const nc = c * cw - s * sw; s = c * sw + s * cw; c = nc;
    if (++n === 4096) { n = 0; const m = 1 / Math.hypot(c, s); c *= m; s *= m; }
    return v;
  };
}
function addTone(buf, f, amp, ampAt) { const o = osc(f); for (let i = 0; i < N; i++) buf[i] += amp * o() * (ampAt ? ampAt(i) : 1); }

// One-off events, wrapping past the end of the loop
function ping(buf, start, f, tau, amp, ph = 0, att = 0) {
  const len = Math.min(Math.ceil(tau * 5 * RATE), N);
  const w = TAU * f / RATE, cw = Math.cos(w), sw = Math.sin(w), d = Math.exp(-1 / (tau * RATE));
  const da = att ? Math.exp(-1 / (att * RATE)) : 0;
  let c = Math.cos(ph), s = Math.sin(ph), e = amp, ae = 1, k = idx(start);
  for (let j = 0; j < len; j++) {
    buf[k] += e * s * (1 - ae);
    const nc = c * cw - s * sw; s = c * sw + s * cw; c = nc; e *= d; ae *= da;
    if (++k === N) k = 0;
  }
}
// A bubble: a quick ping whose pitch climbs as it pops
function bubble(buf, start, f0, tau, amp, rise) {
  const len = Math.ceil(tau * 5 * RATE), d = Math.exp(-1 / (tau * RATE));
  let c = 1, s = 0, e = amp, k = idx(start), cw = 1, sw = 0;
  for (let j = 0; j < len; j++) {
    if ((j & 7) === 0) { const w = TAU * f0 * (1 + rise * j / len) / RATE; cw = Math.cos(w); sw = Math.sin(w); }
    buf[k] += e * s * (j < 24 ? j / 24 : 1);
    const nc = c * cw - s * sw; s = c * sw + s * cw; c = nc; e *= d;
    if (++k === N) k = 0;
  }
}
// A swell of band-passed noise: rises over `rise` of its length, then falls
function swell(buf, start, r, f, q, dur, amp, rise = 0.35) {
  const len = Math.ceil(dur * RATE), bp = biquad('bp', f, q);
  let k = idx(start);
  for (let j = 0; j < len; j++) {
    const x = j / len;
    const e = x < rise ? Math.sin(Math.PI / 2 * x / rise) ** 2 : Math.cos(Math.PI / 2 * (x - rise) / (1 - rise)) ** 2;
    buf[k] += amp * e * bp(r() * 2 - 1);
    if (++k === N) k = 0;
  }
}
// A voiced call (hoots, loon wails, whale song, birdsong): pitch follows [time s, Hz] points
function voice(buf, start, pts, amp, { harm = [1], vib = 0, vibF = 5, att = 0.06, rel = 0.15, breath = 0 } = {}, r = Math.random) {
  const dur = pts[pts.length - 1][0], len = Math.ceil(dur * RATE);
  let ph = 0, seg = 0, nz = 0, k = idx(start);
  for (let j = 0; j < len; j++) {
    const t = j / RATE;
    while (seg < pts.length - 2 && t > pts[seg + 1][0]) seg++;
    const [t0, f0] = pts[seg], [t1, f1] = pts[seg + 1];
    const x = Math.min(1, Math.max(0, (t - t0) / ((t1 - t0) || 1)));
    let f = f0 + (f1 - f0) * x * x * (3 - 2 * x);
    if (vib) f *= 1 + vib * Math.sin(TAU * vibF * t);
    ph += TAU * f / RATE;
    const e = Math.min(1, t / att, (dur - t) / rel);
    let v = 0;
    for (let h = 0; h < harm.length; h++) if (harm[h]) v += harm[h] * Math.sin(ph * (h + 1));
    if (breath) { nz += 0.25 * ((r() * 2 - 1) - nz); v += breath * nz; }
    buf[k] += amp * e * v;
    if (++k === N) k = 0;
  }
}
// A simple room/cave echo (Freeverb-style: parallel combs, then allpasses)
function reverb(fb = 0.84, damp = 0.3) {
  const sc = RATE / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491].map((d) => ({ b: new Float32Array(Math.round(d * sc)), i: 0, f: 0 }));
  const alls = [556, 441, 341].map((d) => ({ b: new Float32Array(Math.round(d * sc)), i: 0 }));
  return (x) => {
    let y = 0;
    for (const c of combs) { const o = c.b[c.i]; c.f = o * (1 - damp) + c.f * damp; c.b[c.i] = x + c.f * fb; if (++c.i === c.b.length) c.i = 0; y += o; }
    y /= combs.length;
    for (const a of alls) { const o = a.b[a.i]; const v = -y + o; a.b[a.i] = y + o * 0.5; if (++a.i === a.b.length) a.i = 0; y = v; }
    return y;
  };
}
const echo = (dry, fb, damp) => run(dry, reverb(fb, damp), 10 * RATE);

// ---------------- the sounds ----------------
function rainy(r, { bed = 0.16, lo = 450, hi = 8500, light = 240, lightF = [2200, 5000], heavy = 7, heavyF = [900, 1300], heavyTau = [0.004, 0.008], rumble = 0, soft = 11000 } = {}) {
  const out = scaled(run(white(r), chain(pinkStep(), biquad('hp', lo, 0.6), biquad('lp', hi, 0.6))), bed);
  const sw = wobble(r, 3, 12, 5);
  for (let i = 0; i < N; i++) out[i] *= 0.85 + 0.15 * at(sw, i);
  for (let k = 0, n = light * LOOP; k < n; k++) {
    const big = r() ** 3;
    ping(out, r() * N, Math.max(600, lightF[0] + r() * lightF[1] - big * 1500), 0.0012 + r() * 0.0025, 0.03 + big * 0.25, r() * TAU);
  }
  for (let k = 0, n = heavy * LOOP; k < n; k++) ping(out, r() * N, heavyF[0] + r() * heavyF[1], heavyTau[0] + r() * heavyTau[1], 0.12 + r() ** 2 * 0.35, 0, 0.0004);
  if (rumble) addTo(out, scaled(run(white(r), chain(brownStep(), biquad('lp', 220), biquad('hp', 30))), rumble));
  return run(out, biquad('lp', soft, 0.6));
}

function boom(out, r, start, amp, near) {
  const dur = Math.round((7 + r() * 4) * RATE);
  const att = (near ? 0.05 : 0.35) + r() * 0.2, tau = 2.2 + r() * 1.5;
  const lumps = Array.from({ length: 3 + (r() * 3 | 0) }, () => [0.6 + r() * 4, 0.3 + r() * 0.8, 0.3 + r() * 0.6]);
  const rolls = Array.from({ length: 4 }, () => [0.6 + r() * 2.5, r() * TAU]);
  let b = 0, y1 = 0, y2 = 0, k = idx(start);
  for (let j = 0; j < dur; j++) {
    const t = j / RATE;
    let e = (1 - Math.exp(-t / att)) * Math.exp(-t / tau);
    for (const [lt, lw, ls] of lumps) e += ls * Math.exp(-(((t - lt) / lw) ** 2)) * Math.exp(-t / (tau * 1.6));
    let roll = 0;
    for (const [f, p] of rolls) roll += Math.sin(TAU * f * t + p);
    e *= 0.75 + 0.06 * roll;
    b = 0.998 * b + (r() * 2 - 1) * 0.06;
    const fc = (near ? 110 : 80) + (near ? 900 : 300) * Math.exp(-t / 0.5), a = 1 - Math.exp(-TAU * fc / RATE);
    y1 += a * (b - y1); y2 += a * (y1 - y2);
    let v = y2 * e * 6;
    if (near && t < 0.3) v += (r() * 2 - 1) * 0.35 * Math.exp(-t / 0.06);
    out[k] += v * amp;
    if (++k === N) k = 0;
  }
}

function heartBeats(r, perLoop = 58) {
  const out = new Float32Array(N), sp = N / perLoop;
  const beat = (start, amp, f1, f2, tau) => {
    const len = Math.ceil(tau * 7 * RATE);
    let ph = 0, k = idx(start);
    for (let j = 0; j < len; j++) {
      const t = j / RATE, f = f2 + (f1 - f2) * Math.exp(-t / 0.02);
      ph += TAU * f / RATE;
      const e = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / tau);
      out[k] += amp * e * (Math.sin(ph) + 0.45 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph));
      if (++k === N) k = 0;
    }
  };
  for (let n = 0; n < perLoop; n++) {
    const p = n * sp + (r() - 0.5) * 0.02 * sp;
    beat(p, 1, 72, 46, 0.05);                                // lub
    beat(p + (0.3 + r() * 0.02) * RATE, 0.62, 85, 60, 0.035); // dub
  }
  for (let i = 0; i < N; i++) out[i] = Math.tanh(out[i] * 1.8);
  return out;
}

function binaural(r, base, beat) {
  const L = new Float32Array(N), R = new Float32Array(N);
  const swl = wobble(r, 1, 4, 3);
  addTone(L, base, 0.5, (i) => 0.85 + 0.15 * at(swl, i));
  addTone(R, base + beat, 0.5, (i) => 0.85 + 0.15 * at(swl, i));
  const bed = scaled(run(white(r), chain(pinkStep(), biquad('lp', 700, 0.6), biquad('hp', 60))), 0.05);
  for (let i = 0, k = OFF; i < N; i++) { L[i] += bed[i]; R[i] += bed[k]; if (++k === N) k = 0; }
  return { L, R };
}

function tick(buf, p, a, f) {   // f = [click, body, low]
  ping(buf, p, f[0], 0.0028, a * 0.5, Math.PI / 2);
  ping(buf, p, f[1], 0.0012, a * 0.3, Math.PI / 2);
  ping(buf, p, f[2], 0.006, a * 0.35);
}

const GEN = {
  white: (r) => white(r),
  pink: (r) => pink(r),
  brown: (r) => brown(r),
  black(r) {
    const b = run(white(r), chain(brownStep(0.998), biquad('lp', 60, 0.6), biquad('lp', 60, 0.6), biquad('hp', 16)));
    const sw = wobble(r, 2, 7, 4);
    for (let i = 0; i < N; i++) b[i] *= 0.8 + 0.2 * at(sw, i);
    return b;
  },
  green: (r) => run(pink(r), chain(biquad('peak', 500, 0.8, 9), biquad('lp', 2400, 0.6), biquad('hp', 120, 0.6))),
  grey: (r) => run(pink(r), chain(biquad('ls', 180, 0.7, 9), biquad('peak', 3500, 1, -7), biquad('hs', 9000, 0.7, 4))),
  blue(r) { let last = 0; return run(pink(r), (x) => { const y = x - last; last = x; return y; }); },

  rain: (r) => rainy(r),
  drizzle: (r) => rainy(r, { bed: 0.06, lo: 600, hi: 9000, light: 110, heavy: 2 }),
  downpour: (r) => rainy(r, { bed: 0.32, lo: 250, hi: 10000, light: 650, heavy: 26, rumble: 0.08 }),
  tent: (r) => rainy(r, { bed: 0.08, lo: 300, hi: 2500, light: 40, lightF: [1200, 1500], heavy: 85, heavyF: [260, 520], heavyTau: [0.004, 0.008], soft: 4500 }),
  window: (r) => rainy(r, { bed: 0.07, lo: 250, hi: 3500, light: 110, lightF: [3000, 4000], heavy: 12, heavyF: [2200, 2000], heavyTau: [0.002, 0.004], soft: 9000 }),
  thunder(r) {
    const out = scaled(run(white(r), chain(brownStep(0.998), biquad('lp', 90, 0.7), biquad('hp', 25))), 0.03);
    const fw = wobble(r, 3, 10, 4);
    for (let i = 0; i < N; i++) out[i] *= 0.6 + 0.4 * at(fw, i);
    const ev = new Float32Array(N);
    boom(ev, r, r() * 0.15 * N, 1, true);
    boom(ev, r, (0.45 + r() * 0.15) * N, 0.55, false);
    let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(ev[i]));
    return addTo(out, ev, 0.85 / (pk || 1));
  },
  ocean(r) {
    const K = 7, gaps = Array.from({ length: K }, () => 0.7 + r() * 0.6), tot = gaps.reduce((a, b) => a + b);
    const E = new Float32Array(M).fill(0.12);
    let pos = r() * M;
    for (let k = 0; k < K; k++) {
      const len = gaps[k] / tot * M, amp = 0.55 + r() * 0.45, rise = 0.38 + r() * 0.12;
      for (let j = 0, span = len * 1.6 | 0; j < span; j++) {
        const x = j / len;
        E[(pos + j | 0) % M] += amp * (x < rise ? Math.sin(Math.PI / 2 * x / rise) ** 2 : Math.exp(-(x - rise) / 0.22));
      }
      pos += len;
    }
    let mx = 0; for (const v of E) mx = Math.max(mx, v);
    for (let j = 0; j < M; j++) E[j] /= mx;
    const src = scaled(brown(r, 0.995), 0.6); addTo(src, scaled(pink(r), 0.8));
    const cA = E.map((e) => 1 - Math.exp(-TAU * (220 + 2600 * e ** 1.6) / RATE));
    let y1 = 0, y2 = 0;
    const body = run(src, (x, i) => { const a = cA[(i / CR) | 0]; y1 += a * (x - y1); y2 += a * (y1 - y2); return y2; });
    const fizz = scaled(run(white(r), chain(biquad('hp', 2500, 0.6), biquad('lp', 9000, 0.6))), 0.12);
    for (let i = 0; i < N; i++) { const e = at(E, i); body[i] = body[i] * (0.25 + 0.85 * e) + fizz[i] * Math.max(0, e - 0.45) ** 1.5; }
    return body;
  },
  lake(r) {
    const out = air(r, 0.02);
    const K = 24, sp = N / K;
    for (let k = 0; k < K; k++) {
      const p = k * sp + r() * sp * 0.5;
      swell(out, p, r, 500 + r() * 600, 1.2, 0.7 + r() * 0.7, 0.9 + r() * 0.9);
      if (r() < 0.6) swell(out, p + (0.5 + r() * 0.4) * RATE, r, 300 + r() * 300, 1.5, 0.5 + r() * 0.5, 0.5 + r() * 0.5, 0.2);   // the water sliding back
    }
    for (let k = 0; k < 2.5 * LOOP; k++) bubble(out, r() * N, 300 + r() * 500, 0.01 + r() * 0.02, 0.02 + r() * 0.05, 0.5 + r());
    return out;
  },
  stream(r) {
    const bed = scaled(run(pink(r), chain(biquad('bp', 1100, 0.6), biquad('lp', 5000))), 0.12);
    const flutter = wobble(r, 150, 420, 6), busy = wobble(r, 3, 10, 4);
    for (let i = 0; i < N; i++) bed[i] *= 0.7 + 0.3 * at(flutter, i);
    for (let k = 0, n = 110 * LOOP; k < n; k++) {
      const p = r() * N;
      if (r() > 0.55 + 0.45 * at(busy, p | 0)) continue;   // fewer bubbles in the calmer stretches
      bubble(bed, p, 350 + r() ** 1.8 * 1600, 0.006 + r() * 0.016, 0.04 + r() ** 2.5 * 0.3, 0.6 + r() * 1.2);
    }
    return run(bed, biquad('lp', 7000, 0.6));
  },
  waterfall(r) {
    const out = scaled(run(pink(r), chain(biquad('hp', 150), biquad('lp', 7000))), 0.8);
    addTo(out, scaled(run(brown(r), biquad('lp', 300)), 0.45));
    const c = scaled(run(white(r), biquad('bp', 2500, 0.5)), 0.2), fl = wobble(r, 40, 140, 6);
    for (let i = 0; i < N; i++) out[i] += c[i] * (0.8 + 0.2 * at(fl, i));
    return out;
  },
  underwater(r) {
    const out = scaled(run(brown(r, 0.997), biquad('lp', 260, 0.8)), 0.25), sw = wobble(r, 3, 9, 4);
    for (let i = 0; i < N; i++) out[i] *= 0.75 + 0.25 * at(sw, i);
    for (let k = 0; k < 9; k++) {
      const p = r() * N, n = 6 + (r() * 14 | 0);
      for (let j = 0, t = p; j < n; j++, t += RATE * (0.04 + r() * 0.12)) bubble(out, t, 180 + r() * 500, 0.015 + r() * 0.03, 0.06 + r() * 0.12, 0.8 + r());
    }
    return run(out, biquad('lp', 1400, 0.7));
  },

  crickets(r) {
    const out = air(r, 0.012);
    const cricket = (amp) => {
      const f = 4100 + r() * 1200, pulses = 3 + (r() < 0.4 ? 1 : 0), pl = 0.011 + r() * 0.007, pg = 0.012 + r() * 0.01;
      const C = Math.round(LOOP / (0.42 + r() * 0.5)), sp = N / C, gate = wobble(r, 1, 4, 3), off = r() * sp;
      for (let c = 0; c < C; c++) {
        const p = off + c * sp + (r() - 0.5) * 0.03 * sp, g = gateOf(gate, p);
        if (g < 0.02) continue;
        for (let q = 0; q < pulses; q++) {
          const len = Math.ceil(pl * RATE), w = TAU * f * (1 - q * 0.004) / RATE;
          let k = idx(p + q * (pl + pg) * RATE);
          for (let j = 0; j < len; j++) {
            const e = Math.sin(Math.PI * j / len) ** 2, ph = w * j;
            out[k] += amp * g * (q ? 1 : 0.8) * e * (Math.sin(ph) + 0.12 * Math.sin(2 * ph));
            if (++k === N) k = 0;
          }
        }
      }
    };
    for (let k = 0; k < 5; k++) cricket(0.35 + r() * 0.5);
    for (let k = 0; k < 10; k++) cricket(0.05 + r() * 0.1);
    return out;
  },
  cicadas(r) {
    const out = air(r, 0.01);
    for (let k = 0; k < 4; k++) {
      const band = scaled(run(white(r), biquad('bp', 5200 + r() * 1800, 3), RATE), 1);
      const pulse = osc(90 + r() * 120), song = wobble(r, 2, 6, 3).map((v) => Math.max(0, v) ** 1.2), amp = k < 2 ? 0.5 : 0.18;
      for (let i = 0; i < N; i++) { const pv = 0.5 + 0.5 * pulse(); out[i] += band[i] * pv * pv * pv * at(song, i) * amp; }
    }
    return out;
  },
  frogs(r) {
    const out = air(r, 0.012);
    const every = (period, skip, fn) => {
      const C = Math.round(LOOP / period), sp = N / C, off = r() * sp, gate = wobble(r, 1, 5, 3);
      for (let c = 0; c < C; c++) { const p = off + c * sp + (r() - 0.5) * 0.1 * sp, g = gateOf(gate, p); if (g > 0.05 && r() > skip) fn(p, g); }
    };
    for (let k = 0; k < 4; k++) {   // peepers: short rising peeps
      const amp = k < 2 ? 0.5 + r() * 0.4 : 0.12 + r() * 0.15, f0 = 2500 + r() * 400;
      every(0.9 + r() * 0.8, 0.15, (p, g) => { const d = 0.09 + r() * 0.04; voice(out, p, [[0, f0], [d, f0 * 1.18]], amp * g, { att: 0.01, rel: 0.02 }); });
    }
    for (let k = 0; k < 2; k++) {   // tree frogs: a quick run of clicks, "krrrk"
      const amp = 0.25 + r() * 0.3, f = 1700 + r() * 700, rate = 38 + r() * 20, n = 7 + (r() * 6 | 0);
      every(2 + r() * 2.5, 0.3, (p, g) => { for (let q = 0; q < n; q++) ping(out, p + q * RATE / rate, f, 0.0025, amp * g * Math.sin(Math.PI * (q + 0.5) / n), Math.PI / 2); });
    }
    for (let k = 0; k < 2; k++) {   // a deep croaker: buzzy "rrr-ibbit"
      const amp = 0.35 + r() * 0.3, f0 = 140 + r() * 120;
      every(3.5 + r() * 4, 0.35, (p, g) => {
        for (const [s, d] of [[0, 0.13], [0.2, 0.18]]) {
          const len = Math.ceil(d * RATE);
          let k2 = idx(p + s * RATE);
          for (let j = 0; j < len; j++) {
            const t = j / RATE, ph = TAU * f0 * t;
            let v = 0;
            for (let h = 1; h <= 8; h++) v += (Math.exp(-(((h * f0 - 900) / 500) ** 2)) + 0.3) / h * Math.sin(h * ph);
            const rattle = (0.5 + 0.5 * Math.cos(TAU * 28 * t)) ** 2;
            out[k2] += amp * g * Math.sin(Math.PI * j / len) * rattle * v * 0.5;
            if (++k2 === N) k2 = 0;
          }
        }
      });
    }
    return out;
  },
  owls(r) {
    const out = air(r, 0.018);
    const hoot = (p, f, d, amp) => voice(out, p, [[0, f], [d * 0.7, f * 1.02], [d, f * 0.94]], amp, { harm: [1, 0.18, 0.06], att: 0.05, rel: 0.12, breath: 0.12 }, r);
    for (const t of [r() * 0.1, 0.33 + r() * 0.08, 0.7 + r() * 0.1]) {
      const f = 320 + r() * 30;
      for (const [s, d] of [[0, 0.28], [0.42, 0.13], [0.6, 0.4], [1.2, 0.45]]) hoot(t * N + s * RATE, f, d, 0.8);
    }
    for (const t of [0.2 + r() * 0.05, 0.55 + r() * 0.05]) {   // a second owl answers from farther off
      for (const [s, d] of [[0, 0.35], [0.55, 0.5]]) hoot(t * N + s * RATE, 470 + r() * 20, d, 0.3);
    }
    return run(out, biquad('lp', 1800, 0.7));
  },
  loons(r) {
    const dry = new Float32Array(N);
    for (let k = 0; k < 4; k++) {
      const p = (k + r() * 0.5) / 4 * N, f = 600 + r() * 60, amp = k % 2 ? 0.35 : 0.8;
      if (r() < 0.6) voice(dry, p, [[0, f], [0.35, f * 1.55], [1.6, f * 1.57], [1.75, f * 1.35], [2.9, f * 1.32]], amp, { harm: [1, 0.35, 0.12], vib: 0.006, vibF: 5, att: 0.15, rel: 0.5 }, r);
      else for (let q = 0; q < 3; q++) voice(dry, p + q * 0.9 * RATE, [[0, f * 1.3], [0.25, f * 1.55], [0.7, f * 1.25]], amp, { harm: [1, 0.3, 0.1], vib: 0.03, vibF: 9, att: 0.05, rel: 0.2 }, r);
    }
    const out = echo(dry, 0.88, 0.4);
    for (let i = 0; i < N; i++) out[i] = out[i] * 0.9 + dry[i] * 0.6;
    for (let k = 0; k < 14; k++) swell(out, (k + r() * 0.5) / 14 * N, r, 450 + r() * 300, 1.4, 0.8 + r() * 0.6, 0.15);
    return out;
  },
  whales(r) {
    const dry = new Float32Array(N);
    for (let k = 0; k < 6; k++) {
      const p = (k + r() * 0.6) / 6 * N, amp = 0.5 + r() * 0.4;
      if (r() < 0.6) { const f = 120 + r() * 180, top = 400 + r() * 300, d = 1.5 + r() * 1.5; voice(dry, p, [[0, f], [d, top], [d + 2, 150 + r() * 60]], amp, { harm: [1, 0.5, 0.3, 0.15], vib: 0.01, vibF: 3, att: 0.4, rel: 0.8 }, r); }
      else voice(dry, p, [[0, 200 + r() * 80], [0.8, 700 + r() * 200]], amp * 0.8, { harm: [1, 0.4, 0.2], att: 0.15, rel: 0.3 }, r);
    }
    const out = echo(dry, 0.9, 0.55);
    for (let i = 0; i < N; i++) out[i] = out[i] + dry[i] * 0.5;
    const bed = scaled(run(brown(r, 0.997), biquad('lp', 150)), 0.03), sw = wobble(r, 2, 6, 3);
    for (let i = 0; i < N; i++) out[i] += bed[i] * (0.7 + 0.3 * at(sw, i));
    return run(out, biquad('lp', 3500, 0.7));
  },
  birds(r) {
    const out = air(r, 0.012);
    for (let s = 0; s < 6; s++) {
      const type = s % 3, base = 2200 + r() * 2000, amp = s < 3 ? 0.5 : 0.18, period = 2.5 + r() * 4.5;
      const notes = type === 0 ? Array.from({ length: 2 + (r() * 3 | 0) }, () => [0.12 + r() * 0.23, r() < 0.5 ? 1.25 : 0.8, 0.06 + r() * 0.08]) : null;
      const C = Math.round(LOOP / period), sp = N / C, off = r() * sp;
      for (let c = 0; c < C; c++) {
        if (r() < 0.25) continue;
        const p = off + c * sp + (r() - 0.5) * 0.3 * sp, f = base * (0.97 + r() * 0.06);
        if (type === 0) { let t = p; for (const [d, to, gap] of notes) { voice(out, t, [[0, f], [d, f * to]], amp, { harm: [1, 0.08], att: 0.02, rel: 0.04 }); t += (d + gap) * RATE; } }
        else if (type === 1) { const n = 6 + (r() * 8 | 0); for (let q = 0; q < n; q++) voice(out, p + q * 0.06 * RATE, [[0, f * 1.6], [0.035, f * 1.15]], amp * 0.8, { att: 0.005, rel: 0.01 }); }
        else voice(out, p, [[0, f], [0.4, f * 1.1], [0.6 + r() * 0.6, f * 0.95]], amp * 0.7, { vib: 0.06, vibF: 18 + r() * 12, att: 0.03, rel: 0.08 });
      }
    }
    return out;
  },
  wind(r) {
    const src = pink(r), G = wobble(r, 2, 9, 6).map((v) => Math.max(0.05, 0.55 + 0.45 * v)), G2 = wobble(r, 5, 20, 5);
    const band = scaled(run(src, svf('bp', (j) => 230 + 700 * G[j], 0.8)), 1);
    const whistle = scaled(run(src, svf('bp', (j) => 520 + 380 * G[j] + 120 * G2[j], 14)), 1);
    const low = scaled(run(brown(r, 0.995), biquad('lp', 180)), 1);
    for (let i = 0; i < N; i++) { const g = at(G, i); band[i] = band[i] * g ** 1.3 + whistle[i] * 0.22 * g ** 2.2 + low[i] * 0.35 * g; }
    return band;
  },
  leaves(r) {
    const G = wobble(r, 3, 10, 6).map((v) => Math.max(0.05, 0.5 + 0.5 * v));
    const rustle = scaled(run(white(r), chain(biquad('hp', 1400, 0.6), biquad('lp', 8000, 0.6))), 1);
    const grain = scaled(run(white(r), biquad('lp', 25, 0.7)), 1);
    const low = scaled(run(pink(r), biquad('bp', 350, 0.7)), 1);
    for (let i = 0; i < N; i++) { const g = at(G, i); rustle[i] = rustle[i] * g ** 1.5 * (0.35 + 0.5 * (1 + Math.tanh(grain[i]))) + low[i] * 0.3 * g; }
    return rustle;
  },
  fire(r) {
    const out = scaled(run(brown(r), biquad('lp', 380, 0.7)), 0.55), flick = wobble(r, 20, 90, 6);
    const hiss = scaled(run(white(r), chain(biquad('hp', 2500, 0.7), biquad('lp', 7000, 0.7))), 0.05), hw = wobble(r, 60, 200, 5);
    for (let i = 0; i < N; i++) out[i] = out[i] * (0.75 + 0.25 * at(flick, i)) + hiss[i] * (0.6 + 0.4 * at(hw, i));
    const busy = wobble(r, 4, 15, 4);
    for (let k = 0, n = 22 * LOOP; k < n; k++) {
      const p = r() * N;
      if (r() > 0.35 + 0.65 * (0.5 + 0.5 * at(busy, p | 0))) continue;
      const a = 0.05 + r() ** 4 * 0.9;
      for (let s = 0, subs = 1 + (r() * 4 | 0); s < subs; s++) {
        const q = p + r() * 0.012 * RATE;
        ping(out, q, 1500 + r() * 4500, 0.0004 + r() * 0.0012, a * (0.5 + r() * 0.5), Math.PI / 2);
        for (let j = 0, len = 16 + (r() * 48 | 0), kk = idx(q); j < len; j++) { out[kk] += a * 0.4 * (r() * 2 - 1) * Math.exp(-j / (len / 4)); if (++kk === N) kk = 0; }
      }
    }
    for (let k = 0; k < 0.4 * LOOP; k++) ping(out, r() * N, 900 + r() * 900, 0.003 + r() * 0.003, 0.4 + r() * 0.4, Math.PI / 2);   // the odd louder snap
    return out;
  },
  chimes(r) {
    const notes = [587.33, 659.26, 739.99, 880, 987.77, 1174.66];
    const parts = [[1, 1, 3.2], [2.756, 0.45, 1.3], [5.404, 0.22, 0.6], [8.933, 0.1, 0.3]];   // a hanging tube's overtones
    const out = air(r, 0.008), gust = wobble(r, 2, 7, 4);
    for (let t = r() * RATE; t < N;) {
      const g = 0.5 + 0.5 * at(gust, t | 0);
      if (g > 0.25) { const f = notes[r() * notes.length | 0], amp = (0.25 + r() * 0.6) * g; for (const [ratio, a, tau] of parts) ping(out, t, f * ratio, tau, amp * a, 0, 0.002); }
      t += RATE * (0.35 + r() * 2.2) / (0.4 + g);
    }
    return out;
  },
  cave(r) {
    const dry = new Float32Array(N);
    for (let k = 0; k < 45; k++) bubble(dry, r() * N, 700 + r() * 1600, 0.02 + r() * 0.03, 0.2 + r() ** 2 * 0.6, 0.5 + r() * 1.2);
    for (let k = 0; k < 25; k++) bubble(dry, k * N / 25, 1450, 0.03, 0.45, 0.9);   // one steady drip from the same spot
    const out = echo(dry, 0.9, 0.35);
    for (let i = 0; i < N; i++) out[i] = out[i] * 1.2 + dry[i] * 0.5;
    return addTo(out, scaled(run(brown(r, 0.997), biquad('lp', 120)), 0.02));
  },

  carrain(r) {
    // inside a car on a wet road at night: tyre rumble, road hiss, a low engine hum, rain drumming on the metal roof
    const sway = wobble(r, 4, 14, 5), surf = wobble(r, 6, 24, 5), rainAmt = wobble(r, 2, 8, 4);
    const w = scaled(run(brown(r), chain(biquad('lp', 170, 0.8), biquad('hp', 28))), 0.5);
    const road = scaled(run(pink(r), biquad('bp', 850, 0.5)), 0.13);
    const wash = scaled(run(pink(r), chain(biquad('bp', 1600, 0.7), biquad('lp', 4000))), 0.07);
    for (let i = 0; i < N; i++) w[i] = w[i] * (0.88 + 0.12 * at(sway, i)) + road[i] * (0.8 + 0.2 * at(surf, i)) + wash[i] * (0.75 + 0.25 * at(rainAmt, i));
    const drops = new Float32Array(N);
    for (let k = 0, n = 95 * LOOP; k < n; k++) {
      const p = r() * N;
      if (r() > 0.4 + 0.6 * (0.5 + 0.5 * at(rainAmt, p | 0))) continue;
      const big = r() ** 3;
      ping(drops, p, 260 + r() * 520 - big * 120, 0.006 + r() * 0.01 + big * 0.01, 0.03 + big * 0.22, Math.PI / 2, 0.0006);
    }
    addTo(w, run(drops, biquad('lp', 2200, 0.7)));
    for (let k = 0; k < 3; k++) {   // a car hissing past on the wet road outside
      const start = (k + r() * 0.6) / 3 * N, dur = 4 + r() * 2, len = Math.ceil(dur * RATE);
      const f = svf('bp', (j) => 2200 - 1300 * Math.min(1, j * CR / len), 0.8);
      let kk = idx(start);
      for (let j = 0; j < len; j++) { const x = j / len; w[kk] += 0.25 * Math.exp(-(((x - 0.45) / 0.2) ** 2)) * f(r() * 2 - 1, j); if (++kk === N) kk = 0; }
    }
    const c = new Float32Array(N);   // engine hum stays dead centre
    for (const [f, a] of [[37.5, 0.06], [75, 0.04], [112.5, 0.02]]) addTone(c, f, a, (i) => 0.9 + 0.1 * at(sway, i));
    return { w, c };
  },
  highway(r) {
    // a highway a long way off across open ground: a soft steady roar, and a truck now and then swelling and fading
    const dens = wobble(r, 1, 6, 4);
    const out = scaled(run(brown(r), chain(biquad('lp', 420, 0.7), biquad('hp', 45))), 0.5);
    const tyre = scaled(run(pink(r), chain(biquad('bp', 700, 0.6), biquad('lp', 1500))), 0.08);
    for (let i = 0; i < N; i++) { const d = at(dens, i); out[i] = out[i] * (0.75 + 0.25 * d) + tyre[i] * (0.7 + 0.3 * d); }
    for (let k = 0; k < 4; k++) {
      const start = (k + 0.2 + r() * 0.5) / 4 * N, dur = 9 + r() * 5, len = Math.ceil(dur * RATE), amp = 0.35 + r() * 0.3, f0 = 70 + r() * 25;
      const bp = svf('bp', (j) => 350 + 450 * Math.exp(-(((j * CR / len - 0.5) / 0.18) ** 2)), 1.2);
      let ph = 0, kk = idx(start);
      for (let j = 0; j < len; j++) {
        const x = j / len, e = Math.exp(-(((x - 0.5) / 0.2) ** 2));
        ph += TAU * f0 * (1 + 0.04 * Math.tanh((0.5 - x) * 6)) / RATE;   // pitch drops as it passes
        out[kk] += amp * e * (bp(r() * 2 - 1, j) * 0.9 + 0.12 * Math.sin(ph));
        if (++kk === N) kk = 0;
      }
    }
    return out;
  },
  train(r) {
    const sway = wobble(r, 6, 20, 5), shake = wobble(r, 80, 240, 5);
    const out = scaled(run(brown(r), chain(biquad('lp', 230, 0.8), biquad('hp', 30))), 0.55);
    const rattle = scaled(run(pink(r), biquad('bp', 650, 1.2)), 0.1);
    for (let i = 0; i < N; i++) out[i] = out[i] * (0.85 + 0.15 * at(sway, i)) + rattle[i] * (0.7 + 0.3 * at(shake, i));
    const T = 25, sp = N / T;   // "di-dum ... di-dum" over the rail joints, every 2.4 s
    for (let k = 0; k < T; k++) {
      [0, 0.12, 0.56, 0.68].forEach((d, q) => {
        const p = k * sp + d * RATE + (r() - 0.5) * 0.006 * RATE, a = (q % 2 ? 0.8 : 1) * (0.75 + r() * 0.25);
        ping(out, p, 85 + r() * 15, 0.028, a * 0.6);
        ping(out, p, 1900 + r() * 700, 0.005, a * 0.12, Math.PI / 2);
        ping(out, p, 420, 0.01, a * 0.25, Math.PI / 2);
      });
    }
    return out;
  },
  plane(r) {
    const src = scaled(brown(r, 0.995), 0.75); addTo(src, scaled(pink(r), 0.5));
    const w = run(src, chain(biquad('lp', 750, 0.6), biquad('peak', 190, 1, 5)));
    addTo(w, scaled(run(pink(r), chain(biquad('hp', 2200), biquad('lp', 6500))), 0.04 * rms(w) / 0.2));
    const sw = wobble(r, 3, 9, 3);
    for (let i = 0; i < N; i++) w[i] *= 0.95 + 0.05 * at(sw, i);
    const c = new Float32Array(N), g = rms(w);
    for (const [f, a] of [[88, 0.2], [89.25, 0.17], [176, 0.1], [352, 0.04]]) addTone(c, f, a * g);
    return { w, c };
  },
  boat(r) {
    const out = air(r, 0.015);
    const sw = scaled(run(brown(r), biquad('lp', 200)), 0.1);
    for (let i = 0; i < N; i++) out[i] += sw[i] * (0.5 - 0.5 * Math.cos(TAU * 10 * i / N));   // the boat rocks every 6 s
    for (let k = 0; k < 26; k++) swell(out, (k + r() * 0.6) / 26 * N, r, 250 + r() * 300, 1.5, 0.4 + r() * 0.5, 1 + r());   // water slapping the hull
    for (let k = 0; k < 10; k++) {   // the wood creaks as it rocks
      if (r() > 0.6) continue;
      const start = (k + 0.5) / 10 * N + (r() - 0.5) * RATE, dur = 0.4 + r() * 0.8, amp = 0.15 + r() * 0.15, f = 500 + r() * 400;
      for (let t = 0; t < dur;) {
        const x = t / dur, rate = 30 + 60 * Math.sin(Math.PI * x);
        ping(out, start + t * RATE, f, 0.004, amp * Math.sin(Math.PI * x), Math.PI / 2);
        ping(out, start + t * RATE, f * 3.4, 0.002, amp * 0.4 * Math.sin(Math.PI * x), Math.PI / 2);
        t += 1 / rate;
      }
    }
    return out;
  },
  spaceship(r) {
    const throb = wobble(r, 2, 6, 3);
    const w = scaled(run(brown(r, 0.997), chain(biquad('lp', 160, 0.8), biquad('hp', 25))), 0.4);
    const hiss = scaled(run(pink(r), biquad('bp', 2500, 0.7)), 0.02);
    for (let i = 0; i < N; i++) w[i] = w[i] * (0.85 + 0.15 * at(throb, i)) + hiss[i];
    const c = new Float32Array(N), sw = wobble(r, 1, 4, 3);
    for (const [f, a] of [[41.25, 0.12], [41.5, 0.1], [82.5, 0.06], [123.75, 0.03], [165, 0.025], [247.5, 0.008]]) addTone(c, f, a, (i) => 0.8 + 0.2 * at(sw, i));
    return { w, c };
  },

  fan(r) {
    const w = scaled(run(pink(r), chain(biquad('lp', 1100, 0.6), biquad('hp', 60))), 0.8);
    addTo(w, scaled(brown(r), 0.3));
    const blade = osc(18);
    for (let i = 0; i < N; i++) w[i] *= 1 + 0.07 * blade();
    const c = new Float32Array(N), g = rms(w);
    addTone(c, 120, 0.06 * g); addTone(c, 240, 0.025 * g);
    return { w, c };
  },
  ac(r) {
    const w = scaled(run(pink(r), chain(biquad('lp', 1800, 0.6), biquad('hp', 90))), 0.3);
    addTo(w, scaled(run(brown(r), biquad('lp', 400)), 0.15));
    const sw = wobble(r, 1, 4, 3);
    for (let i = 0; i < N; i++) w[i] *= 0.97 + 0.03 * at(sw, i);
    const c = new Float32Array(N);
    addTone(c, 120, 0.03); addTone(c, 240, 0.015); addTone(c, 360, 0.006);
    return { w, c };
  },
  dryer(r) {
    const out = scaled(run(pink(r), chain(biquad('lp', 900, 0.6), biquad('hp', 60))), 0.25);
    addTone(out, 120, 0.03); addTone(out, 240, 0.012);
    const T = 48, sp = N / T;   // clothes dropping inside the drum, about once a turn
    const muff = new Float32Array(N);
    for (let k = 0; k < T; k++) {
      for (let q = 0, n = r() < 0.4 ? 2 : 1; q < n; q++) {
        const p = k * sp + r() * sp * 0.8, a = 0.3 + r() * 0.4;
        ping(muff, p, 70 + r() * 40, 0.04, a, 0, 0.002);
        for (let j = 0, len = Math.ceil(0.03 * RATE), kk = idx(p); j < len; j++) { muff[kk] += a * 0.3 * (r() * 2 - 1) * (1 - j / len); if (++kk === N) kk = 0; }
      }
    }
    return addTo(out, run(muff, biquad('lp', 400, 0.7)));
  },
  hairdryer(r) {
    const w = scaled(run(white(r), biquad('bp', 2800, 0.5)), 0.3);
    addTo(w, scaled(run(pink(r), biquad('lp', 6000)), 0.15)); addTo(w, scaled(brown(r), 0.1));
    const c = new Float32Array(N);
    for (const [f, a] of [[780, 0.05], [1560, 0.025], [2340, 0.012], [120, 0.02]]) addTone(c, f, a);
    return { w, c };
  },
  shower(r) {
    const spray = scaled(run(white(r), chain(biquad('hp', 900), biquad('lp', 12000))), 0.22), fl = wobble(r, 100, 300, 5);
    for (let i = 0; i < N; i++) spray[i] *= 0.92 + 0.08 * at(fl, i);
    for (let k = 0; k < 400 * LOOP; k++) ping(spray, r() * N, 2000 + r() * 6000, 0.0005 + r() * 0.001, 0.02 + r() * 0.08, r() * TAU);
    addTo(spray, scaled(run(brown(r), biquad('lp', 350)), 0.1));
    addTo(spray, scaled(run(pink(r), biquad('bp', 600, 0.8)), 0.06));
    return addTo(spray, echo(spray, 0.7, 0.5), 0.25);
  },
  clock(r) {
    const out = new Float32Array(N);
    for (let k = 0; k < LOOP; k++) {
      const even = k % 2 === 0, a = even ? 1 : 0.82;
      tick(out, k * RATE, a, even ? [3200, 5300, 950] : [2600, 4600, 780]);
      ping(out, k * RATE + 0.011 * RATE, even ? 2900 : 2400, 0.0015, a * 0.12, Math.PI / 2);   // the escapement's second click
    }
    const room = new Float32Array(N);
    for (const [d, g] of [[0.013, 0.18], [0.029, 0.12], [0.047, 0.08], [0.071, 0.05]]) { const s = Math.round(d * RATE); for (let i = 0; i < N; i++) room[(i + s) % N] += out[i] * g; }
    addTo(out, run(room, biquad('lp', 3000, 0.7)));
    return run(out, biquad('lp', 7000, 0.7));
  },
  oldclock(r) {
    const dry = new Float32Array(N);
    for (let k = 0; k < LOOP; k++) {
      const even = k % 2 === 0, a = (even ? 1 : 0.85) * (0.95 + r() * 0.05);
      ping(dry, k * RATE, even ? 620 : 520, 0.018, a * 0.5);
      ping(dry, k * RATE, even ? 1250 : 1050, 0.008, a * 0.3);
      ping(dry, k * RATE, even ? 2900 : 2500, 0.003, a * 0.25, Math.PI / 2);
    }
    const out = echo(dry, 0.8, 0.5);
    for (let i = 0; i < N; i++) out[i] = dry[i] + out[i] * 0.35;
    return run(out, biquad('lp', 6000, 0.7));
  },
  heart: (r) => run(heartBeats(r), biquad('lp', 400, 0.7)),
  womb(r) {
    const per = 62, out = run(heartBeats(r, per), chain(biquad('lp', 140, 0.7), biquad('lp', 140, 0.7)));
    scaled(out, 0.8);
    const wh = scaled(run(brown(r), chain(biquad('lp', 400, 0.7), biquad('hp', 40))), 0.6), sp = N / per;
    const per0 = sp / RATE;
    for (let i = 0; i < N; i++) { let x = (i % sp) / RATE - 0.25; x -= per0 * Math.round(x / per0); wh[i] *= 0.35 + 0.65 * Math.exp(-((x / 0.3) ** 2)); }   // blood rushing after each beat
    return addTo(out, wh);
  },
  purr(r) {
    const B = 20, bl = N / B, amps = Array.from({ length: B }, () => 0.85 + r() * 0.3);
    const env = new Float32Array(M), fr = new Float32Array(M);
    for (let j = 0; j < M; j++) {
      const i = j * CR, b = Math.floor(i / bl), x = (i % bl) / bl;
      env[j] = amps[b] * (x < 0.42 ? 0.55 * Math.sin(Math.PI * x / 0.42) ** 0.6 : x < 0.45 ? 0 : Math.sin(Math.PI * (x - 0.45) / 0.55) ** 0.6);
      fr[j] = x < 0.43 ? 22 : 25.5;   // a little slower breathing in
    }
    let total = 0; for (let j = 0; j < M; j++) total += fr[j] * CR / RATE;
    const fix = Math.round(total) / total;   // whole number of pulses per loop
    const src = run(pink(r), chain(biquad('lp', 450, 0.7), biquad('peak', 140, 1, 6)));
    let ph = 0;
    for (let i = 0; i < N; i++) {
      ph += fr[(i / CR) | 0] * fix / RATE;
      const pv = 0.5 - 0.5 * Math.cos(TAU * ph);
      src[i] *= (pv ** 2.5 + 0.08) * at(env, i);
    }
    return src;
  },

  drone(r) {
    const out = new Float32Array(N);
    for (const [f, a] of [[55, 1], [82.5, 0.7], [110, 0.55], [138.75, 0.32], [165, 0.3], [220, 0.12]]) {
      const sw = wobble(r, 1, 5, 3), d = (2 + (r() * 8 | 0)) / LOOP, g = (i) => 0.7 + 0.3 * at(sw, i);
      addTone(out, f, a, g); addTone(out, f + d, a * 0.8, g);
    }
    return run(out, biquad('lp', 900, 0.7));
  },
  bowl(r) {
    const out = new Float32Array(N), f = 196;
    const parts = [[1, 1, 14], [2.71, 0.55, 9], [5.13, 0.3, 5], [8.27, 0.12, 2.5]];
    for (let k = 0; k < 4; k++) {
      const p = (k + r() * 0.3) / 4 * N, amp = 0.7 + r() * 0.3;
      for (const [ratio, a, tau] of parts) {
        const beat = 0.4 + r() * 0.8;   // two close pitches give the bowl its slow "wah-wah"
        ping(out, p, f * ratio - beat / 2, Math.min(tau, 9), amp * a * 0.5, 0, 0.003);
        ping(out, p, f * ratio + beat / 2, Math.min(tau, 9), amp * a * 0.5, 0, 0.003);
      }
      ping(out, p, 1200, 0.003, 0.05 * amp, Math.PI / 2);
    }
    return out;
  },
  musicbox(r) {
    // an original little tune on a pentatonic scale, in 3/4: phrases A A B A' across 40 bars
    const scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const roots = [261.63, 220, 174.61, 196];
    const beat = N / 120, out = new Float32Array(N);
    const phrase = () => { let n = 4; const bars = []; for (let b = 0; b < 8; b++) { const bar = []; for (let q = 0; q < 3; q++) { n = Math.max(0, Math.min(scale.length - 1, n + Math.round((r() - 0.5) * 4))); bar.push(r() < (q ? 0.18 : 0) ? -1 : n); } bars.push(bar); } return bars; };
    const A = phrase(), B = phrase(), A2 = A.map((bar, i) => (i === 7 ? [2, -1, -1] : bar));
    const tine = (p, f, amp) => { ping(out, p, f, 1.2, amp, 0, 0.001); ping(out, p, f * 2.01, 0.5, amp * 0.25, 0, 0.001); ping(out, p, f * 4.1, 0.15, amp * 0.12, 0, 0.001); ping(out, p, 6000, 0.001, amp * 0.08, Math.PI / 2); };
    [A, A, B, A2, A2].flat().forEach((bar, b) => {
      tine(b * 3 * beat, roots[b % 4], 0.35);
      bar.forEach((n, q) => { if (n >= 0) tine((b * 3 + q) * beat, scale[n], 0.5); });
    });
    return out;
  },
  delta: (r) => binaural(r, 150, 2),
  theta: (r) => binaural(r, 200, 6),
};

// ---------------- making, caching and mixing ----------------
const TARGET = 0.2;   // every sound is evened out to this loudness before lvl
// Returns { w, c, L, R }: w = spread across the ears, c = dead centre, L/R = a true stereo pair (binaural)
export function generate(id) {
  const r = rng(seedOf(id));
  let s = GEN[id](r);
  if (s instanceof Float32Array) s = { w: s };
  // even out the loudness of the whole thing (all its parts together)
  let sum = 0, pk = 0;
  const parts = [s.w, s.c, s.L, s.R].filter(Boolean);
  for (let i = 0; i < N; i++) {
    let v = 0, a = 0;
    if (s.L) { v = (s.L[i] + s.R[i]) / 2; a = Math.max(Math.abs(s.L[i]), Math.abs(s.R[i])); }
    else { v = (s.w ? s.w[i] : 0) + (s.c ? s.c[i] : 0); a = Math.abs(v); }
    sum += v * v; pk = Math.max(pk, a);
  }
  let g = TARGET / (Math.sqrt(sum / N) || 1);
  if (pk * g > 0.95) g = 0.95 / pk;
  for (const p of parts) for (let i = 0; i < N; i++) p[i] *= g;
  return s;
}

const cache = new Map();
export function sound(id) {
  if (!cache.has(id)) cache.set(id, generate(id));
  else { const s = cache.get(id); cache.delete(id); cache.set(id, s); }   // most recently used goes last
  return cache.get(id);
}
function trim(keep) {
  for (const id of [...cache.keys()]) { if (cache.size <= 6) break; if (!keep.has(id)) cache.delete(id); }
}

export const gainOf = (v) => (Math.max(0, Math.min(100, v)) / 100) ** 1.5;

// Mix the chosen sounds into one stereo buffer: parts = [{ id, v }] (v 0-100), master 0-100.
// from/secs pick a stretch of the loop (wrapping), fade fades it to silence by the end (for the sleep timer).
function mixdown(parts, master, from, len) {
  const L = new Float32Array(len), R = new Float32Array(len), mg = gainOf(master);
  for (const { id, v } of parts) {
    const meta = BY_ID[id];
    if (!meta || !(v > 0)) continue;
    const s = sound(id), g = meta.lvl * gainOf(v) * mg;
    if (s.L) {
      for (let i = 0, k = from; i < len; i++) { L[i] += s.L[k] * g; R[i] += s.R[k] * g; if (++k === N) k = 0; }
      continue;
    }
    const w = s.w, c = s.c, wide = meta.wide && w;
    for (let i = 0, k = from, k2 = (from + OFF) % N; i < len; i++) {
      let l = 0, rr = 0;
      if (w) { l = w[k]; rr = wide ? w[k2] : l; }
      if (c) { l += c[k]; rr += c[k]; }
      L[i] += l * g; R[i] += rr * g;
      if (++k === N) k = 0;
      if (++k2 === N) k2 = 0;
    }
  }
  return [L, R];
}
const peaks = new Map();
function peakOf(L, R) { let pk = 0; for (let i = 0; i < L.length; i++) { const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > pk) pk = a; if (b > pk) pk = b; } return pk; }

// onProgress({ p, next, label }) hears how far along it is: making each new sound is most of the work
export function render({ parts, master = 80, from = 0, secs = LOOP, fade = false }, onProgress) {
  const list = parts.filter((p) => BY_ID[p.id] && p.v > 0);
  if (onProgress) {
    const todo = list.filter((p) => !cache.has(p.id)), steps = todo.length + 0.25;
    todo.forEach((p, i) => { onProgress({ p: i / steps, next: (i + 1) / steps, label: BY_ID[p.id].name }); sound(p.id); });
    onProgress({ p: todo.length / steps, next: 1, label: '' });
  }
  const len = Math.round(secs * RATE), start = idx(Math.round(from * RATE));
  const key = JSON.stringify([list.map((p) => [p.id, p.v]).sort(), master]);
  const [L, R] = mixdown(list, master, start, len);
  // one gain for the whole loop, so a busy mix never clips and the fade-out matches the loop it follows
  let pk = start === 0 && len === N ? peakOf(L, R) : peaks.get(key);
  if (pk == null) { const [l2, r2] = mixdown(list, master, 0, N); pk = peakOf(l2, r2); }
  peaks.set(key, pk);
  if (peaks.size > 50) peaks.delete(peaks.keys().next().value);
  const scale = (pk > 0.89 ? 0.89 / pk : 1) * 32767;
  trim(new Set(list.map((p) => p.id)));
  return wav(L, R, scale, fade);
}

function wav(L, R, scale, fade) {
  const n = L.length, buf = new ArrayBuffer(44 + n * 4), dv = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, RATE, true);
  dv.setUint32(28, RATE * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 4, true);
  const pcm = new Int16Array(buf, 44);
  for (let i = 0; i < n; i++) {
    const g = fade ? scale * Math.cos(Math.PI / 2 * i / n) ** 2 : scale;
    pcm[2 * i] = Math.max(-32768, Math.min(32767, Math.round(L[i] * g)));
    pcm[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(R[i] * g)));
  }
  return buf;
}

// A tiny silent clip, used to unlock playback on iPhone inside the tap that starts it
export function silence(secs = 0.25) { const n = Math.round(secs * RATE); return wav(new Float32Array(n), new Float32Array(n), 0, false); }

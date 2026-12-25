// Run with: node --test tests/sounds.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, CATS, PRESETS, BY_ID, RATE, LOOP, N, generate, render } from '../js/soundgen.js';
import { SOUND_ART } from '../js/soundart.js';
import { FOOD_PAL } from '../js/foodart.js';

test('every sound has a name, a known group, a level and an icon', () => {
  const cats = new Set(CATS.map(([c]) => c));
  const ids = new Set();
  for (const s of SOUNDS) {
    assert.ok(!ids.has(s.id), `duplicate ${s.id}`); ids.add(s.id);
    assert.ok(s.name && s.desc, s.id);
    assert.ok(cats.has(s.cat), `${s.id} group ${s.cat}`);
    assert.ok(s.lvl > 0 && s.lvl <= 1, `${s.id} lvl`);
    const art = SOUND_ART[s.id];
    assert.ok(art && art.length === 12, `${s.id} icon`);
    for (const row of art) {
      assert.equal(row.length, 12, `${s.id} icon row`);
      for (const ch of row) assert.ok(ch === '.' || FOOD_PAL[ch], `${s.id} icon color ${ch}`);
    }
  }
  assert.ok(SOUNDS.length >= 50);
  for (const k of ['white', 'pink', 'brown', 'black', 'green', 'rain', 'thunder', 'ocean', 'crickets', 'clock', 'fan', 'heart', 'carrain', 'highway']) assert.ok(BY_ID[k], k);
});

test('ready-made mixes only use real sounds', () => {
  for (const p of PRESETS) {
    assert.ok(p.name && Object.keys(p.mix).length);
    for (const [id, v] of Object.entries(p.mix)) { assert.ok(BY_ID[id], `${p.id}: ${id}`); assert.ok(v > 0 && v <= 100); }
  }
  assert.deepEqual(Object.keys(PRESETS.find((p) => p.id === 'desert').mix).sort(), ['crickets', 'highway', 'wind']);
  assert.ok(PRESETS.find((p) => p.id === 'drive').mix.carrain);
});

// A loop is seamless if the jump from its last sample back to its first is no bigger than the jumps inside it
function seamOK(b) {
  let mx = 0;
  for (let i = 1; i < N; i++) { const d = Math.abs(b[i] - b[i - 1]); if (d > mx) mx = d; }
  return Math.abs(b[0] - b[N - 1]) <= mx;
}

for (const id of ['white', 'brown', 'rain', 'clock', 'carrain', 'highway', 'drone', 'delta']) {
  test(`${id}: finite, evened out, and loops without a click`, () => {
    const s = generate(id);
    const parts = [s.w, s.c, s.L, s.R].filter(Boolean);
    assert.ok(parts.length);
    let pk = 0, sum = 0;
    for (const p of parts) {
      assert.equal(p.length, N);
      for (let i = 0; i < N; i++) { assert.ok(Number.isFinite(p[i])); pk = Math.max(pk, Math.abs(p[i])); }
    }
    const main = s.w || s.L;
    for (let i = 0; i < N; i++) sum += main[i] * main[i];
    assert.ok(pk <= 1.05, `${id} peak ${pk}`);
    assert.ok(Math.sqrt(sum / N) > 0.01, `${id} not silent`);
    for (const p of parts) assert.ok(seamOK(p), `${id} seam`);
  });
}

test('the same sound comes out the same every time', () => {
  const a = generate('pink').w, b = generate('pink').w;
  for (let i = 0; i < N; i += 997) assert.equal(a[i], b[i]);
});

function wavInfo(buf) {
  const dv = new DataView(buf);
  const tag = (o) => String.fromCharCode(...new Uint8Array(buf, o, 4));
  return { riff: tag(0), wave: tag(8), ch: dv.getUint16(22, true), rate: dv.getUint32(24, true), bits: dv.getUint16(34, true), bytes: dv.getUint32(40, true), pcm: new Int16Array(buf, 44) };
}

test('a mix renders to a 60-second stereo WAV that never clips', () => {
  const wav = render({ parts: [{ id: 'white', v: 100 }, { id: 'brown', v: 100 }, { id: 'clock', v: 100 }], master: 100 });
  const w = wavInfo(wav);
  assert.equal(w.riff, 'RIFF'); assert.equal(w.wave, 'WAVE');
  assert.equal(w.ch, 2); assert.equal(w.rate, RATE); assert.equal(w.bits, 16);
  assert.equal(w.bytes, LOOP * RATE * 4);
  let pk = 0, nonzero = 0;
  for (let i = 0; i < w.pcm.length; i++) { const v = Math.abs(w.pcm[i]); if (v > pk) pk = v; if (v) nonzero++; }
  assert.ok(pk < 32767 * 0.92, `peak ${pk}`);
  assert.ok(nonzero > w.pcm.length * 0.9);
});

test('quieter volumes make a quieter mix, and wide sounds differ between the ears', () => {
  const loud = wavInfo(render({ parts: [{ id: 'pink', v: 80 }], master: 80 })).pcm;
  const soft = wavInfo(render({ parts: [{ id: 'pink', v: 20 }], master: 80 })).pcm;
  const r = (p) => { let s = 0; for (let i = 0; i < p.length; i += 7) s += p[i] * p[i]; return Math.sqrt(s / (p.length / 7)); };
  assert.ok(r(soft) < r(loud) * 0.3);
  let same = 0;
  for (let i = 0; i < 20000; i += 2) if (loud[i] === loud[i + 1]) same++;
  assert.ok(same < 2000, 'pink noise is spread across the ears');
  const mono = wavInfo(render({ parts: [{ id: 'clock', v: 80 }], master: 80 })).pcm;
  for (let i = 0; i < 20000; i += 2) assert.equal(mono[i], mono[i + 1]);
});

test('the sleep-timer version fades to silence and picks up mid-loop', () => {
  const parts = [{ id: 'brown', v: 70 }];
  const full = wavInfo(render({ parts, master: 80 })).pcm;
  const tail = wavInfo(render({ parts, master: 80, from: 30, secs: 10, fade: true })).pcm;
  assert.equal(tail.length, 10 * RATE * 2);
  assert.ok(Math.abs(tail[0] - full[30 * RATE * 2]) <= 2, 'starts at the same point in the loop');
  const end = tail.slice(-2000);
  assert.ok(Math.max(...end.map(Math.abs)) < 50, 'ends silent');
});

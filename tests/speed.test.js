// Speed check: switches tabs and scrolls the Food diary on a slowed-down CPU, and fails if a tab takes too long to
// draw or the scroll drops too many frames. Needs Playwright with Chromium (skipped without it).
// Run with: node --test tests/speed.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed */ }

const CPU_SLOWDOWN = 4;           // Chrome's "4x slowdown" - roughly an older phone
const COLD_TAB_MS = 700;          // first visit to a tab: tap -> new screen painted (images still being made)
const WARM_TAB_MS = 250;          // going back to a tab you've already opened
const SCROLL_JANK_BUDGET = 0.12;  // share of frames over 50 ms while scrolling Food
const LONG_TASK_BUDGET_MS = 600;  // the single longest blocking task during all of it
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

function serve() {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, p === '/' ? 'index.html' : p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Two weeks of food, weigh-ins and workouts, so every screen has real lists to draw
async function seed(page) {
  await page.evaluate(async () => {
    const st = await import('./js/store.js');
    const { FOODS } = await import('./js/foods.js');
    const u = await import('./js/util.js');
    const S = st.S;
    const today = u.dayKey();
    const picks = FOODS.filter((f, i) => i % 37 === 0).slice(0, 16);
    S.days = {};
    for (let d = 14; d >= 0; d--) {
      const k = u.addDays(today, -d);
      ['Breakfast', 'Lunch', 'Snacks', 'Dinner'].forEach((meal, m) => {
        for (let j = 0; j < 4; j++) st.addEntry(k, picks[(d + m * 4 + j) % picks.length], 1 + (j % 2) * 0.5, meal);
      });
      S.weights[k] = 228 + (14 - d) * 0.15;
    }
    S.workouts = [];
    for (let d = 13; d >= 1; d -= 2) {
      const t = S.templates[d % S.templates.length];
      const start = u.parseDay(u.addDays(today, -d)).getTime() + 15.5 * 3600e3;
      S.workouts.push({ id: 'w' + d, name: t.name, tplId: t.id, date: u.addDays(today, -d), start, end: start + 70 * 60e3,
        ex: t.items.map((it) => ({ ex: it.ex, target: it.reps, sets: [1, 2, 3].map(() => ({ w: '135', r: '5', done: true })) })) });
    }
    st.save(true);
  });
}

test('tabs and the Food scroll stay fast on a slow CPU', { skip: !chromium && 'Playwright is not installed', timeout: 120000 }, async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route((url) => !url.href.startsWith(base), (r) => r.abort());   // no outside requests
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('speed-seeded')) {
        sessionStorage.setItem('speed-seeded', '1');
        localStorage.setItem('trenches:v1', JSON.stringify({ setupDone: true, settings: { glance: false, theme: 'dusk' } }));
      }
      window.__long = [];
      try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(e.duration); }).observe({ type: 'longtask', buffered: true }); } catch { /* no long-task API */ }
    });
    await page.goto(base + '#/today');
    await page.waitForSelector('.today-main, .today-hero');
    await seed(page);
    await page.goto(base + '#/gym');
    await page.reload();
    await page.waitForTimeout(800);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
    await page.evaluate(() => { window.__long = []; });

    // tab switches: time from the hash change until the new screen has painted (two animation frames)
    const cold = {}; const warm = {};
    const ROUTES = ['#/food', '#/today', '#/ranks', '#/weight', '#/gym'];
    for (const [i, route] of [...ROUTES, ...ROUTES].entries()) {
      const tabs = i < ROUTES.length ? cold : warm;
      const ms = await page.evaluate((r) => new Promise((done) => {
        const t0 = performance.now();
        location.hash = r;
        requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now() - t0)));
      }), route);
      tabs[route] = Math.max(tabs[route] || 0, Math.round(ms));
      await page.waitForTimeout(400);
    }

    // Food scroll: 60 steps of 60 px, one per frame, counting frames that took over 50 ms
    await page.evaluate(() => { location.hash = '#/food'; });
    await page.waitForTimeout(800);
    const scroll = await page.evaluate(() => new Promise((done) => {
      const gaps = []; let last = performance.now(); let n = 0;
      const step = (t) => {
        gaps.push(t - last); last = t;
        window.scrollBy(0, n < 30 ? 60 : -60);
        if (++n < 60) requestAnimationFrame(step); else done(gaps.slice(1));
      };
      requestAnimationFrame(step);
    }));
    const jank = scroll.filter((g) => g > 50).length / scroll.length;
    const longest = Math.round(Math.max(0, ...(await page.evaluate(() => window.__long))));

    console.log(`  first visit (ms, ${CPU_SLOWDOWN}x slower CPU):`, JSON.stringify(cold));
    console.log('  going back (ms):', JSON.stringify(warm));
    console.log(`  food scroll: ${Math.round(jank * 100)}% slow frames, worst ${Math.round(Math.max(...scroll))} ms; longest task ${longest} ms`);
    assert.deepEqual(errors, [], 'no errors while switching and scrolling');
    for (const [route, ms] of Object.entries(cold)) assert.ok(ms <= COLD_TAB_MS, `first visit to ${route} took ${ms} ms to draw (budget ${COLD_TAB_MS})`);
    for (const [route, ms] of Object.entries(warm)) assert.ok(ms <= WARM_TAB_MS, `going back to ${route} took ${ms} ms to draw (budget ${WARM_TAB_MS})`);
    assert.ok(jank <= SCROLL_JANK_BUDGET, `Food scroll dropped ${Math.round(jank * 100)}% of frames (budget ${SCROLL_JANK_BUDGET * 100}%)`);
    assert.ok(longest <= LONG_TASK_BUDGET_MS, `a task blocked the page for ${longest} ms (budget ${LONG_TASK_BUDGET_MS})`);
  } finally {
    await browser.close();
    server.close();
  }
});

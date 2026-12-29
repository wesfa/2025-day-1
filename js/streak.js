// Food streak with freezes (pure: no app imports, so it runs in unit tests).
// Every FREEZE_EVERY logged days earns a freeze, holding up to FREEZE_MAX. A past day with nothing logged
// uses one instead of ending the streak; frozen days keep the streak alive but don't add to it.
// Only misses on or after `from` can be frozen, so a streak from before freezes existed isn't rewritten.
// Today never breaks the streak - the day isn't over.
export const FREEZE_EVERY = 7;
export const FREEZE_MAX = 2;

const pad2 = (n) => String(n).padStart(2, '0');
function nextDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(y, m - 1, d + 1);
  return `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`;
}

// logged(key) -> true when that day has food. start: the first day to look at. Keys are "YYYY-MM-DD".
export function freezeStreak(logged, start, today, from = today) {
  let run = 0, fz = 0, since = 0, frozen = [];
  if (start) {
    for (let k = start; k <= today; k = nextDay(k)) {
      if (logged(k)) {
        run++; since++;
        if (since >= FREEZE_EVERY) { since = 0; fz = Math.min(FREEZE_MAX, fz + 1); }
      } else if (k === today) {
        // not over yet
      } else if (run && fz && k >= from) { fz--; frozen.push(k); }
      else { run = 0; since = 0; frozen = []; }
    }
  }
  return { n: run, freezes: fz, frozen, toNext: FREEZE_EVERY - since };
}

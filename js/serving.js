// What a number of servings actually is: "6 cherries (about 1/4 cup)" x 1.5 = "9 cherries (about 3/8 cup)".
// Scales every amount in a serving description and writes it the way you'd measure it: kitchen fractions for cups
// and spoons, whole numbers for things you count, plain numbers for grams and ounces. Sizes that aren't amounts
// ("12-oz bottle", "16-inch pizza", "2%") are left alone. Pure, so it's tested in Node.

const KITCHEN = /^(cups?|c|tbsp|tablespoons?|tsp|teaspoons?)$/i;
const METRIC = /^(g|grams?|ml|mg|kg|l)$/i;
const IMPERIAL = /^(oz|ounces?|lbs?|pounds?|fl)$/i;
const SIZE = /^(small|medium|large|extra|jumbo|regular|whole|mini|big)$/i;
// count words that read better plural (2 slices, 3 eggs) or singular (1 cherry)
const PLURAL = /^(slice|cup|egg|piece|strip|bar|scoop|can|bottle|cookie|tortilla|bagel|link|patty|wing|muffin|waffle|pancake|cracker|chip|nugget|taco|roll|bun|apple|banana|orange|packet|pouch|container|stick|biscuit|meatball|shrimp|date|almond|cherry|berry|grape|olive|pickle|sausage|fillet|breast|thigh|drumstick|tender|finger|wrap|sandwich|burrito|burger|pretzel|cup)$/i;

const UNI = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
// a number: mixed "1 1/2", fraction "1/4", decimal "2.5", whole "6", or a unicode fraction
const NUM = /(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.\d+|\d+|[½¼¾⅓⅔⅛])/g;

function parseNum(s) {
  if (UNI[s] != null) return UNI[s];
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  return Number(s);
}

// 0.375 -> "3/8", 1.5 -> "1 1/2"; den = the finest fraction to show
export function fraction(v, den = 8) {
  const whole = Math.floor(v + 1e-9);
  let n = Math.round((v - whole) * den);
  let w = whole;
  if (n === den) { w += 1; n = 0; }
  if (!n) return String(w);
  let d = den;
  while (n % 2 === 0 && d % 2 === 0) { n /= 2; d /= 2; }
  return w ? `${w} ${n}/${d}` : `${n}/${d}`;
}
const trim1 = (v) => String(Math.round(v * 10) / 10);

// How to write an amount, given the word after it and the amount in one serving
function format(v, word, base) {
  if (KITCHEN.test(word)) return fraction(v, /^t/i.test(word) ? 4 : 8);
  if (METRIC.test(word)) return v >= 10 ? String(Math.round(v)) : trim1(v);
  if (IMPERIAL.test(word)) return trim1(v);
  if (Math.abs(v - Math.round(v)) < 1e-6) return String(Math.round(v));
  if (base >= 4) return `about ${Math.round(v)}`;          // you don't eat 7.5 cherries
  return fraction(v, 4);                                     // 1 1/2 medium bananas
}

function pluralize(word, v, base) {
  if (!word || !/^[a-z]+$/i.test(word)) return word;
  const one = Math.abs(v - 1) < 1e-6;
  const sing = word.replace(/ies$/i, 'y').replace(/(ch|sh|x)es$/i, '$1').replace(/s$/i, '');
  if (one && /s$/i.test(word) && PLURAL.test(sing)) return sing;
  if (!one && v > 1 && base <= 1 && !/s$/i.test(word) && PLURAL.test(word)) return /(ch|sh|x)$/i.test(word) ? `${word}es` : /[^aeiou]y$/i.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
  return word;
}

// Every real amount in a serving text, scaled by qty
export function scaleServing(serving, qty) {
  if (!serving || !Number.isFinite(qty) || qty <= 0) return serving || '';
  if (Math.abs(qty - 1) < 1e-9) return serving;
  let out = '';
  let last = 0;
  NUM.lastIndex = 0;
  let m;
  while ((m = NUM.exec(serving))) {
    const raw = m[0];
    const at = m.index;
    const after = serving.slice(at + raw.length);
    const before = serving.slice(0, at);
    const value = parseNum(raw);
    // not an amount: part of a size ("12-oz bottle", "16-inch"), a percent, a ratio like 93/7, or glued to a word
    const skip = /^-|^\s*(%|inch|in\b|")/i.test(after) || /[a-z0-9]$/i.test(before) || (/\//.test(raw) && !/\s/.test(raw) && value >= 1)
      || !Number.isFinite(value);
    if (skip) continue;
    const wm = after.match(/^\s*(fl\s*oz|[a-z]+)/i);
    const word = wm ? wm[1] : '';
    const unit = word.split(/\s+/)[0];
    const scaled = value * qty;
    const text = format(scaled, SIZE.test(unit) ? '' : unit, value);
    out += serving.slice(last, at) + text;
    last = at + raw.length;
    if (word && !SIZE.test(unit) && !KITCHEN.test(unit) && !METRIC.test(unit) && !IMPERIAL.test(unit)) {
      const sp = after.match(/^\s*/)[0];
      const pw = pluralize(word, scaled, value);
      out += sp + pw;
      last += sp.length + word.length;
    } else if (KITCHEN.test(unit) && /^cup$/i.test(unit) && scaled > 1.0001) {
      const sp = after.match(/^\s*/)[0];
      out += `${sp}cups`;
      last += sp.length + word.length;
    }
  }
  return out + serving.slice(last);
}

// The first amount in a serving ("6 cherries", "1 cup", "4 oz"), for the amount stepper and the quick buttons
export function mainAmount(serving) {
  if (!serving) return null;
  const s = serving.split(/[(,]/)[0];
  NUM.lastIndex = 0;
  let m;
  while ((m = NUM.exec(s))) {
    const raw = m[0];
    const after = s.slice(m.index + raw.length);
    const before = s.slice(0, m.index);
    const n = parseNum(raw);
    if (/^-|^\s*(%|inch|in\b|")/i.test(after) || /[a-z0-9]$/i.test(before) || !(n > 0)) continue;
    const wm = after.match(/^\s*(fl\s*oz|[a-z]+(?:\s+[a-z]+)?)/i);
    const words = wm ? wm[1].trim() : '';
    const unit = words.split(/\s+/)[0] || '';
    const step = KITCHEN.test(unit) ? (/^t/i.test(unit) ? 0.5 : 0.25) : METRIC.test(unit) ? (n >= 50 ? 10 : 5) : IMPERIAL.test(unit) ? (n >= 2 ? 1 : 0.5) : SIZE.test(unit) || n < 2 ? 0.5 : 1;
    const label = (q) => scaleServing(s.trim(), q);   // "9 cherries", "1 1/2 cups cooked"
    const short = (q) => scaleServing(`${raw} ${unit}`.trim(), q);   // just the amount: "9 cherries", "1 1/2 cups"
    return { n, unit, words, step, label, short };
  }
  return null;
}

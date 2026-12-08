const assert = require("assert");
const N = require("../docs/note.js");

function year(y, peak, days) {
  const out = [];
  for (let i = 0; i < (days || 365); i++) {
    const d = new Date(Date.UTC(y, 0, 1 + i));
    out.push({ date: d.toISOString().slice(0, 10), q: i === 100 ? peak : 10 });
  }
  return out;
}

// annual maxima: complete years only, and one year can be left out
const days = [].concat(year(2000, 50), year(2001, 80), year(2002, 30, 200));
let m = N.annualMaxima(days);
assert.deepStrictEqual(m, { 2000: 50, 2001: 80 });
assert.deepStrictEqual(N.annualMaxima(days, 2001), { 2000: 50 });

// rank and level thresholds
const maxima = {}; for (let i = 1; i <= 20; i++) maxima[1980 + i] = i * 10;   // 10..200
assert.strictEqual(N.rank(105, maxima).below, 10);
assert.strictEqual(N.levelFor(N.rank(105, maxima).share).key, "watch");
assert.strictEqual(N.levelFor(N.rank(165, maxima).share).key, "alert");
assert.strictEqual(N.levelFor(N.rank(195, maxima).share).key, "danger");
assert.strictEqual(N.levelFor(N.rank(5, maxima).share).key, "low");

// outlook: trend and peak day
let ol = N.outlook([{ date: "2026-06-18", q: 100 }, { date: "2026-06-19", q: 130 }, { date: "2026-06-20", q: 150 }]);
assert.deepStrictEqual([ol.trend, ol.peak, ol.peakDate], ["rising", 150, "2026-06-20"]);
ol = N.outlook([{ date: "2026-06-18", q: 100 }, { date: "2026-06-19", q: 95 }, { date: "2026-06-20", q: 92 }]);
assert.strictEqual(ol.trend, "steady");

// notes: English fits one SMS for a normal place name, and numbers match the inputs
const note = N.compose("Guwahati", N.rank(195, maxima), { peak: 41234, peakDate: "2026-06-20", trend: "rising" });
assert.ok(note.en.startsWith("DANGER: Guwahati"));
assert.ok(note.en.includes("41,230 m3/s on 20 Jun"));
assert.ok(note.en.includes("above 19 of 20 yearly peaks"));
assert.ok(note.enSeg.parts === 1, "English note length " + note.enSeg.chars);
assert.ok(note.hiSeg.unicode);
assert.ok(note.hi.includes("19"));

// segments
assert.deepStrictEqual(N.segments("a".repeat(160)), { chars: 160, unicode: false, parts: 1 });
assert.strictEqual(N.segments("a".repeat(161)).parts, 2);
assert.strictEqual(N.segments("क".repeat(70)).parts, 1);
assert.strictEqual(N.segments("क".repeat(71)).parts, 2);

console.log("test_note.js: all passed");

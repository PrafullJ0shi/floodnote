/* floodnote core: turn a river-discharge series into a place-relative level and an SMS-length note.
   Pure functions, no network. Used by app.js in the browser and by tests/test_note.js in Node. */
(function (root) {
  "use strict";

  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var LEVELS = [
    { key: "danger", min: 0.95, en: "DANGER", hi: "खतरा" },
    { key: "alert", min: 0.8, en: "ALERT", hi: "चेतावनी" },
    { key: "watch", min: 0.5, en: "WATCH", hi: "निगरानी" },
    { key: "low", min: 0, en: "LOW", hi: "कम" }
  ];
  var ACTION = {
    low: { en: "No action.", hi: "कोई कदम नहीं।" },
    watch: { en: "Keep watch.", hi: "निगरानी रखें।" },
    alert: { en: "Move cattle and papers up.", hi: "पशु, कागज़ ऊँचे रखें।" },
    danger: { en: "Go to high ground.", hi: "ऊँची जगह जाएँ।" }
  };
  var TREND = {
    rising: { en: "rising", hi: "बढ़ रहा" },
    falling: { en: "falling", hi: "घट रहा" },
    steady: { en: "steady", hi: "स्थिर" }
  };

  /* Yearly peaks from a daily series: [{date:"YYYY-MM-DD", q:number|null}] -> {year: peak}.
     Only complete calendar years (at least 360 valid days) count. skipYear leaves one year out. */
  function annualMaxima(days, skipYear) {
    var best = {}, n = {};
    days.forEach(function (d) {
      if (d.q == null) return;
      var y = d.date.slice(0, 4);
      n[y] = (n[y] || 0) + 1;
      if (best[y] === undefined || d.q > best[y]) best[y] = d.q;
    });
    var out = {};
    Object.keys(best).forEach(function (y) {
      if (n[y] >= 360 && String(y) !== String(skipYear)) out[y] = best[y];
    });
    return out;
  }

  /* Share of yearly peaks that the forecast peak exceeds. */
  function rank(peak, maxima) {
    var vals = Object.keys(maxima).map(function (y) { return maxima[y]; });
    var below = vals.filter(function (v) { return v < peak; }).length;
    return { below: below, of: vals.length, share: vals.length ? below / vals.length : 0 };
  }

  function levelFor(share) {
    for (var i = 0; i < LEVELS.length; i++) if (share >= LEVELS[i].min) return LEVELS[i];
    return LEVELS[LEVELS.length - 1];
  }

  /* Three-day outlook: series is [{date, q}] and starts on the note date. */
  function outlook(series3) {
    var vals = series3.map(function (d) { return d.q; });
    var peak = -Infinity, at = 0;
    vals.forEach(function (v, i) { if (v > peak) { peak = v; at = i; } });
    var first = vals[0], last = vals[vals.length - 1];
    var trend = "steady";
    if (first > 0) {
      if (last > first * 1.1) trend = "rising";
      else if (last < first * 0.9) trend = "falling";
    }
    return { peak: peak, peakDate: series3[at].date, trend: trend };
  }

  function fmtDay(iso) { return String(+iso.slice(8, 10)) + " " + MON[+iso.slice(5, 7) - 1]; }
  function fmtQ(q) {
    if (q >= 100) return String(Math.round(q / 10) * 10).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return String(Math.round(q * 10) / 10);
  }

  /* Number of SMS segments: 160 for plain GSM-7 text, 70 (67 when joined) when any non-Latin character is used. */
  function segments(text) {
    var unicode = /[^\x00-\x7F]/.test(text);
    var len = Array.from(text).length;
    var single = unicode ? 70 : 160, joined = unicode ? 67 : 153;
    return { chars: len, unicode: unicode, parts: len <= single ? 1 : Math.ceil(len / joined) };
  }

  /* Build both notes. place is a short name; rk is rank(); ol is outlook(). */
  function compose(place, rk, ol) {
    var lv = levelFor(rk.share);
    var day = fmtDay(ol.peakDate), q = fmtQ(ol.peak);
    var en = lv.en + ": " + place + " river " + TREND[ol.trend].en + ", peak " + q + " m3/s on " + day +
      ", above " + rk.below + " of " + rk.of + " yearly peaks. " + ACTION[lv.key].en + " Model forecast, not official.";
    var hi = lv.hi + ": " + place + " में नदी " + TREND[ol.trend].hi + ", " + day + " को चरम " + q + " घन मी/से, " +
      rk.of + " में से " + rk.below + " वार्षिक चरम से ऊपर। " + ACTION[lv.key].hi + " मॉडल अनुमान, सरकारी नहीं।";
    return { level: lv, en: en, hi: hi, enSeg: segments(en), hiSeg: segments(hi) };
  }

  var api = { annualMaxima: annualMaxima, rank: rank, levelFor: levelFor, outlook: outlook, compose: compose,
              segments: segments, fmtDay: fmtDay, fmtQ: fmtQ, LEVELS: LEVELS };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.FloodNote = api;
})(typeof self !== "undefined" ? self : this);

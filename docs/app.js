/* floodnote page: fetches GloFAS river discharge from the free Open-Meteo flood API, picks the river cell
   near a point, ranks the next three days against that cell's own yearly peaks and writes the notes. */
(function () {
  "use strict";
  var N = window.FloodNote;
  var API = "https://flood-api.open-meteo.com/v1/flood";
  var PLACES = [
    { id: "guwahati", name: "Guwahati", river: "Brahmaputra", lat: 26.18, lon: 91.74 },
    { id: "dibrugarh", name: "Dibrugarh", river: "Brahmaputra", lat: 27.48, lon: 94.91 },
    { id: "patna", name: "Patna", river: "Ganga", lat: 25.61, lon: 85.14 },
    { id: "supaul", name: "Supaul", river: "Kosi", lat: 26.12, lon: 86.60 },
    { id: "cuttack", name: "Cuttack", river: "Mahanadi", lat: 20.46, lon: 85.88 }
  ];
  var REPLAYS = [
    { place: "guwahati", date: "2022-06-20", label: "Guwahati, 20 Jun 2022 (Assam floods)" },
    { place: "supaul", date: "2024-09-29", label: "Supaul, 29 Sep 2024 (Kosi, Bihar floods)" },
    { place: "patna", date: "2016-08-24", label: "Patna, 24 Aug 2016 (Ganga flood)" },
    { place: "dibrugarh", date: "2012-06-26", label: "Dibrugarh, 26 Jun 2012 (Assam floods)" }
  ];
  var $ = function (id) { return document.getElementById(id); };
  var snapshot = null;

  function today() { return new Date().toISOString().slice(0, 10); }
  function addDays(iso, n) { var d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

  function fetchJson(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function toDays(daily) {
    return daily.time.map(function (t, i) { return { date: t, q: daily.river_discharge[i] }; });
  }

  /* 5 x 5 points, 0.05 degrees apart. The river cell is the one with the largest mean flow. */
  function grid(lat, lon) {
    var pts = [];
    for (var i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++)
      pts.push([Math.round((lat + i * 0.05) * 1000) / 1000, Math.round((lon + j * 0.05) * 1000) / 1000]);
    return pts;
  }
  function pickCell(pts, results) {
    var best = 0, bestMean = -1;
    results.forEach(function (r, k) {
      var v = r.daily.river_discharge.filter(function (x) { return x != null; });
      var mean = v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : 0;
      if (mean > bestMean) { bestMean = mean; best = k; }
    });
    return { lat: pts[best][0], lon: pts[best][1], days: toDays(results[best].daily) };
  }

  function loadLive(lat, lon, noteDate) {
    var pts = grid(lat, lon);
    var isPast = noteDate < addDays(today(), -1);
    var start = isPast ? addDays(noteDate, -45) : null, end = isPast ? addDays(noteDate, 3) : null;
    var q = API + "?latitude=" + pts.map(function (p) { return p[0]; }).join(",") + "&longitude=" +
      pts.map(function (p) { return p[1]; }).join(",") + "&daily=river_discharge" +
      (isPast ? "&start_date=" + start + "&end_date=" + end : "&past_days=45&forecast_days=7");
    return fetchJson(q).then(function (res) {
      if (!Array.isArray(res)) res = [res];
      var cell = pickCell(pts, res);
      var hist = API + "?latitude=" + cell.lat + "&longitude=" + cell.lon +
        "&daily=river_discharge&start_date=1997-01-01&end_date=2025-12-31";
      return fetchJson(hist).then(function (h) {
        return { cell: cell, history: toDays(h.daily), source: "live" };
      });
    });
  }

  function loadSnapshot(placeId) {
    var s = snapshot && snapshot.places[placeId];
    if (!s) return Promise.reject(new Error("No stored copy for this place."));
    return Promise.resolve({ cell: { lat: s.cell[0], lon: s.cell[1], days: s.days }, annualMax: s.annualMax,
                             source: "snapshot", fetched: snapshot.fetched });
  }

  function chart(days, noteDate, maxima) {
    var W = 760, H = 220, pl = 56, pr = 12, pt = 12, pb = 28;
    var vals = days.map(function (d) { return d.q; }).filter(function (v) { return v != null; });
    var m = Object.keys(maxima).map(function (y) { return maxima[y]; }).sort(function (a, b) { return a - b; });
    var q80 = m[Math.floor(m.length * 0.8)];
    var ymax = Math.max.apply(null, vals.concat([q80])) * 1.05;
    var x = function (i) { return pl + (W - pl - pr) * i / (days.length - 1); };
    var y = function (v) { return pt + (H - pt - pb) * (1 - v / ymax); };
    var path = days.map(function (d, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(d.q || 0).toFixed(1); }).join(" ");
    var ni = days.findIndex(function (d) { return d.date === noteDate; });
    var fmt = N.fmtQ;
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="River discharge, last 45 days and next days, with the level reached in 1 of 5 years">';
    s += '<line class="ax" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
    s += '<line class="ref" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(q80) + '" y2="' + y(q80) + '"/>';
    s += '<text class="lab" x="' + (pl + 6) + '" y="' + (y(q80) + 15) + '">usually passed in 1 of 5 years: ' + fmt(q80) + "</text>";
    if (ni >= 0) s += '<line class="ax" x1="' + x(ni) + '" x2="' + x(ni) + '" y1="' + pt + '" y2="' + y(0) + '"/><text class="lab" x="' + (x(ni) + 4) + '" y="' + (pt + 34) + '">note date</text>';
    s += '<path class="ln" d="' + path + '"/>';
    s += '<text class="lab" x="' + (pl - 6) + '" y="' + (y(ymax / 1.05) + 4) + '" text-anchor="end">' + fmt(ymax / 1.05) + "</text>";
    s += '<text class="lab" x="' + (pl - 6) + '" y="' + (y(0) + 4) + '" text-anchor="end">0</text>';
    s += '<text class="lab" x="' + pl + '" y="' + (H - 8) + '">' + N.fmtDay(days[0].date) + '</text><text class="lab" x="' + (W - pr) + '" y="' + (H - 8) + '" text-anchor="end">' + N.fmtDay(days[days.length - 1].date) + "</text>";
    return s + "</svg>";
  }

  function show(place, noteDate, data, replay) {
    var days = data.cell.days;
    var ni = days.findIndex(function (d) { return d.date === noteDate; });
    if (ni < 0 || ni + 2 >= days.length) throw new Error("The data does not cover " + noteDate + " to " + addDays(noteDate, 2) + ".");
    var three = days.slice(ni, ni + 3);
    if (three.some(function (d) { return d.q == null; })) throw new Error("No discharge value for one of the next three days.");
    var maxima = data.annualMax || N.annualMaxima(data.history, replay ? noteDate.slice(0, 4) : null);
    var rk = N.rank(N.outlook(three).peak, maxima), ol = N.outlook(three);
    var note = N.compose(place.name, rk, ol);
    $("level").textContent = note.level.en;
    $("level").className = "level " + note.level.key;
    $("en").textContent = note.en;
    $("hi").textContent = note.hi;
    $("en-n").textContent = note.enSeg.chars + " characters, " + note.enSeg.parts + " SMS";
    $("hi-n").textContent = note.hiSeg.chars + " characters, " + note.hiSeg.parts + " SMS (Hindi text is sent as Unicode, 70 per message)";
    var rows = three.map(function (d) {
      var r = N.rank(d.q, maxima);
      return "<tr><td>" + N.fmtDay(d.date) + "</td><td>" + N.fmtQ(d.q) + "</td><td>" + r.below + " of " + r.of + "</td></tr>";
    }).join("");
    $("rows").innerHTML = rows;
    $("chart").innerHTML = chart(days, noteDate, maxima);
    var src = data.source === "live" ? "Live from the Open-Meteo flood API (GloFAS)." : "Stored copy fetched " + data.fetched + " (the live API could not be reached).";
    var mode = replay ? " Replay: these days are the model's reanalysis, not the forecast that was issued then, and that year is left out of the yearly peaks." : " These are forecast days.";
    $("meta").textContent = src + " River cell " + data.cell.lat.toFixed(2) + " N, " + data.cell.lon.toFixed(2) + " E (largest mean flow within about 10 km of the point)." +
      mode + " Yearly peaks: " + rk.of + " years from the cell's own record. A model value, not an official warning.";
    $("out").hidden = false; $("err").hidden = true;
  }

  function run() {
    var sel = $("place").value, date = $("date").value || today();
    var place = sel === "custom" ? { name: ($("cname").value || "This place").slice(0, 14), lat: +$("lat").value, lon: +$("lon").value }
      : PLACES.filter(function (p) { return p.id === sel; })[0];
    var replay = date < addDays(today(), -1);
    $("go").disabled = true; $("status").textContent = "Fetching river data…";
    loadLive(place.lat, place.lon, date).then(function (d) { show(place, date, d, replay); })
      .catch(function (e) {
        if (!replay && sel !== "custom") return loadSnapshot(sel).then(function (d) { show(place, d.fetched, d, false); });
        throw e;
      })
      .catch(function (e) { $("out").hidden = true; $("err").hidden = false; $("err").textContent = "Could not make a note: " + e.message; })
      .then(function () { $("go").disabled = false; $("status").textContent = ""; });
  }

  function init() {
    var sel = $("place");
    PLACES.forEach(function (p) { var o = document.createElement("option"); o.value = p.id; o.textContent = p.name + " (" + p.river + ")"; sel.appendChild(o); });
    var c = document.createElement("option"); c.value = "custom"; c.textContent = "Another point (latitude, longitude)"; sel.appendChild(c);
    var rp = $("replay");
    REPLAYS.forEach(function (r, i) { var o = document.createElement("option"); o.value = i; o.textContent = r.label; rp.appendChild(o); });
    $("date").value = today(); $("date").max = today();
    sel.addEventListener("change", function () { $("custom").hidden = sel.value !== "custom"; });
    $("go").addEventListener("click", run);
    $("replay-go").addEventListener("click", function () {
      var r = REPLAYS[+rp.value]; sel.value = r.place; $("custom").hidden = true; $("date").value = r.date; run();
    });
    fetch("snapshot.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (s) { snapshot = s; }).catch(function () {});
    run();
  }
  document.addEventListener("DOMContentLoaded", init);
})();

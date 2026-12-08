"""Fetch a stored copy of each place so the page still works if the live API cannot be reached.
usage: python3 scripts/make_snapshot.py  ->  docs/snapshot.json"""
import json, datetime as dt, urllib.request, pathlib

PLACES = {"guwahati": (26.18, 91.74), "dibrugarh": (27.48, 94.91), "patna": (25.61, 85.14),
          "supaul": (26.12, 86.60), "cuttack": (20.46, 85.88)}
API = "https://flood-api.open-meteo.com/v1/flood"

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "floodnote-snapshot"})
    return json.load(urllib.request.urlopen(req, timeout=90))

def annual_max(daily):
    best, n = {}, {}
    for t, q in zip(daily["time"], daily["river_discharge"]):
        if q is None: continue
        y = t[:4]; n[y] = n.get(y, 0) + 1; best[y] = max(best.get(y, q), q)
    return {y: v for y, v in best.items() if n[y] >= 360}

out = {"fetched": dt.date.today().isoformat(), "source": "Open-Meteo flood API (GloFAS)", "places": {}}
for pid, (lat, lon) in PLACES.items():
    pts = [(round(lat + i * .05, 3), round(lon + j * .05, 3)) for i in range(-2, 3) for j in range(-2, 3)]
    res = get(f"{API}?latitude={','.join(str(p[0]) for p in pts)}&longitude={','.join(str(p[1]) for p in pts)}"
              "&daily=river_discharge&past_days=45&forecast_days=7")
    mean = lambda r: sum(x for x in r["daily"]["river_discharge"] if x is not None)
    k = max(range(len(pts)), key=lambda i: mean(res[i]))
    d = res[k]["daily"]
    hist = get(f"{API}?latitude={pts[k][0]}&longitude={pts[k][1]}&daily=river_discharge"
               "&start_date=1997-01-01&end_date=2025-12-31")["daily"]
    out["places"][pid] = {"cell": list(pts[k]), "annualMax": annual_max(hist),
                          "days": [{"date": t, "q": q} for t, q in zip(d["time"], d["river_discharge"])]}
pathlib.Path("docs/snapshot.json").write_text(json.dumps(out, separators=(",", ":")))
print("ok", {p: len(v["annualMax"]) for p, v in out["places"].items()})

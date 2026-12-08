# floodnote

[![tests](https://img.shields.io/badge/node%20tests-passing-2B40B0)](tests/test_note.js)
[![live](https://img.shields.io/badge/live%20page-GitHub%20Pages-2B40B0)](https://prafullj0shi.github.io/floodnote/)
[![license](https://img.shields.io/badge/license-MIT-2B40B0)](LICENSE)

**floodnote** turns a free river-discharge forecast into a three-day flood note for one river point, in
English and Hindi, short enough to send as an SMS. The risk is read against that place's own yearly
peaks since 1997, not against one national threshold.

**Try it:** https://prafullj0shi.github.io/floodnote/ . Pick a place, or replay a known flood month.

**Demo video (2 minutes, silent with captions):** https://youtu.be/MCaETVD1FE8

![A replay for Patna, 24 Aug 2016: an ALERT note, the three days and a 45-day chart](docs/assets/page-patna-replay.png)

## How it works

1. You give a point (five presets or any latitude and longitude).
2. The page asks the free [Open-Meteo flood API](https://open-meteo.com/en/docs/flood-api) (Copernicus GloFAS) for 25
   points around it and takes the one with the largest mean flow as the river cell.
3. It fetches that cell's daily discharge for 1997 to 2025 and keeps one peak per year (29 years).
4. It ranks the next three days' peak among those yearly peaks: WATCH above half of them, ALERT above 80%,
   DANGER above 95%.
5. It writes the note in English and Hindi and shows how many SMS parts each needs.

No server, no key, nothing stored. If the live API cannot be reached the page uses a stored copy
(`docs/snapshot.json`) and says so.

## A small replay check

Four flood months, chosen before the tool was run. For each one, the note for the day shown, from the model's
reanalysis (not the forecast issued at the time), with that year left out of the yearly peaks.

| Replay | Level | Peak, m³/s | Above yearly peaks |
|---|---|---|---|
| Patna (Ganga), 24 Aug 2016 | ALERT | 52,720 | 26 of 28 |
| Supaul (Kosi), 29 Sep 2024 | WATCH | 9,250 | 17 of 28 |
| Dibrugarh (Brahmaputra), 26 Jun 2012 | WATCH | 27,730 | 14 of 28 |
| Guwahati (Brahmaputra), 20 Jun 2022 | LOW | 42,850 | 5 of 28 |

Read this carefully. **Two of the four reach WATCH and one reaches ALERT, and Guwahati on 20 Jun 2022
is rated LOW.** That June 2022 flooding in Guwahati was largely rain falling on the city, not an extreme
Brahmaputra flow, and a river-discharge index cannot see that. Also, four dates are not a validation. A real
backtest needs many events, gauge or official flood-extent records, and counts of misses and false alarms; that is
the first item in the [roadmap](#next).

![Guwahati replay: LOW](docs/assets/page-guwahati-replay.png)

## Limits

- GloFAS is a 5 km model. It does not model dams, barrages, drains or embankments.
- A rank among yearly peaks says "this flow is high for this river", not "this village floods".
- Hindi text goes as Unicode, 70 characters per SMS part, so the Hindi note needs 2 to 3 parts.
- Only 1997 onward has data in this API (29 complete years).
- No SMS is sent by this tool.

## Next

1. A proper backtest: many flood events, official flood records, hits, misses and false alarms.
2. Add local rainfall to catch urban flooding the river index misses.
3. A block-name picker instead of latitude and longitude.
4. A CSV export for a panchayat volunteer to forward.

## Run the tests

```
node tests/test_note.js
python3 scripts/make_snapshot.py   # refresh docs/snapshot.json
```

## Credits and disclosure

Data: Copernicus GloFAS through Open-Meteo (free, non-commercial use). Built on 8 Dec 2026 for a Round 1
idea submission. Built with AI-assisted coding.

MIT licence.

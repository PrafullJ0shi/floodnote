# Design

**Problem.** Flood bulletins are issued per river station or district, usually as long English PDFs.
A family or a panchayat volunteer needs three facts: is it risky here, which day, and what to move.

**User.** A gram panchayat volunteer or a block disaster cell who can forward an SMS.

**How it works.**

```
point (lat, lon)
  -> 5 x 5 grid, 0.05 degrees apart, one Open-Meteo flood API call (GloFAS river discharge)
  -> river cell = the grid point with the largest mean flow
  -> that cell's daily discharge 1997 to 2025 -> one peak per year (29 years)
  -> rank of the next three days' peak among those yearly peaks
  -> level: LOW, WATCH (above 50% of yearly peaks), ALERT (80%), DANGER (95%)
  -> note text in English and Hindi, with its length in SMS parts
```

**Rules.**

1. Levels are relative to the cell's own record, not one national threshold.
2. Every note says it is a model forecast, not an official warning.
3. Replay of a past date uses the model's reanalysis and leaves that year out of the yearly peaks.
4. The page shows the SMS length honestly: Hindi text is sent as Unicode, 70 characters per message.
5. If the live API cannot be reached, the page falls back to a stored copy and says so.

**Non-goals.** No SMS is sent. No gauge data, no dams or barrages, no rainfall nowcast, no official
warning.

**Prior work.** Official bulletins from the Central Water Commission and GloFAS itself. floodnote adds
a place-relative reading and a short bilingual text.

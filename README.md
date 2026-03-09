# H-Test Cranial Nerve Lesion Trainer

A browser-only single-page teaching tool for learning cranial nerve lesions that affect eye motor control.

## What it teaches

- H-test pattern interpretation for CN III, CN IV, and CN VI palsies.
- Gaze-position dependent deficits (abduction deficit, depression-in-adduction deficit, down-and-out eye).
- Orbit-position visualization with pupil offsets to simulate lesion findings.

## Learning design

- Case cards with diagnosis reveal and concise clinical explanation.
- Spaced repetition review controls: **Again / Hard / Good / Easy**.
- Local progress persistence (stored in browser `localStorage`).

## Run

No build tools or dependencies are required.

1. Open `index.html` in any modern browser
2. or serve with Python:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## NBA Brownian-motion hypothesis test helper

This repo now includes `nba_brownian_analysis.py`, a CLI script that pulls a player's NBA shot-location coordinates across multiple seasons and checks a Brownian-style signature using mean squared displacement (MSD) vs. lag.

### Install

```bash
pip install nba_api pandas numpy
```

### Example

```bash
python3 nba_brownian_analysis.py "Stephen Curry" --start-year 2015 --end-year 2023 --max-lag 80 --out-csv curry_msd.csv
```

### What it does

- Pulls shot locations (`LOC_X`, `LOC_Y`) from NBA Stats for each requested season.
- Orders shots by game date/event order.
- Computes MSD for multiple lags.
- Fits a linear model (`msd = slope * lag + intercept`) and reports `R^2`.

### Important caveat

This is **not** true optical/player-tracking trajectory data. It uses discrete shot-event positions, which are useful as a first-pass scavenging hypothesis test but are less direct than continuous tracking coordinates.

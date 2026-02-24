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

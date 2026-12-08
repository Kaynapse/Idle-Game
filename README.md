# Idle RPG (working title)

A tap-free idle RPG: your hero fights on his own in a box arena, grows from how he fights (mastery and mutations), and keeps progressing while you're away.

Current build: **v0.4.94** (Warrior-only prototype).

## Run it

Open `index.html` in any browser. No install or build step.

Tests: `pip install playwright`, `python -m playwright install chromium` once, then `python tests/run_tests.py`.

Progress saves in the browser. Cloud save across devices works only when the game runs inside Claude (the published artifact).

## Project layout

| Path | What lives there |
| --- | --- |
| `index.html` | Page layout only. Loads the CSS and the scripts in order. |
| `css/style.css` | All styles. |
| `js/config.js` | **Tuning numbers and content data**: formulas, rarities, weapons, training, extra stats, mutations. Balance changes go here. |
| `js/audio.js` | Sound: `play(name)` for every game sound, built from the `SOUNDS` table in config.js (synth recipes now, audio files later). |
| `js/save.js` | Saving and loading: the only code that touches storage (device and cloud). |
| `js/state.js` | The saved game state, new games, save migrations, hero stats. |
| `js/combat.js` | Stages, enemy spawning, targeting, combat, mutation effects, death and stage clears. |
| `js/progression.js` | XP, mastery, item drops, offline progress. |
| `js/render.js` | Drawing the arena. |
| `js/ui.js` | HUD, Hero / Mastery / Gear panels, item comparison, toasts, modals. |
| `js/help.js` | In-game help text (the "?" button). |
| `js/input.js` | Buttons and taps. |
| `js/main.js` | Game loop and boot. Loaded last. |
| `tests/run_tests.py` | Browser tests (Python + Playwright). Run before every commit. |
| `tools/` | Balance scripts (Python): `boss_bot.py` plays the game headless and reports boss fights, pacing and gold; `balance_sim.py` simulates pacing. `data_reference.py` writes `docs/DATA.md`. |
| `docs/DATA.md` | Game Data Reference: every tuning number and formula, generated from `config.js`. Don't edit by hand. |
| `CHANGELOG.md` | Every published change, newest first. |
| `CLAUDE.md` | Working rules for Claude Code. |

The scripts are plain (non-module) JavaScript loaded in the order listed in `index.html`. They share one global scope, so a file may use anything defined in an earlier file, and any function at run time. Keep that order when adding files.

## Rules of thumb

- **New content is data first.** A new mutation, extra stat or (later) enemy type should be a new entry in `config.js`, not new engine code, wherever possible.
- **All saving goes through `save.js`.** Nothing else touches `localStorage` or the cloud.
- **Changing the save format needs a migration** in `withDefaults()` in `state.js` (bump `v` in `newState()`), so existing players keep their progress.
- **Offline progress is computed from timestamps**, never from a running timer.

## Versions

- Fixes, tuning and small additions bump the last digit (v0.3 → v0.3.1).
- A new major system bumps the middle digit (v0.3.x → v0.4).
- A digit never rolls over on its own: after .9 the last number keeps counting without an extra dot (v0.4.9.9 → v0.4.91 → v0.4.92 …) until Martin decides on the next increment (e.g. v0.5.0). No new dot levels.
- One commit per patch; each release is tagged (`v0.3.9.1`).

## Docs

The changelog is `CHANGELOG.md` and the Game Data Reference is [`docs/DATA.md`](docs/DATA.md) (generated), both in this repo. Design, roadmap and research live in Claude Docs:

- Roadmap: https://claude.ai/artifact/D7rHYpZzCKn7DKwNpdPs8Q
- Design doc: https://claude.ai/artifact/9oW5UQXUHTkJFijC3nrMmG
- Player Research & Plan: https://claude.ai/artifact/2FZS2npmtcE7D8HiC4EMW9
- Play the latest build: https://claude.ai/artifact/RBkcYBcsG759dFhVHh9aqz

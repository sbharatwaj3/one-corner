# One Corner — campaign and weekly calendar

- `src/daily.js` keeps the original corners for days 1-364 (frozen in `tests/fixtures/days-2026.json`). From day 365 it rebuilds solved corners from `src/checked.js`, one list per weekday. Never reorder a list: a date must keep its corner.
- `scripts/find-corners.mjs <weekday 0-6> <count> <first seed>` finds more rows and sets each gold cutoff. A simulated player with 50 ms of timing error wins gold on about 29% of tries on a Monday and 15% on a Sunday.
- `src/campaign.js` holds the 18 rounds and the stars each needs. Rounds 13-18 link three corners; `scripts/find-linked.mjs` solves them.
- A linked run is a chain of ordinary corners (`chain` in `src/simulation.js`). Each leg has its own coordinates and a `place` on the shared map; `handover` moves the car from one to the next. A run is 9 input ticks.
- Corners from `buildTrack` use the `sharp` car: stronger throttle, more drag off the gas, a higher top speed. The lesson and dailies before #365 keep the old one.
- `rules` in `src/records.js` marks results. Raise it when times stop being comparable: old stars stay, old times go. Best runs live in `one-corner.campaign`.
- `src/simulation.js` adds wet, bumps, tall curbs, narrow road and a second bend, all optional per track. The three controls and the original single-bend physics are unchanged.
- `src/reference.js` measures medals from the best clean line (`reference.best`). The line that places the cues (`reference.inputs`) sits 70% of the way from the safest line to it.
- `src/arrows.js` moves the highlight by position on screen.
- A failure anywhere returns to the title (`rescue`), and the next frame is requested before the current one is drawn, so one error cannot stop the game.

# One Corner — stage 7 (Launch and polish)

- Node 22+ runs `node src/main.js` and opens the default browser. Add `--no-open` to print the address and serve without opening any window. Both modes serve http://127.0.0.1:5187/ on Windows. Relaunch detects `X-One-Corner: 1` and reuses the same address without starting a duplicate server; an unrelated listener there triggers a temporary local port.
- Cross-shell launchers live in `bin/onecorner.cmd` (CRLF, Command Prompt & PowerShell without execution-policy issues) and `bin/onecorner` (LF, Git Bash/MSYS/Cygwin/macOS/Linux with `cygpath -w`). Both resolve `src/main.js` relative to their own directory and forward arguments.
- `scripts/install-windows.ps1` adds `bin/` to HKCU `Environment\Path` using `DoNotExpandEnvironmentNames` to preserve existing entries verbatim, avoids duplicates, broadcasts `WM_SETTINGCHANGE`, and supports `-DryRun` and `-Uninstall`.
- `README.md` documents requirements, quick start, Windows launcher installation/uninstallation, controls, 120 Hz scoring/physics, daily reset behavior, storage keys and limitations, testing, troubleshooting, scope omissions, verification status, and model contributions.
- `bin/.gitattributes` enforces CRLF for `*.cmd`/`*.bat` and LF for `onecorner`, overriding the shared root default of LF without changing the root file.
- Visual audit rendered 28+ screens across both 320x180 landscape and 180x320 portrait layouts (menus, help, lesson cues, previews left/right, countdown, race, settled Gold/DNF/exhausted results, share fallback, pause, midnight-ready daily best, stats, settings, reset confirm, loading, NO SAVES). Zero control overlaps, zero out-of-bounds controls, and <=8 colors verified.
- Stage 7 polish: lesson touch pad now reads `RELEASE` (instead of `BRAKING`) while paused at `RELEASE NOW`; `src/game.js` arrow navigation cleanly wraps to first/last enabled button when focus is outside enabled controls; `src/main.js` prints `error.code || error.message` on startup errors.
- Scaling verified numerically for `360x640` (exact 2x/4x/6x whole physical pixels) and `1366x768` (exact 4x/5x/6x/8x whole physical pixels).
- Core architecture unchanged: `simulation.js` runs independently at 120 Hz with 15 s cap; `reference.js` finds achievable clean lines with 1 m tyre clearance and >=0.5 s powered exit; Gold/Silver/Bronze allow +0.15/+0.35/+0.90 s; `daily.js` seeds v1 by local calendar day from Jan 1, 2026; `records.js` handles per-day JSON slots, DST-safe streaks, 21-day calendar, settings, reset confirmation (Cancel aligned with Reset Data), and corrupt/unavailable storage warnings.
- `tests/launch.test.js` adds Stage 7 checks for serving every `src/` asset with UTF-8 and `X-One-Corner: 1`, rejecting traversal, launcher script integrity/line endings, full fresh-player walkthrough returning to exhausted daily with saved records, and 360x640 / 1366x768 integer scaling.
- `tests/play.js` passes end-to-end with virtual clock, keyboard, pointer, clipboard, reload, and async worker simulation.
- Unverified in this restricted environment: running `scripts/install-windows.ps1` against the real Windows user `PATH` registry, launching `onecorner` from fresh Command Prompt/PowerShell/Git Bash sessions, real browser rendering, physical phone touch, audio listening, macOS, Linux, git commits, and pushing to GitHub (git and network access are prohibited).
- Model contributions: stages 1–5 by GPT (architecture, driving feel, artwork, font, audio, flow). Stage 6 started by interrupted engineer; audited, tightened, visually inspected, and verified by Gemini Helium (High). Stage 7 visual audit, polish, launchers, Windows PATH installer script, README, and launch tests by Gemini Helium (High).

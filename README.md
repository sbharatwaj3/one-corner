# One Corner

One Corner is a small, offline-capable pixel-art racing game built with plain HTML, CSS, and JavaScript. Master a single bend with three timed actions: brake, turn in, and throttle. Race a new daily corner up to three times a day, compare your racing line against a simulated perfect line, and practice as often as you like.

There are no npm packages and no build step.

## Requirements

- **Node.js 22 or later**
- Any modern desktop or mobile browser (for playing)

## Quick Start

From the project folder:

```sh
node src/main.js
```

This starts a tiny local HTTP server at `http://127.0.0.1:5187/`, prints the address, and opens your default browser.

For automated or headless use (prints the address and serves without opening a browser or window):

```sh
node src/main.js --no-open
```

Launching One Corner a second time while it is already running detects the active server (via the `X-One-Corner: 1` header), prints the same `http://127.0.0.1:5187/` address so saved progress stays on the same origin, and exits without starting a duplicate conflicting server. If another unrelated program already occupies port `5187`, One Corner automatically falls back to an available temporary local port.

## Windows `onecorner` Launcher & Installation

One Corner includes cross-shell launchers in `bin/`:

- `bin/onecorner.cmd` — for **Command Prompt** and **PowerShell** (works even when PowerShell execution policy is `Restricted`).
- `bin/onecorner` — for **Git Bash**, MSYS2, Cygwin, macOS, and Linux. Uses `cygpath -w` when available so Windows `node.exe` receives a native Windows path even when the folder path contains spaces.

Both launchers resolve `src/main.js` relative to their own installed directory, so they work from any unrelated working directory.

### Add `bin/` to your Windows user PATH

Run the included PowerShell installer from the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1
```

Preview changes without modifying your registry:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1 -DryRun
```

Remove the entry later:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1 -Uninstall
```

The installer reads and updates `HKCU:\Environment` using `DoNotExpandEnvironmentNames`, preserving all existing user `PATH` entries verbatim (including `%USERPROFILE%` and other `REG_EXPAND_SZ` values) and avoiding duplicate entries. It broadcasts `WM_SETTINGCHANGE` so **newly opened** Command Prompt, PowerShell, and Git Bash windows recognize `onecorner`.

To verify in a fresh terminal opened in an unrelated directory (for example `C:\`):

```text
onecorner
```

You can also pass flags through the launcher, such as `onecorner --no-open`.

### Manual PATH setup

If you prefer not to run the script, add the full path to this repository's `bin` folder (for example `C:\path\to\one-corner\bin`) to your user **Path** variable in Windows Environment Variables, then open a new terminal.

## Controls

Every screen shares the same navigation, focus, and back routing. The `?` button in the top-right corner opens contextual help for the current screen.

### Menus & overlays

- **Move focus:** Arrow keys (`Up`/`Down`/`Left`/`Right`) or `Tab`
- **Select / confirm:** `Space`, `Enter`, or click/tap
- **Back / close overlay / pause:** `Escape` (or the `?` / Pause control)
- **Contextual help:** `?` key or the top-right `?` button
- **Practice result return to map:** `Escape` or swipe right across the track canvas

### Driving & guided lesson

1. **Brake:** Hold `Space` (or `Enter`, or press and hold the screen/pad) at the first `NOW` cue.
2. **Turn in:** Release to start steering into the apex.
3. **Throttle:** Tap once after the apex to power out through the finish.

Steering assistance guides the car toward the apex and exit while grip, speed, and weight transfer decide the actual line. Braking too late causes genuine understeer; leaving the asphalt costs time and grip.

- **Lesson:** First-time Practice opens on Pine Pass, slows the final 0.2 s before each cue to one-sixth speed, and pauses at `HOLD NOW`, `RELEASE NOW`, and `TAP NOW`. Returning players go straight to random free practice; **How to Play** includes **Replay Lesson**.
- **Pause:** `Escape`, `Pause` key, the pause icon, or losing tab/window focus pauses the run and silences audio immediately.
- **Screen change safety:** A fresh press is required after changing screens.

## Scoring & Physics

- **Independent simulation:** Runs at a fixed **120 steps per second** (`120 Hz`), completely decoupled from drawing, audio, menus, and storage. Display refresh rates (30/60/120 Hz) do not affect outcomes.
- **Bounded runs:** Every run resolves within **15 seconds** (finish, ran wide, cut inside, stopped, or time up).
- **Reference line:** For every generated corner, One Corner searches input timings through the same simulation to find a fast, clean line with 1 m of tyre clearance and at least 0.5 s of powered exit.
- **Medals** (elapsed time gap over the reference line; requires a clean on-road finish and at least **0.5 s** on the throttle):
  - **Gold:** `<= +0.15 s`
  - **Silver:** `<= +0.35 s`
  - **Bronze:** `<= +0.90 s`
  - **No medal:** slower than Bronze, any off-road time, under 0.5 s on the gas, or DNF.
- **Result screen:** Shows your amber line over the green reference line, rolling exit speed, elapsed time, gap, distinct medal silhouette stamp, one actionable timing tip, and three buttons: **Try again**, **Menu**, and **Share** (clipboard copy with selectable text fallback).

## Visual Presentation

- Fixed **320 × 180** landscape and **180 × 320** portrait pixel canvases.
- Nearest-neighbor scaling using whole physical-pixel multiples wherever the display permits:
  - At `360 × 640`: exact `2×` (`1x` DPR), `4×` (`2x` DPR), or `6×` (`3x` DPR) — fills edge to edge.
  - At `1366 × 768`: exact `4×` (`1x` DPR), `5×` (`1.25x` DPR), `6×` (`1.5x` DPR), or `8×` (`2x` DPR) — `1280 × 720` CSS pixels centered.
- One locally drawn monospace bitmap font and exactly **8 colors** (ink, tar, white, mint, gold, red, pine, grass). No external assets, no blur, and no glow.
- All sound effects (engine, exhaust, brakes, tyre squeal, curb rumble, gravel, finish, and medal stamp) are synthesized in code using Web Audio.

## Daily Challenge & Reset Behavior

- Corners are numbered starting at **#1 on January 1, 2026** using your **local calendar date** (with deterministic generation `v1`).
- Entering **Daily Corner** locks that day's corner number so midnight cannot move an active run.
- Each daily corner allows **3 tries**. A try is spent immediately at **GO** (including restarts from Pause) and persisted right away. Pausing before GO or opening help never spends a try.
- After 3 tries, the **Daily Best** screen displays your best finish (best medal, then fastest time), a countdown to the next **local midnight** (DST-safe on 23- and 25-hour days), and a button to Practice.
- **Stats** counts each daily date once using its best completed finish, records highest exit speed per day and overall, tracks a consecutive-day streak (yesterday's streak stays alive until local midnight; a full missed day or DNF-only day breaks it), and renders a 21-day calendar (mint = done, tar = missed, gold border = today).
- **Practice** and **Lesson** runs never spend daily tries or affect daily records.

## Local Storage & Privacy

All progress stays on your device in `localStorage` on the server origin (`http://127.0.0.1:5187/`):

- `one-corner.daily.<number>` — daily attempt slots (`null` for spent starts or result objects)
- `one-corner.days` — optional day index when `Storage.key()` is unavailable
- `one-corner.lesson` — `'done'` once the guided lesson is completed
- `one-corner.settings` — `{ sound, reduced }` preferences (defaults respect `prefers-reduced-motion: reduce`)
- `one-corner.probe` — temporary write test, removed immediately

**Limitations:**

- Simultaneous writes across multiple open browser tabs are not atomic.
- Clearing browser site data or running in a private/restricted window clears or blocks saved progress.
- If storage is unavailable, read-only, or contains damaged entries, One Corner keeps working in memory, salvages valid records where possible, and displays clear `NO SAVES`, `NO SAVES AFTER RELOAD`, `SAVE ERROR`, or `DAMAGED SAVES IGNORED` warnings.
- **Settings → Reset Data** requires confirmation. **Cancel** is primary, receives initial focus, and aligns directly with the Reset Data button so an accidental double-tap stays safe.

## Testing

Run the full dependency-free test suite (`node:test`):

```sh
npm test
```

Or directly:

```sh
node --test tests/**/*.test.js
```

Run the end-to-end virtual-clock browser playthrough:

```sh
node tests/play.js
```

## Troubleshooting

- **`onecorner` is not recognized:** Open a *new* terminal after running `scripts/install-windows.ps1`. Confirm Node.js 22+ is installed (`node -v`).
- **Port `5187` is used by another app:** One Corner detects that the existing listener is not One Corner and automatically binds a temporary local port, printing the new URL. Progress saved under `http://127.0.0.1:5187/` remains safe on the default origin once port `5187` is free again.
- **Browser does not open automatically:** Copy the printed URL (for example `http://127.0.0.1:5187/`) into your browser manually.
- **Clipboard copy fails on Share:** One Corner automatically opens a selectable text box containing the result string so you can copy it manually.
- **No sound:** Check **Settings → Sound**, confirm your system volume is unmuted, and remember browsers unlock audio only after a user gesture (click, tap, or key press).
- **Progress did not save:** Check whether the title screen shows `NO SAVES` or `SAVE ERROR`. Verify you are returning to the same browser and address (`http://127.0.0.1:5187/`), and that site storage is not blocked.
- **Display looks small or letterboxed:** One Corner prefers whole physical-pixel multiples so pixels remain razor-sharp rather than unevenly stretched.

## Scope & Omissions

By design, One Corner omits accounts, online competition/leaderboards, cloud sync, manual steering, car upgrades, full circuits, playable daily archives, music, downloaded assets, blur, and glow.

## Verification Status & Model Contributions

### Verified in this environment

- Full dependency-free test suite (`node --test tests/**/*.test.js`) and `node tests/play.js` end-to-end playthrough.
- Automated `node src/main.js --no-open` launch check (prints working local address, opens no browser window, reuses an existing instance cleanly).
- Visual pixel-level frame inspection across menus, help, guided lesson cues, previews (left and right corners), countdown, racing, settled results (Gold, DNF, exhausted daily), share fallback, pause, daily best/midnight-ready, stats (populated and empty), settings, reset confirmation, and `NO SAVES` warning in both `320 × 180` landscape and `180 × 320` portrait layouts.
- Exact physical-pixel integer scaling math checked for `360 × 640` and `1366 × 768` viewports.

### Not verified in this restricted environment

- Writing to the actual Windows user `PATH` registry key via `scripts/install-windows.ps1`.
- Typing `onecorner` in newly opened Command Prompt, PowerShell, and Git Bash terminals outside the sandbox.
- Interactive rendering inside real desktop/mobile browsers (Chrome, Edge, Firefox, Safari), physical phone touch feel, real speaker audio listening, macOS, and Linux.
- Git commit history verification and pushing to the remote `one-corner` GitHub repository (git and external network access were prohibited in this build environment).

### Model Contributions

- **Stages 1–5:** GPT (architecture, driving simulation, physics feel, reference search, visual design, pixel artwork, bitmap font, sound synthesis, menus, daily challenge, and guided practice).
- **Stage 6:** Started by an interrupted engineer; audited, tightened (`validResult` medal guard and Stats announcement punctuation), visually inspected, and verified with tests by Gemini Helium (High).
- **Stage 7:** Cross-layout visual audit, lesson pad `RELEASE` clarity polish, keyboard arrow-wrap polish, `src/main.js` error fallback, cross-shell launcher scripts (`bin/onecorner.cmd`, `bin/onecorner`), Windows `PATH` installer script (`scripts/install-windows.ps1`), `README.md`, and Stage 7 launch/walkthrough verification tests by Gemini Helium (High).

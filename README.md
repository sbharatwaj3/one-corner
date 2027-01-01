# One Corner

One Corner is a pixel-art racing game built with plain HTML, CSS, and JavaScript. Brake, turn in and hit the throttle to beat the clock. Win up to 54 stars across 18 campaign rounds, take on a daily corner that gets harder from Monday to Sunday, and practice as often as you like.

Local play requires no npm packages or build step. See the [release audit](reports/One-Corner-Release-Audit.md) for test coverage and the [polish report](POLISH.md) for the latest changes.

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

## Publish to a static web host

Run `npm run build` (or `npm.cmd run build` in PowerShell). Publish the **contents of `dist/one-corner/`** together at a stable HTTPS address. The directory includes the browser modules, worker, HTML and CSS. It works at a domain root or a subdirectory with a trailing slash. Serve JavaScript files with a JavaScript MIME type and allow same-origin module workers. Use cache revalidation for updates because the filenames stay the same.

The Node launcher is for local play. Players on a hosted site only need a browser. Saves belong to the browser profile and origin. A new domain or port starts with separate progress. Share copies text, with a manual copy option if clipboard access fails.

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
- **On a trackpad:** `Space` is easiest. If holding is awkward, turn on **Tap controls** in Settings: one tap brakes, the next turns, the next is gas
- **Back / close overlay / pause:** `Escape` (or the `?` / Pause control)
- **Contextual help:** `?` key or the top-right `?` button
- **Retry:** `R` on a result, or during a campaign or practice run
- **Leave a run:** `Escape` pauses, `Escape` again leaves. `Enter` resumes.
- **Practice result return to map:** `Escape` or swipe right across the track canvas

The green highlight follows the arrow keys and the mouse.

### Driving & guided lesson

1. **Brake:** Hold `Space` (or `Enter`, or press and hold the screen/pad) at the first `NOW` cue, or as the nose reaches the red line painted across the road.
2. **Turn in:** Release to start steering into the apex.
3. **Throttle:** Tap once after the apex to power out through the finish.

Steering assistance guides the car toward the apex and exit while grip, speed, and weight transfer decide the actual line. Braking too late causes genuine understeer; leaving the asphalt costs time and grip.

- **Lesson:** First-time Practice and Campaign open on Pine Pass. The first Daily preview also offers a free lesson that returns you to Daily. The lesson slows the final 0.2 s before each cue to one-sixth speed and pauses at `HOLD NOW`, `RELEASE NOW`, and `TAP NOW`. Finish it or skip it for this visit to enter the modes directly. **How to Play** includes **Replay Lesson**.
- **Pause:** `Escape`, `Pause` key, the pause icon, or losing tab/window focus pauses the run and silences audio immediately.
- **Too early:** The car ignores a press more than a second before the braking point. Release and press again at the cue. Each daily start still costs one try at GO.
- **Screen change safety:** A fresh press is required after changing screens.

## Scoring & Physics

- **Independent simulation:** Runs at a fixed **120 steps per second** (`120 Hz`), completely decoupled from drawing, audio, menus, and storage. Display refresh rates (30/60/120 Hz) do not affect outcomes.
- **Bounded runs:** Every single-corner run resolves within **15 seconds**, and a linked run within **45** (finish, ran wide, cut inside, stopped, or time up). A run that can no longer finish ends early.
- **Perfect line:** For every corner, One Corner searches input timings through the same simulation to find the fastest clean line. Medals are measured from it.
- **Medals** (seconds behind the perfect line, compared to the hundredth):
  - **Perfect:** `0.01`, clean
  - **Gold:** `0.20`, clean. On the daily it tightens through the week, down to about `0.04`.
  - **Silver:** `0.40`
  - **Bronze:** `0.95`
  - A run of three linked corners allows more: Perfect `0.10`, Gold `0.17` to `0.26`, Silver `1.00`, Bronze `3.00`.
  - The cues sit close to the perfect line but not on it, so precise timing earns Perfect far more often than luck does.
  - A short slide off the road (up to 0.6 s) costs the gold, not the run.
- **Result screen:** Your amber line over the perfect line, exit speed and time to the hundredth, the gap, the distance to the next medal, one timing tip with an amount, and Try Again, Menu or Next, and Share.

## Visual Presentation

- Drawn in whole pixels at the largest scale that fits a **320 × 180** landscape or **180 × 320** portrait page, then extended until the scenery reaches every edge of the window.
- Nearest-neighbor scaling using whole physical-pixel multiples wherever the display permits:
- One locally drawn monospace bitmap font and exactly **8 colors** (ink, tar, white, mint, gold, red, pine, grass). No external assets, no blur, and no glow.
- All sound effects (engine, exhaust, brakes, tyre squeal, curb rumble, gravel, finish, and medal stamp) are synthesized in code using Web Audio.

## Daily Challenge & Reset Behavior

- Corners are numbered starting at **#1 on January 1, 2026** using your **local calendar date**. The same date always gives the same corner.
- Days up to **#364** (December 30, 2026) keep their original corners. From **#365** each weekday has its own challenge:

  | Day | Shape | Catches | Help |
  | --- | --- | --- | --- |
  | Monday | One bend | Curb | Full countdown |
  | Tuesday | One bend | Bumps | Full countdown |
  | Wednesday | One bend | Wet, curb | No NOW cue |
  | Thursday | S-bend |  | No NOW cue |
  | Friday | Double | Curb | No NOW cue |
  | Saturday | Chicane | Curb, narrow | Red braking line only |
  | Sunday | S-bend | Wet, curb, bumps | Red braking line only |
- Each weekday has at least 58 solved corners in `src/checked.js`, so the calendar starts to repeat after about 13 months. Add rows with `scripts/find-corners.mjs`.
- Entering **Daily Corner** locks that day's corner number so midnight cannot move an active run.
- Each daily corner allows **3 tries**. A try is spent immediately at **GO** (including restarts from Pause) and persisted right away. Pausing before GO or opening help never spends a try.
- After 3 tries, the **Daily Best** screen displays your best finish (best medal, then fastest time), a countdown to the next **local midnight** (DST-safe on 23- and 25-hour days), and a button to Practice. **Share Best** copies that finish even after a reload.
- **Stats** counts each daily date once using its best completed finish, records highest exit speed per day and overall, tracks a streak (one missed day per Monday-to-Sunday week is forgiven; a second one resets it), and renders a 21-day calendar (mint = done, tar = missed, gold border = today).
- **Practice** and **Lesson** runs never spend daily tries or affect daily records.

## Campaign

Eighteen rounds on two pages, unlimited tries. Bronze, silver and gold give 1, 2 and 3 stars, and stars open later rounds. The countdown fades as you go: rounds 1-4 show the NOW cue, 5-8 only the bar, 9-12 only the red braking line. Two tries in a row without a medal bring the next timing aid back for the third. Every catch the daily uses is taught here first. In the campaign, practice and the daily, a ghost of your best run drives with you.

The catches keep the same three controls:

- **Curb** (black and gold): cutting across it throws the car wide.
- **Bumps:** weaker brakes while you cross them.
- **Wet:** less grip everywhere.
- **Narrow:** less road to use.
- **S-bend, chicane, double:** two corners driven with one brake, one turn-in and one tap of gas.

Rounds 13 to 18 link **three corners in one run** of about 30 seconds. You brake, turn in and tap for gas once per corner, and your speed, position and angle carry into the next one. The cues follow the speed you arrive with. A green line ends each corner and shows what it cost you, and the result names the corner that cost the most.

Stars you already earned stay yours when the rules change; the first new finish in a round replaces the old time.

## Local Storage & Privacy

All progress stays in `localStorage` for the current browser and site. The default local address is `http://127.0.0.1:5187/`.

- `one-corner.daily.<number>` — daily attempt slots (`null` for spent starts or result objects)
- `one-corner.days` — optional day index when `Storage.key()` is unavailable
- `one-corner.lesson` — `'done'` once the guided lesson is completed
- `one-corner.campaign` — best run for each campaign round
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

## Scope & Omissions

By design, One Corner omits accounts, online competition/leaderboards, cloud sync, manual steering, car upgrades, full circuits, playable daily archives, music, downloaded assets, blur, and glow.

## Verification Status & Model Contributions

### Verified

- `npm test` and the `node tests/play.js` playthrough.
- Played in Chrome as a new player: lesson, campaign, and all seven weekday dailies with three tries each, at sizes from `390 × 844` (touch) to `3440 × 1440`.

### Not verified

- Firefox, Safari, physical phones, and macOS or Linux.
- The difficulty was tuned with simulated players. Real results may differ, most of all at the weekend, where the countdown help is gone.

### Model Contributions

- **Stages 1–5:** GPT (architecture, driving simulation, physics feel, reference search, visual design, pixel artwork, bitmap font, sound synthesis, menus, daily challenge, and guided practice).
- **Stage 6:** Started by an interrupted engineer; audited, tightened (`validResult` medal guard and Stats announcement punctuation), visually inspected, and verified with tests by Gemini Helium (High).
- **Stage 7:** Cross-layout visual audit, lesson pad `RELEASE` clarity polish, keyboard arrow-wrap polish, `src/main.js` error fallback, cross-shell launcher scripts (`bin/onecorner.cmd`, `bin/onecorner`), Windows `PATH` installer script (`scripts/install-windows.ps1`), `README.md`, and Stage 7 launch/walkthrough verification tests by Gemini Helium (High).

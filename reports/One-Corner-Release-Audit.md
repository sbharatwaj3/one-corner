# One Corner · Release audit

**30 December 2026 · Windows · Node 24.19.0 · Chrome 159 and Edge 159**

**Recommendation — ready for a public single-player beta.** I found no remaining blocker in the desktop Chromium flows tested. Players can learn for free, finish a run, understand a miss, retry, complete the campaign, share a result and return with their progress intact. The most valuable remaining check is a first-time player on a physical phone, particularly on a weekend challenge without the timing bar.

The [web package](../dist/One-Corner-Web.zip) is built locally. No public deployment was made. The release retains the original eight-color artwork, 120 Hz physics, medal thresholds, daily schedule and existing save keys.

![Updated title at 1366 by 768](screenshots/desktop.png)

## What changed

| Finding | Fix and verification |
| --- | --- |
| Random ink marks looked like holes in the title road. Some continued through the red and white paint. The car sat too low on near-square windows. | Removed scattered asphalt marks and stray strokes, drew the curb in continuous strips and aligned the horizon with the menu. Preserved the car shadow, trees, road boundaries and dark menu panel. Inspected [wide](screenshots/menu1280.png), [near-square](screenshots/menu800.png) and [portrait](screenshots/menu390.png) renders. Added pixel checks for the road and exposed curb. |
| Daily was the first choice, yet a newcomer could spend a limited attempt without finding the lesson or knowing the input. | The title shows remaining attempts and marks Practice with LEARN. The [first daily preview](screenshots/daily.png) offers a free lesson and explains that GO spends one try. Both skipping and completing the lesson return to the preview with all tries intact. |
| Help could recommend a NOW cue that the current track never shows, or suggest the mid-run retry shortcut during Daily. | Preview, countdown, driving help and advice now reflect the available cues and retry rules. Wrapped long portrait hazard labels. See [bar-only](screenshots/round7.png) and [boards-only](screenshots/round18.png) examples. |
| Starting the game solved the same lesson every time. Generating a practice map could block the interface. | Replayed the fixed lesson inputs and verified every output against the full search. Moved practice generation into a worker, added a five-second fallback and guarded against late work replacing another mode. Tested changing practice tracks and leaving a pending preview. |
| A previous race ghost could appear in a lesson. A late touch could hit an immediately displayed result button with reduced motion. The campaign announcement could omit the focused round. | Cleared the ghost on lesson entry, applied the existing brief result guard to pointer clicks and refreshed the announcement after moving focus. The lesson and restored campaign selection were checked in browsers. |
| A third miss could leave a player with an earlier Gold finish and no way to share that best after reloading. | Added Share Best to the [daily summary](screenshots/complete.png). Tested the copied text with a clipboard stand-in and forced denial to check the [selectable fallback](screenshots/copy.png), including return to the summary. |
| Finishing the last round or earning every star lacked a distinct payoff. Corrupt retained medals or nonexistent rounds could distort stars. | Added final-round and all-star messages and validated saved round numbers and retained medals. Edge completed 18 rounds, showed [all 54 stars](screenshots/final.png) and retained them after reload. |
| The README still advertised 12 rounds. The project lacked a browser-only publishing package. | Corrected the guide, added a tab icon, startup fallback, page description and a dependency-free build. Served the packaged game under a nested path and compared every archive entry against its source. |

## First-time player assessment

**The strongest moment is the retry.** In a real-time Chrome run, round one took 9.17 seconds. The [result](screenshots/realtime.png) showed an ideal time of 9.12, a gap of 0.05, a 0.02 improvement needed for Perfect and a specific suggestion to accelerate 0.07 seconds sooner. It also offered the next round. A player can pursue either mastery or progression immediately.

**The hardest transition is losing the timing aids.** The [lesson](screenshots/learn.png) waits for the player. The first campaign rounds introduce hazards one at a time. A weekend newcomer can still encounter boards-only driving on the first daily. The lesson and updated help are useful here, but scripted inputs cannot establish whether people read the boards in time. Test this transition before changing physics or medal targets.

| Benchmark | Where One Corner stands |
| --- | --- |
| [Crillion](https://www.c64-wiki.com/wiki/Crillion) uses simple controls and escalating stages. | The three actions on one button are easy to describe. The switch to [three linked corners](screenshots/round13.png) adds a genuine final challenge. There is enough progression for a focused arcade game. |
| [Wonderhop](https://wonderhop.io/press) emphasizes a shared daily browser ritual. | Three tries, a shareable best, a [streak calendar](screenshots/stats.png) and tomorrow's challenge make a credible return loop. One Corner uses local midnight, so friends in different time zones should compare the daily number. |
| [Bonk.io](https://bonk.io/) offers quick play and live competition. | One Corner has quick entry, immediate retries and personal ghosts. Its competitive appeal comes from comparing times. Players seeking live opponents, room codes or shared maps will have a different expectation. |

I interpreted Crillion as the color-block arcade game. If the intended reference was the daily trivia game [Krillion](https://www.techradar.com/phones/krillion-has-taken-the-internet-by-storm-i-spoke-to-gamers-and-publishers-about-what-the-browser-based-trivia-phenomenon-could-mean-for-the-future-of-mobile-gaming-i-play-it-every-day-when-i-wake-up), its low-friction entry and shareable daily score are also relevant. The comparison uses published descriptions and the One Corner walkthrough. It is a design assessment, with no comparative player study.

## Verification record

| Check | Outcome |
| --- | --- |
| Baseline and final suites | 72 tests passed before changes. [All 79 final tests](automated-tests.txt) passed, with zero failures or skips. Seven new tests cover the changes, plus an ending assertion in the existing campaign walkthrough. |
| [Virtual-clock playthrough](playthrough.txt) | Passed. Covered keyboard and pointer input, help, interruptions, early input, countdown, retry, swipe, sharing, storage, worker response and reload. |
| Chrome with an isolated profile | Emulated touch completed the lesson. Keyboard input completed daily #364 in 10.15 seconds at 107.53 km/h, earning [Gold](screenshots/result.png). Two subsequent misses preserved it. Verified attempts, summary, sharing, Practice, switches, cancel, reset and reload. A separate real-time keyboard run completed the lesson and earned Gold on round one. |
| Edge with an isolated profile | Scripted cue timings completed all 18 rounds, including nine inputs per linked round. Reload confirmed 54/54. Skipping the lesson only suppresses it for that visit. Completing it persists across reloads. |
| Daily and scoring coverage | The suite verifies 364 original dates, weekday difficulty, midnight, daylight-saving transitions, ghost replay, medal boundaries, frame-rate independence and damaged or unavailable saves. An additional pass replayed all 418 weekly entries. Every cue line earned Gold or Perfect and every ideal line earned Perfect. |
| Layout | Inspected menu renders at 960×540, 1280×540, 1366×768, 800×790, 600×650 and 390×844. Also inspected campaign at 360×640 and the [daily summary at double pixel density](screenshots/phoneBest.png). Tests check button bounds, keyboard reachability and the visibility of the racing line. |
| Web package | Served locally at `/games/one-corner/`. The ZIP contains 20 browser files, 179,096 bytes uncompressed and 68,779 bytes zipped. Each entry matched the corresponding source file by hash. No launcher, test fixture, report or Node server is in the ZIP. |

## Remaining release checks

1. **Before broad mobile promotion**, try Safari on an iPhone, Chrome on an Android phone and desktop Firefox. Check thumb reach, sustained press and release, rotation, display cutouts, interruption during braking, audio unlock and manual copy. Chrome and Edge share Chromium. Emulated touch and automated sound-state checks cannot establish physical feel or listening quality.
2. **Before announcing a public URL**, smoke-test the actual HTTPS site in a clean profile. Check module and worker loading, reload, clipboard permissions, audio and save persistence. The audit ran against local HTTP. A public host and its caching rules were outside the test.
3. **For accessibility and difficulty**, observe new players through a guided run, a miss and a boards-only run. Ask them when a try is spent and what they would change after a miss. Test a screen reader and the reduced-motion setting on a linked run. Linked tracks still scroll. Timing and track position remain visual.
4. **For ongoing operation**, keep the hosting origin stable. Saves are local to the device, profile and origin. Clearing site data loses progress, simultaneous tabs can race on writes, and the local clock determines the challenge. This supports casual score sharing. Verified global rankings would need separate infrastructure. The weekday pools repeat after 58–60 weeks.

## Reproduce or publish

From the repository root on Windows, run `npm.cmd test`, `node tests/play.js` and `npm.cmd run build`. Use `node src/main.js` for local play. Publish the contents of `dist/one-corner/` on a static HTTPS host or use the supplied ZIP. The build command refreshes the folder. Recreate the ZIP after any later code changes. See the [publishing instructions](../README.md#publish-to-a-static-web-host).

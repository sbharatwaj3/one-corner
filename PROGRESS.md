# One Corner — stage 1

- Pine Pass is playable offline on a local server. Node 22+ runs `node src/main.js` and opens the default browser. Add `--no-open` for unattended use. The address is http://127.0.0.1:5187/.
- Start with Space or the green button. Hold, release, then tap at the three NOW cues. During a run any part of the track accepts pointer input. Escape pauses, focus loss pauses automatically, and ? explains the controls.
- Results show exit speed, elapsed time, the gap, a timing tip, and amber and mint paths. Retry immediately. The first corner has unlimited attempts.
- Physics is independent of rendering. Run advances a 120 Hz clock for both frames and events. World coordinates point right and up, in metres. Portrait rotates the view only.
- The timing search checks clean runs and refines the fastest candidate. Current reference brakes at 2.65 s, releases at 3.25 s, and accelerates at 8.80 s. It finishes in 9.83 s at 113 km/h. This is a reproducible target, not a proof of optimality.
- Gold, silver and bronze allow 0.20, 0.65 and 1.25 s beyond reference time. Missed actions, off-road runs and failures cannot medal. All runs end within 15 s.
- All artwork and the bitmap font are drawn locally into an eight-color pixel buffer. The browser scales the 320×180 or 180×320 image in whole physical pixels when possible.
- Run `node --test --test-isolation=none tests/**/*.test.js` for rule tests and `node tests/play.js` for a virtual-clock playthrough with keyboard, pointer, pause, help and retry. Both passed on Windows with Node 24.
- Both launch commands served the game. Artwork was checked from rendered frames. Live browser interaction, physical touch hardware, macOS and Linux remain unverified.
- Later stages cover driving effects and sound, full menus, daily generation, lessons, records, settings and installation. No storage or music in this stage.
- GPT handled 100% of stage 1, including original visuals and driving feel. No other model contributed. The work rules prohibit Git and network use, so no commit or push was attempted. PATH installation remains for stage 7.

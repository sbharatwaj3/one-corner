# One Corner: polish report

Run against [POLISH-PLAYBOOK.md](POLISH-PLAYBOOK.md), starting from Astra's version. Grades are the reviewer's own, from screenshots and bot runs. Nobody else has played this version yet.

## Identity

- **World:** a 16-bit racing cartridge. One yellow coupe, one mountain pass, one corner at a time
- **Palette:** eight colours only. Ink `#111729`, road `#50566b`, cream `#fff3d6`, mint `#51efa0`, amber `#ffb638`, red `#ff514b`, pine `#215052`, grass `#689958`
- **Type:** the game's own 5 x 7 bitmap letters, slanted for speed
- **Menu:** a race board cut on a slant beside the car at sunset
- **HUD:** a speed board in the corner and one instruction along the bottom
- **Never:** smooth gradients, glow, rounded web cards, downloaded fonts

## Before and after

Left: Astra's version. Right: now.

![Before and after](docs/polish/compare.jpg)
![On a phone](docs/polish/after-phone.jpg)

| | Clarity | Looks | Feel | Uniqueness |
|---|---|---|---|---|
| Before Astra | 6 | 8 | 6 | 8 |
| Astra's version | 7 | 9 | 6 | 8 |
| Now | 9 | 9 | 8 | 9 |

| Screen | Clarity | Looks | Feel | Unique | Why |
|---|---|---|---|---|---|
| Title | 9 | 9 | 8 | 9 | The car says what it is. A first visit highlights the lesson |
| Map before a run | 9 | 9 | 8 | 9 | The red line shows where to brake before you move |
| Driving | 9 | 9 | 9 | 9 | Every input is answered at once: spot on, good, early or late |
| Result | 9 | 8 | 9 | 8 | What to change, how far off the next medal is, what opens next |
| Campaign, How to play, Stats, Settings | 8 | 8 | 8 | 8 | Plain, quick and readable |

## Astra's changes, one by one

There was no separate folder: Astra's work was already on `main` as one commit (`8ac1c76`).

| Change | Verdict |
|---|---|
| Free lesson offered on the first daily, LEARN tag on Practice | Kept. Went further: a first visit now starts on Practice |
| Tries left shown on the title | Kept |
| Corners solved off the main thread, so menus never freeze | Kept. The best technical change |
| Share Best after the last try | Kept |
| Messages for the last round and for all 54 stars | Kept |
| Help text that matches the aids on screen | Kept, reworded for the red line |
| Stricter save checks, ghost cleared in the lesson, late-touch guard | Kept |
| Cleaner title road and kerb | Kept. It also removed the birds from the sky, so they are back |
| "Space or touch" hint above the three steps | Kept, but it was jammed against the edge, so the bar is taller |
| Web build and README fixes | Kept |

**What it missed.** Its own report named the hardest moment, losing the timing aids, and left it. Every retry still sat through a three second countdown. Nothing told you whether an input was early or late until the run was over. Perfect was too easy on a Monday.

## Difficulty, measured with human-like bots

Bots with human timing spread, habit, slips and learning between tries. 300 runs a round, 200 a day.

| | Before | After |
|---|---|---|
| Newcomer, first try at round 1 wins a medal | 60 % | 60 % |
| Newcomer, medal within three tries, round 1 to round 18 | 94 % down to 33 % | 94 % down to 64 % |
| Biggest drop into the next round | 38 points | 13 points |
| Newcomer, medal within three tries on a weekend daily | 71 to 87 % | 91 to 100 % |
| Skilled player's best of three is Perfect, average of nine days | 35 % | 14 %, about 1 day in 7 |

Mondays are still the easiest Perfect (about 1 in 4) and Sundays the hardest (1 to 10 in 100).

## What changed and why

- **Each input is called.** SPOT ON, GOOD, EARLY 0.12 or LATE 0.20 pops up over the car with its own sound, so you learn during the run.
- **A red line on the road** marks the braking point, on the map and while driving. When the countdown and the bar go away, something you already know is still there.
- **Help comes back.** Two tries in a row without a medal return the next timing aid for the third. A medal takes it away again.
- **Retry in 0.8 seconds,** down from 3. First starts keep the 3, 2, 1.
- **How close you were.** "So close! 0.03 from gold", or how many stars open the next round.
- **Perfect means perfect.** Within 0.01 seconds, down from 0.03. Perfects already won are kept, and stars do not change.
- **Tap controls** in Settings, for a trackpad: one tap brakes, the next turns, the next is gas. Nothing is held.
- **Streak on the title** once it reaches two days.

## Checks

| Check | Result |
|---|---|
| Tests | 86 of 86 pass (79 before, 7 new) |
| Whole-game playthrough script | passes |
| Frame time | 16.7 ms median, 16.8 ms 95th percentile |
| Work per input | 2 to 4 ms usually, 12 ms worst, on a linked round |
| Retry | 0.8 seconds |
| Console errors | none, laptop or phone size |
| `onecorner` from another folder | opens the game |

## Try by hand

1. Space against a held trackpad click. Which feels better?
2. Turn on Tap controls. Is it easier, or does it take the fun out?
3. The new ping and tick: pleasant on the twentieth retry?
4. Round 9, the first without a bar. Is the red line enough?
5. Rounds 16 to 18. Hard, but fair?
6. A daily retry also starts in 0.8 seconds and spends a try. Too quick?

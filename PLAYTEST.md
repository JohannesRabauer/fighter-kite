# Playtest notes

How it was played: in a real browser through the game's own pointer and key handling, but in steps. I looked at the sky, decided on a direction and a duration, let that much time pass and looked again. Whole runs in every mode were also played by bots in the browser and, in large numbers, without a screen. **Nobody has yet played it live with their own reflexes, and nobody has listened to the sound.**

## Round 1: does flying work?

| Found | Changed |
| --- | --- |
| The first pull cuts a line in under a second. | Kept. Every run opens that way. |
| An ordinary turn cost a whole charge, so steering felt punished. | A slack line only leaks after a full second, and spinning is quicker. |
| A run contained almost no chains, although they are the best part. | Lightning jumps about 40 % further, and there are more kites in the sky from front 2 on. |
| The lightning looked like a soft wave. | Jagged now. |

## Round 2: rivals

| Found | Changed |
| --- | --- |
| Cranes loaded up to 8 and attacked in swarms. That was unannounced, and the opposite of "careful". | A crane never attacks and stops drinking at 5. |
| Nobody could tell that a rival was coming for their line. | An attacker carries a red "!". |
| The surviving twin attacked at once with a huge number. It was the top killer of good bots. | It waits two seconds, is slower and gains less. |
| The banner hid the kites at the top of the sky. | It sits over the roofs now, where only lines are. |
| "You crossed its line" was wrong when the rival had done it. | "Your line met that of ..." with both numbers. |

## Round 3: the boss and the ending

| Found | Changed |
| --- | --- |
| Letting go for the drum's rings made the kite sink to the roofs, which took all its charge. The right answer was punished. | A loose kite floats above the roofs. Only pulling into them earths it. |
| The game crashed at the first drum beat (sound). | Fixed. |
| **"Fly on" after the dragon did nothing**, so the run was stuck at its best moment. | Fixed. |
| A very short press could be lost between two frames. | Every press counts. |
| Good bots hardly ever saw the dragon. | Fronts 5 to 7 give back a kite, and five catches make a spare one instead of six. |

## Round 4: every mode to the end, both languages, phone size

| Found | Changed |
| --- | --- |
| Duels were over in about 18 seconds, and in half of the losses the prey did it, not the opponent. | Only weak sparrows for the first 45 seconds. Duels last longer (about 28 seconds between bots) and the opponent decides nearly every point. |
| No errors, nothing wider than the screen, every loss names both numbers. | Nothing serious left. |

## Numbers (medians of 20 runs)

| Bot | Time | Points | Front |
| --- | --- | --- | --- |
| Beginner | 61 s | 1,735 | 3 |
| Casual | 102 s | 6,215 | 6 |
| Strong | 151 s | 9,765 | 7 |
| Strong, more parts unlocked, wide screen | 361 s | not measured | 14 |

The strong bot beats the dragon in 1 of 20 runs at first and in 11 of 20 once more parts are unlocked. Doing nothing, always holding, tapping in rhythm or hovering all end within about three minutes and score next to nothing.

## Changed from the brief

- Winning a crossing costs the loser's number. Without a price, one full charge would sweep the whole sky.
- Even numbers do not decide anything, they spark until one side has more.
- Letting go when full empties the line completely. Letting go very late turns it into a thunderclap.
- Added: catching falling kites, parts between fronts, lightning strikes that charge a tight line, and a second two-player mode, "Together".

## Round 5: one series, and a reason to come back

The frame now follows `STYLE.md`. Checked in headless Chrome with real touch, key and pointer events: 192 screens at six sizes in both languages, whole bot runs in every mode and storm, and reduced motion switched on in the browser.

| Found | Changed |
| --- | --- |
| After the dragon there was nothing new to start a run for. | Three storms, each bending one rule, with own records; a star for each beaten dragon; the ending names the storm to try next. |
| Chains are the best moment but stayed rare. | From front 2 a small flock of weak sparrows rises side by side every 17 seconds. |
| A cut line just vanished. | It whips back to its owner, who falls over. Neighbours cheer at the windows, the kite trails its loose end. |
| On phones the deciding numbers were about 12 px high, and "NOW: THUNDERCLAP!" ran off the edge. | Numbers grow on small screens, calls stay inside. |
| Duels promised spare kites, which do not exist there. | The hint only shows where it is true. |

Medians of 16 runs in the normal storm, before and after: beginner 63 s and 65 s (1,805 and 1,960 points), casual 102 s and 165 s (0 and 5 of 16 beat the dragon), strong 167 s and 154 s (1 and 5 of 16). Still nobody has played it live or listened to it.

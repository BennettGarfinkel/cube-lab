# Cube Lab

Cube Lab is a trainer for the 2x2 and 3x3 Rubik's Cube, with a scrambler and timer for other puzzles. A switch at the top changes between 2x2, 3x3, and More.

## Features

### 2x2

- Learn every CLL, EG-1, EG-2, and Ortega case. Each case has a diagram, a recognition tip, alternate algorithms, and a 3D cube that plays the algorithm.
- Mark each case as new, learning, learned, or mastered, and pick the algorithm you use. After timed solves, Cube Lab suggests moving a case up (or back down) when your times support it.
- Flashcards for recognition, either self-graded or timed, as a diagram or a 3D cube you turn.
- Case timer with three modes. Scramble times a real scramble into the case, Alg only times the algorithm from a short setup, and Attack times every algorithm in your chosen sets back to back.
- First side practice times a random scramble through the first face or layer and then shows the shortest one. Your times are listed with their scrambles and shortest solutions, so you can replay or delete any of them.
- One-look drill for reading the case before you start.

### 3x3

- Learn all 21 PLL, 57 OLL, and 41 F2L cases, plus the 16 cases of 2-look OLL and PLL.
- All 472 ZBLL cases (turn them on in Settings), sorted into the T, U, L, H, Pi, Sune, and Anti-Sune sets and then into groups of 12 that share a corner case.
- Flashcards with three modes: self-check, timed, and Pick the case (name it from a list). Show each case from the top, from two sides, or on a 3D cube you turn.
- One-look drill: predict the OLL your last pair leaves, the PLL your OLL leaves, or the ZBLL case, with full or 2-look options. Lookahead solves time F2L and how long you take to recognize each case.
- Case timer with Algs, Cross, and F2L practice. Cross practice lets you pick how many moves the best cross takes and shows that cross after you stop. F2L practice starts each scramble with the cross already solved. Every Cross and F2L time is kept with its scramble and best cross: open one to see them, time it again, watch it in 3D, or delete it, and compare every drill in one table.
- Roux mode (Settings, Method): CMLL for all 42 cases, numbered and read the same way as 2x2 CLL, with algs that keep both blocks (mostly Kian Mansour's). Learn, Cards and the Case timer switch to the Roux sets, and progress for each method is kept.
- Roux LSE: EO (4a, with centers on and centers off), 4b (UL and UR) and 4c, 106 cases in all, each with the shortest M and U solution from a built-in last-six-edges solver. Diagrams add the middle slice below the top view.
- EOLR and EOLRb drills (turn them on in Settings): a random last six edges from the EO cases you pick, timed, then the shortest EOLR or EOLRb solution to watch in 3D. Times are kept for each EO case.
- Roux drills for first block (white on the bottom, any side; any color in color neutral mode) and second block (first block already built, R, r, U and M only), each followed by the shortest block.
- Roux One-look: the last second-block pair is still out; plan the insert and predict the CMLL it leaves.
- In Roux mode, Auto solve shows a Roux solve: first block, second block, your CMLL alg, then EO, UL and UR, and the last four edges.

### Both puzzles

- Full solve timer with WCA inspection, practice and competition sessions, and averages that follow WCA rules in competition sessions.
- Splits that record each step of a solve (first side and last layer on the 2x2; cross, F2L, OLL, and PLL on the 3x3; first block, second block, CMLL, and LSE in Roux mode). Mark an OLL, PLL, LL, or CMLL skip on a split solve and that step is left out of your split averages and best splits; the solve still counts in every normal average. A very quick step highlights the matching skip so you can confirm it with one tap. Skips go into the comment when you export to csTimer and come back when you import.
- A target time for each session, a chart for each session, and a chart of your best and average for each day.
- On the 3x3, each solve keeps the method it was timed with (CFOP or Roux). Sessions hold both; once you use Roux, an All / CFOP / Roux switch picks which solves the stats, charts and list count, and the method goes into the csTimer comment and comes back on import.
- An auto solver that shows a step-by-step solution for any scramble.
- Status filters in the case timer, flashcards, and recognition drill, so you can train any mix of unlearned, learning, learned, and mastered cases.
- Color neutral mode, which uses every color in case scrambles and practice modes.
- Backup and restore that moves all of your progress to another device: a 6-character code that lasts 24 hours, a backup file to send by AirDrop or Messages, or a full code to copy (the file and full code work offline).
- Import from and export to csTimer.
- Dark mode.

### More

- Scrambles and a timer for 4x4, 5x5, 6x6, 7x7, Pyraminx, Skewb, Megaminx, Square-1, Clock, and FTO.
- Scrambles are random-move, in WCA notation and at csTimer lengths (40 moves on 4x4 up to 100 on 7x7, Pochmann-style Megaminx, Pyraminx with tips). They're built on the device, so they work offline.
- Show the scrambled puzzle as a flat net or as a 3D model you can drag.
- Each puzzle keeps its own practice and competition sessions, with WCA inspection, penalties, ao5 through ao100, and best times. The solves are included in backups and in the csTimer export.

## Install and offline use

Cube Lab is an installable web app. Open it once with internet, then add it to your home screen. After that it opens and works with no connection, and your progress stays on the device. On iPhone, tap Share in Safari and then Add to Home Screen. On Android, open the Chrome menu and tap Install app (or Add to Home screen).

Each time Cube Lab opens or comes back to the front with internet, it downloads the newest version in the background. When one is ready, a bar at the bottom offers to switch with one tap; it never appears during a running solve. You can also pull down from the top of the page to check and reload. Settings shows which version you have and has a Check for updates button.

## Tests

`tests/test_site.py` opens the site in headless Chromium and checks loading, backups and short codes, updates, drills, notes, the progress charts, pull to refresh, the 3D views, and that a damaged or hostile backup can't break the page or run code. The site is served the way Firebase serves it, with the same security headers (`tests/serve.py`). GitHub runs the tests on every push and pull request, and the deploy only happens if every test passes. To run them yourself: `pip install playwright`, `python -m playwright install chromium`, then `python tests/test_site.py`. Set `ONLY` to part of a test's name to run just that test.

## Security

The page only runs its own code. Its Content-Security-Policy lists the SHA-256 hash of each script in `index.html`, so markup that sneaks into the page (from an imported file, say) can't run anything, and the page can only talk to this site and Firestore (for short codes). The deploy works the hashes out on every release (`python tests/csp.py --write`), so there's nothing to update by hand. Restored backups and csTimer files are checked field by field before anything from them is shown.

Everything the app loads comes from this site: the fonts (Familjen Grotesk and JetBrains Mono, SIL Open Font License, in `fonts/`) and the 3D library (three.js r128, MIT, in `vendor/`). Nothing is fetched from other sites, so the app is faster to open, works fully offline, and doesn't share visits with font or code hosts.

## Short backup codes

Short codes keep the backup in Cloud Firestore for 24 hours. `firestore.rules` only lets someone create a backup under a new code and read it back with that code before it runs out; nobody can list, change or delete backups.

## Algorithm credits

The 2x2 algorithms come from CubingApp, Speedcube.com.au, SpeedCubeDB, and Speedcube.us. Cube Lab's own solver generated the few that none of those sites list.

The 3x3 algorithms come from SolveTheCube and from standard algorithms that most cubers learn. The ZBLL algorithms come from SpeedCubeDB, by way of the MIT-licensed [@moishy/algsets](https://github.com/moishy-r/moishy-cubing) collection. Cube Lab sorts each case into its set by checking its corners.

## License

MIT. See `LICENSE`.

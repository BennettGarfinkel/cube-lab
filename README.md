# Cube Lab

Cube Lab is a trainer for the 2x2, the 3x3 and the other WCA puzzles, plus FTO. Tap the logo at the top to change puzzles.

## Features

### 2x2

- Learn every CLL, EG-1, EG-2, and Ortega case. Each case has a diagram, a recognition tip, alternate algorithms, and a 3D cube that plays the algorithm.
- Mark each case as new, learning, learned, or mastered, and pick the algorithm you use. After timed solves, Cube Lab suggests moving a case up (or back down) when your times support it.
- Learn next suggests what to start. It shows 3 cases, each with a short reason. Algs built from ones you already know come first; on the 3x3 it also counts how common a case is and how much it helps the algs you have. A learned case you haven't practiced in 3 weeks comes back as a quick review. Finishing a set points to the next one, and offers an extra set (Sarah's Advanced, COLL, LEG-1 and so on) once you know what comes before it.
- Backup reminder: a line on Learn when it's been 30 days since your last backup file and you've practiced since.
- Flashcards for recognition, either self-graded or timed, as a diagram or a 3D cube you turn.
- Case timer with three modes. Scramble times a real scramble into the case, Alg only times the algorithm from a short setup, and Attack times every algorithm in your chosen sets back to back. The list fills the screen while the clock runs, and you can scroll it without stopping the clock.
- First side practice times a random scramble through the first face or layer and then shows the shortest one. Your times are listed with their scrambles and shortest solutions, so you can replay or delete any of them.
- One-look drill for reading the case before you start, or Lookahead: real solves that time your first side and how long you take to recognize the case. Every round and Lookahead solve is listed with its time, on every puzzle.

### 3x3

- Learn all 21 PLL, 57 OLL, and 41 F2L cases, plus the 16 cases of 2-look OLL and PLL.
- All 472 ZBLL cases (turn them on in Settings), sorted into the T, U, L, H, Pi, Sune, and Anti-Sune sets and then into groups of 12 that share a corner case.
- 2x2 extra sets, each off until you turn it on in Settings: TCLL+ and TCLL- (43 cases each: the bottom layer done but one corner twisted in place) and LEG-1 (43 cases: EG-1 held with the bottom bar on the left). Cube Lab's own 2x2 solver worked out every position and its shortest R, U and F algs, and `tests/check_2x2sets.js` checks them against the site's 2x2 cube.
- Extra sets, each off until you turn it on in Settings: ZBLL, COLL (40 cases, by corner set), Winter Variation and Summer Variation (27 cases each, by how many top corners already show yellow), ZBLS (302 cases in 41 groups, one for each F2L case; CFOP only) and Advanced F2L. `tests/check_zbls.js` checks every ZBLS alg and position. Advanced F2L has 45 real positions for keyhole, pseudoslotting, multislotting, edge control and back-slot inserts, each shown next to the usual way (one table F2L alg per pair, or turning the cube for a back slot) with how many turns it saves. A small solver made and checked every position, and `tests/check_af2l.js` checks them and every COLL, WV and SV alg again against the site's own cube.
- X-cross in the Cross drill: plan the cross plus one pair from a random scramble, then see the shortest X-cross over every slot (and every color, with color neutral on).
- Flashcards with three modes: self-check, timed, and Pick the case (name it from a list). Show each case from the top, from two sides, or on a 3D cube you turn.
- One-look drill: predict the OLL your last pair leaves, the PLL your OLL leaves, or the ZBLL case, with full or 2-look options. Skip or End shows the answer. Lookahead solves time F2L and how long you take to recognize each case.
- Case timer with Algs, Cross, and F2L practice. Cross practice lets you pick how many moves the best cross takes and shows that cross after you stop. F2L practice starts each scramble with the cross already solved. Every Cross and F2L time is kept with its scramble and best cross: open one to see them, time it again, watch it in 3D, or delete it, and compare every drill in one table.
- The alg sets to drill sit on the Drill page, extra sets included. When more than one is on they take equal turns, and ZBLL sticks to the cases you've started unless you include new ones.
- Roux mode (Settings, Method): CMLL for all 42 cases, numbered and read the same way as 2x2 CLL, with algs that keep both blocks (mostly Kian Mansour's), plus a 2-look set of 9 algs to start with. Learn, Cards and the Case timer switch to the Roux sets, and progress for each method is kept.
- Roux LSE: EO (4a, with centers on and centers off), 4b (UL and UR) and 4c, 106 cases in all, each with the shortest M and U solution.
- EOLR and EOLRb drills (turn them on in Settings): a random last six edges from the EO cases you pick, timed, then the shortest EOLR or EOLRb solution to watch in 3D. Times are kept for each EO case.
- Roux drills for first block (white on the bottom, any side; any color in color neutral mode) and second block (first block already built, R, r, U and M only), each followed by the shortest block. F2B times both blocks from a full scramble, then shows the shortest first block and the shortest second block from there.
- Roux One-look: the last second-block pair is still out; plan the insert and predict the CMLL it leaves (or, with 2-look, which way it leaves the top corners).
- In Roux mode, Auto solve shows a Roux solve: first block, second block, your CMLL alg, then EO, UL and UR, and the last four edges.
- ZZ mode (Settings, Method): ZZ F2L (all 83 front-right cases once the cross is done and every edge is oriented, with algs that keep the edges oriented and need no rotations), COLL and EPLL. COLL and EPLL are the same cases CFOP uses, so they share progress. Cases with a piece in another slot also show the cube from the back.
- ZZ drills for EOCross (white on the bottom, or any color in color neutral mode, with any side in front), followed by the shortest one, and F2L with the EOCross already done.
- In ZZ mode, Auto solve shows a ZZ solve: the shortest EOCross, four pairs with no cube turns (your ZZ F2L algs, mirrored for the other slots), then COLL and EPLL, or one ZBLL when ZBLL is on and it's fewer moves.
- ZZ extra sets (Settings, each off by default): Winter Variation, Summer Variation, ZZ-C (OCLS, 502 cases, then PLL), ZZ-D (CPLS, 114 cases, then 2GLL, which is 80 of the ZBLLs) and ZZ-CT (TSLE, 98 cases, then TTLL, 72). Their pictures also show the cube from the back.
- ZZ One-look: the last pair is still out with every edge oriented; plan the insert and predict the COLL (or ZBLL, when it's on) it leaves.

### Both puzzles

- Full solve timer with WCA inspection, practice and competition sessions, and averages that follow WCA rules in competition sessions.
- How to record times (Settings, shared by every puzzle): Timer, Splits, Type (enter times from your own timer, on Solve, the Case timer and drills: 123 is 1.23, + for a +2, DNF with the time), or Smart cube where the browser has Bluetooth.
- Splits that record each step of a solve (first side and last layer on the 2x2; cross, F2L, OLL, and PLL on the 3x3; first block, second block, CMLL, and LSE in Roux mode; EOCross, F2L, COLL, and EPLL in ZZ mode). Mark an OLL, PLL, LL, or CMLL skip on a split solve and that step is left out of your split averages and best splits; the solve still counts in every normal average. A very quick step highlights the matching skip so you can confirm it with one tap. Skips go into the comment when you export to csTimer and come back when you import.
- A target time for each session, and a chart for each session. Under your splits, a line says which step takes the most time and which varies the most.
- Stats tab: your average and best for each day, each time your best single, ao5 or ao12 fell, consistency, the cases costing you the most time, your steps over time, drills, and algs learned.
- Consistency (in Stats): the mean, spread (σ) and middle 80% of your last 100 solves in the session, a histogram of them, and whether your recent solves are steadier than the ones before.
- A session holds 1,500 solves. When one fills up, the next solve starts a new session of the same type and target, so no solve is ever deleted.
- On the 3x3, each solve keeps the method it was timed with (CFOP, Roux or ZZ). Sessions hold them all; once you use a second method, a switch (All, CFOP, Roux, ZZ) picks which solves the stats, charts and list count, and the method goes into the csTimer comment and comes back on import.
- An auto solver that shows a step-by-step solution for any scramble. In CFOP it also looks for an X-cross (the cross plus one pair) and starts with that when it saves moves.
- A start card on Learn walks someone new to a puzzle or method through the first few guides and algs. It goes away once they finish it, tap I know this, learn a case or time 10 solves.
- Beginner guides, behind the Guides button on Learn: a whole solve from start to finish, what the letters mean (R, U', M and the rest), then a guide to each step of your method, with pictures and example solves that play in 3D with a reason for each step. They cover both 2x2 methods and CFOP, Roux and ZZ on the 3x3. The matching drills link to them until you've read them or timed a few.
- The same pages and tools on every puzzle: Learn with spotting help, Cards, Drill, Solve with splits, One-look and Stats, plus a 3D viewer with fingertricks and turns of your own
- A puzzle picker with every puzzle on it, on your first visit and whenever you tap the Cube Lab logo, and a short opening animation (once each time you open the app; tap to skip; off with Animations)
- Builds on what you know (a chip on Learn): every case you haven't learned whose alg, or a listed alternate, has one of your learned algs inside, then the ones that have all but a few moves of one. The part you know is boxed, the biggest overlap comes first, and algs you know from any set count. It shows the set you're on, with a button for the cases in your other sets. It works on every puzzle; on 3x3 OH and the big cubes, last layer algs you know from the 3x3 and the other cubes count too.
- Spot it: no two cases in a set share a line, on any puzzle. 3x3 clues are in `src/js/3x3/zbll-spot.js`, the rest in `src/js/more/clues.js`.
- About this case: where yellow faces, what each side shows and what has to move, for last layer cases (`src/js/shared/case-about.js`).
- Looks like: PLL, COLL and ZBLL pages show up to three cases with the same pattern at a glance, with the stickers that differ circled. A case with no real lookalike has no section.
- Auto solve on any solve with splits puts yours next to the solver's, step by step, at the speed picked (`makeCompare` in `src/js/shared/cube-lab.js`; `PARTS` there says which solver steps belong to which split). It always adds up to the timer.
- Expected time: each case page shows what your usual for the set comes to for an alg that long (`lenTime` in `src/js/shared/times.js`).
- Auto solve shows a small timer while it plays in 3D: the time so far and the whole solve's, at the speed it's playing. My pace turns steadily, with each case at your own speed on it (`paceOf` in `src/js/shared/cube-lab.js`).
- Auto solve (3x3 CFOP) compares whole solves on each scramble and keeps the cheapest (`src/js/3x3/adv-solver.js`). Advanced, in the 3D view, picks what it may use: X-cross, double X-cross, advanced F2L, WV, SV, OCLS, ZBLS, COLL, ZBLL, and only cases you know. One-handed and big cubes use the plain solver in `cfop-solver.js`.
- Alg groups: algs are split into moves that flow together, shown in parentheses, on every puzzle but Square-1. Parentheses you type win, then PLL's splits (by hand, in `src/js/3x3/known-algs.js`), then the patterns in `src/js/shared/alg-groups.js`. Settings can turn them off.
- Alg parts: Show parts on a case page splits each alg into the triggers and algs inside it, like the Y perm as Mounted fish (Alg 2) followed by Shoelaces (Sexy, then Sledge), or Spotted chameleon as S' (Shoelaces) U S. When you type your own alg, buttons insert Sexy, Reverse sexy, Sledge or Hedge, and Known algs inserts any alg you've marked learning or better. On 2x2, every CLL and Ortega alg can show up as a part too.
- Every alg works from its picture as written, with whatever U turn it needs at the start. If your own alg only works after a different U turn, that turn is changed when you save it. `tests/check_start.js` checks the listed ones.
- Your own algs: a case keeps up to 12 that you typed in, whichever one is Mine. Each has its own row with 3D, Mine and Delete.
- Did you mean: if your own alg doesn't solve the case, Cube Lab tries the small typos (a move turned the wrong way, a wrong, missing, extra or swapped move, or two directions wrong) and offers the closest fixes that work, with the changed moves highlighted and a Use it button.
- More than one alg per case (Settings, for advanced cubers): tap Also on any other alg you use, often for a different angle, or type one and tap Add as another. The case timer's Alg only and Attack modes shuffle through all your algs for a case, setting the case up from the angle each alg is for (great for U perms you do from different sides), and the result shows which alg it was. Times are kept for each alg. Cards show all your algs in the answer. The others also count as algs you know for parts and suggestions, and they're included in backups.
- Linked statuses: cases that are the very same case in two places move together. 3x3 OCLL, the 2-look corner cases and the 2x2's Ortega OLL share a status, and so do the U, H and Z perms and the 2-look edge cases. Mark one learned and the others follow, keeping the same learned date.
- Once a case is mastered, its hint line and Suggested tag are hidden.
- Learn has a search box: type a number, a name like T perm or Mounted fish, a set or a few moves to find a case. Matches in other groups are listed under the open one.
- Learn cards show at a glance which algs you've learned are inside each case's alg (for example, Has Shoelaces), or which alternate has them. Names come from the puzzle you're on first, and in Show parts the algs you know are marked.
- Suggested alts: when a listed alg is mostly made of algs you've learned (in either puzzle), it gets a Suggested tag, and a weak case's tip points to it first. For example, once Shoelaces is learned, Spotted chameleon suggests S' (Shoelaces) U S.
- Status filters in the case timer, flashcards, and recognition drill, so you can train any mix of unlearned, learning, learned, and mastered cases.
- Color neutral mode, which uses every color in case scrambles and practice modes.
- Backup and restore that moves all of your progress to another device: a 6-character code that lasts 24 hours, a backup file to send by AirDrop or Messages, or a full code to copy (the file and full code work offline). On the other device, Merge keeps what's on both (shared solves count once, the further-along status wins, settings stay as they are there), and Restore replaces everything.
- Reset data, in Settings: pick any puzzles, then what to erase (solves, learned cases, drill times, flashcards and One-look, algs and notes, settings). It says what will go and takes two taps. Erased data stays under Recently erased on this device for 7 days, so it can be put back
- Import from and export to csTimer. One file brings in every puzzle at once, from any puzzle's Settings: each session is matched to its puzzle, and you can change that or skip it first. Importing the same file again only adds solves that aren't already here.
- Dark mode.

### Smart cubes (3x3)

- No smart cube? Tap Hide on the panel under the Case timer; Show the smart cube panel in Settings brings it back.
- Works where the browser has Web Bluetooth: Chrome or Edge on a computer or Android, or the Bluefy browser on iPhone and iPad. Safari doesn't support it, so nothing about smart cubes shows there.
- GAN cubes (Gen2, Gen3 and Gen4, like the GAN12 ui, GAN14 ui FreePlay, GAN356 i Carry 2 and i3), MoYu cubes (AI 2023 and WeiLong V10 AI), QiYi cubes (QY-SC, Tornado AI) and GiiKER cubes, older and newer (encrypted) firmware. Most of these need the cube's Bluetooth address: Cube Lab reads it when Chrome allows, guesses it from the name for QiYi and MoYu, and otherwise asks once and remembers it. Chrome on Linux and ChromeOS can't read it, so there it asks before connecting.
- Each brand shows a Beta tag until someone with a real cube of that brand runs the cube check and reports that it works. To clear a brand, add it to `CONFIRMED` in `src/js/3x3/smart-cube.js`.
- **Check it** asks for R U R' U', then U R U' R', and checks what the cube reports against what it should. It spots a cube held differently or turning backwards, and checks the cube's own copy of its state. Either way, one tap opens a GitHub issue with the cube's name, protocol, browser and a log (the second half of the address is hidden), or copies the same report.
- If the cube drops out, Cube Lab reconnects on its own (up to three tries). If turns go missing, it asks the cube for its full state and catches up.
- Solve has a Smart cube mode (Settings, How to record times): the scramble checks off each turn as you do it, however you hold the cube (and shows how to undo a wrong one), your first turn starts the clock, and solving the cube stops it. Splits for CFOP or Roux and any OLL, PLL or CMLL skips fill in on their own, timed by the cube's own clock when it has one. A live 3D cube mirrors yours.
- Replay any of these solves turn by turn in the 3D viewer, with each step's time and turns per second. The last 100 replays are kept and go into backups.
- In the Drill (Algs), once the case is on the cube your first turn starts the clock and finishing the case stops it. The wait between the case appearing and that first turn is kept as your recognition time, apart from the case time.
- The Bluetooth code (`vendor/smartcube-v2.js`) loads only when you tap Connect. The GAN and MoYu AI 2023 protocol is ported from [gan-web-bluetooth](https://github.com/afedotov/gan-web-bluetooth) (MIT), QiYi follows [Flying-Toast's protocol notes](https://codeberg.org/Flying-Toast/qiyi_smartcube_protocol), and GiiKER follows [giiker](https://github.com/hakatashi/giiker) (MIT). Every protocol was checked against the facts in [csTimer](https://github.com/cs0x7f/cstimer)'s smart cube support, which is also where the WeiLong V10 AI and encrypted GiiKER details come from (no csTimer code is copied; it's GPL). `vendor/smartcube-v1.js` stays for pages that were open before the update.
- `tests/fakecube.js` pretends to be each kind of cube, so the tests cover every protocol, dropped messages, reconnecting and the cube check.

### More

- Relays, in More: Mini Guildford and the full Guildford (both with FTO, and with or without Clock), 2x2 to 4x4, 2x2 to 5x5, 2x2 to 7x7, or build your own. One time for all of them, with an optional tap after each puzzle for splits. Each relay has its own sessions and stats.
- 3x3 One-Handed, 4x4, 5x5, 6x6, 7x7, Pyraminx, Skewb, Megaminx, Square-1 and FTO, each with Learn, Cards, Drill, Solve and Stats tabs. (Clock shows up only if you already have Clock solves.) The FTO follows Bencisco, the method most fast FTO solvers use: Learn has the last three triples (in one or two steps), the last bottom triple and the last two centers, and Drill and Auto solve go step by step.
- Megaminx has its own F2L (40 cases a 3x3 never has: free pairs, making a pair, corner and edge apart) and S2L star sets.
- Learn: about 1,750 cases with pictures, statuses, search, notes and your own algs, which are checked before they're saved. Tap a picture to watch the alg in 3D.
- Guides for each puzzle: a whole solve from start to finish, what the letters mean, then each step (cubeshape, centers, edge pairing, parity, the V, the star and so on), most with an example you can watch.
- Auto solve for every one of them, step by step in 3D. It solves the way a person would, not in the fewest moves.
- Drill: time single cases, or one step of a solve (centers, edge pairing, cubeshape, last layer...) with a good answer shown after. Compare any time you've kept with the auto solver's answer to that scramble, or do the scramble again.
- Two methods for 4x4 to 7x7, picked in Settings: reduction (all the centers, then all the edges) or Yau (two centers, three cross edges, the last four centers, then the rest of the edges). The method sets the drills, the splits and the auto solver, and there's a guide to Yau with pictures and a whole solve explained step by step. Solves keep the splits they were timed with.
- Case scrambles reach the case another way when there is one, so they don't give the alg away, and a note says what ends up solved and what the case is.
- Each set can be split into its own smaller sets in Drill, Cards and One-look, with a dropdown for each when more than one is picked.
- The 3D viewer has a key for every turn on every puzzle (listed under Turn it), and tapping a move in the alg plays it.
- The puzzle logic is in `src/js/more`: `LabCore` (moves, `lab-core.js`), `LabSolve` (solvers, `lab-solve.js`), `LabYau` (Yau on big cubes, `lab-yau.js`) and `LabInfo` (sets, goals and drills, `lab-info.js`). It also runs in a background worker. `tests/check_more.js` checks every alg, the solvers and the drills.
- Random-move scrambles in WCA notation at csTimer lengths. They work offline.
- Show the scrambled puzzle as a flat net or as a 3D model you can drag.
- Each puzzle keeps its own practice and competition sessions, with WCA inspection, penalties, ao5 through ao100, and best times. The solves are included in backups and in the csTimer export.
- Blindfolded events (turn them on in More's Settings): 3x3 Blind and 4x4 Blind, with scrambles that end in a random orientation and no inspection. Tap once when the blindfold goes on to time memo separately. Stats show best single, mean of 3, ao5, ao12, success rate, and average success, memo and solving times.
- A Consistency drawer with the spread and a histogram of your recent solves.
- A Progress drawer with your average and best for each day, and each time your best single, ao5 or ao12 fell.

## Install and offline use

Cube Lab is an installable web app. Open it once with internet, then add it to your home screen. After that it opens and works with no connection, and your progress stays on the device. On iPhone, tap Share in Safari and then Add to Home Screen. On Android, open the Chrome menu and tap Install app (or Add to Home screen).

Each time Cube Lab opens or comes back to the front with internet, it downloads the newest version in the background. When one is ready, a bar at the bottom offers to switch with one tap; it never appears during a running solve. You can also pull down from the top of the page to check and reload. Settings shows which version you have and has a Check for updates button.

## Your data

Everything stays on your device. Nothing is sent anywhere unless you make a short backup code: that copy is kept online for 24 hours, can only be opened with its code, and then expires. Backup files and full codes never leave your device.

## Working on the code

The site is one page, `index.html`, built from the files in `src/`. Change the files in `src/`, never `index.html` itself, then run:

```
python build.py
python tests/test_site.py
```

Commit `index.html` together with the source. The deploy stops if the two don't match (`python build.py --check`).

- `src/index.html` is the outline of the page: which file goes where, in order. A new file has to be listed there.
- `src/js/shared` is used by every puzzle, `src/js/2x2`, `src/js/3x3` and `src/js/more` belong to one part each, and `src/js/page` holds what isn't about a puzzle (opening, offline, backups, updates).
- `src/js/trainer` is code the 2x2 and 3x3 both use. It's written once, and the build puts a copy in each part, because each runs it on its own saved data and page. Where the two differ, the shared code calls a small function that each part defines (like `gLab`, what a group is called).
- The files in one part share one scope, so they can use each other's functions with no imports. Order matters: code that runs right away can only use what's above it.
- Everything stays inside the one page: its Content-Security-Policy allows inline scripts by hash, and the service worker saves the page as one file for offline use.
- Most scripts sit in the page as text (`type="app"`) and `src/js/page/load.js` runs them in order at the end, so the phone can draw the opening animation before the app starts up.
- Keep the `/*<name*/` and `/*name>*/` markers. The page cuts its background workers' code out between them, and so do the tests.
- Saved progress uses each case's position in its set (like `444-c4-3`). Add new cases at the end of a set; never reorder or remove any.

## Algorithm credits

The 2x2 algorithms come from CubingApp, Speedcube.com.au, SpeedCubeDB, and Speedcube.us. Cube Lab's own solver generated the few that none of those sites list.

The 3x3 algorithms come from SolveTheCube and from standard algorithms that most cubers learn. The ZBLL, COLL, Winter Variation and Summer Variation algorithms come from SpeedCubeDB, the ZBLS algorithms from Chad Batten and Tao Yu's sheet, and the ZZ F2L, OCLS, CPLS, TSLE and TTLL algorithms from ZZ solvers' sheets (CPLS by PapaSmurf, itsrrraven and Jæzzy; ZZ-CT by Swagrid and others), by way of the MIT-licensed [@moishy/algsets](https://github.com/moishy-r/moishy-cubing) collection.

The Megaminx F2L and S2L algorithms come from [CubeRoot's sheet](https://blog.cuberoot.me/wp-content/uploads/2019/11/301-Megaminx-F2L-S2L.pdf), each one checked on the site's own Megaminx.

For the puzzles in More, the Square-1, Skewb, Pyraminx, one-handed CMLL and 4x4 PLL parity algorithms come from [cubingapp](https://github.com/spencerchubb/cubingapp) (MIT). So does Square-1 shape and parity, and 40 of its edge cases. The other Square-1 edge cases, 4x4 OLL with parity, Skewb EG2, Pyraminx last 3 centers, Megaminx, FTO, last centers and most last edges algorithms, and the other algs listed for Pyraminx and Skewb cases, were found by search programs written for Cube Lab. The FTO steps are from the Bencisco method by Ben Streeter. The big cube OLL and PLL sets are the 3x3 lists. The one-handed OLL and PLL algorithms are picked from the 3x3 lists.

## License

MIT. See `LICENSE`.

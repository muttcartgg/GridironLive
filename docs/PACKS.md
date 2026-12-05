# Roster & logo packs

Gridiron Live ships with generated players and text badges only. Real rosters and team logos come from a **pack**: a JSON file you import yourself. Nothing in a pack is bundled with the app.

## Importing on iPhone

1. Save the pack (`gridiron-live-2026-rosters.json`) to the Files app, for example from AirDrop, Mail or iCloud Drive.
2. In the game, open **Settings → Rosters & data → Import rosters & logos**. On the new-dynasty screen, use **Import rosters & logos** in the League card instead.
3. Tap **Choose file…** and pick the pack. A preview shows how many teams matched, how many players and logos it has, and how many custom players it adds.
4. Pick the options you want, then tap **Import**:
   - **Apply to this dynasty now** replaces the rosters of the matched teams. **Keep my team's roster** leaves your own team alone. This is turned off while a game is in progress.
   - **Use for new dynasties** stores a compressed copy (about 0.7 MB). New dynasties start from it, and the setup screen has an On/Off switch for it.

Logos are links (https or `data:` images), so they need a connection the first time each logo loads. Without one, the generated badges are shown. **Show imported logos** turns them off. **Remove imported data** deletes the stored pack and clears logos from the current dynasty.

The 3D view uses the same logos: the home team's at midfield, small ones beside the end-zone words, on the ribbon boards, and both teams' on the video board next to the scores. The venue's name (the pack's `stadium`) is on the press-box sign and a wall board at midfield. On iPhone the app fetches these images itself (the `img` bridge in `GameViewController.swift`: https only, up to 3 MB, cached in the app's Caches folder), because WebGL can only use images the CDN allows with CORS; in a browser they load with CORS, and a logo that cannot load leaves that spot as it was.

A dynasty started before the pack was imported (or imported without **Apply to this dynasty now**) still gets the logos and stadium names: when the pack is saved, and once when such a dynasty is opened, each matched team without a logo gets one, and a team still on its generated "School Stadium" gets the pack's stadium name and capacity. Rosters, colors and coaches are not touched.

## Format (version 2)

```json
{"format":"gridiron-live-pack","version":2,"season":2026,"name":"…",
 "teams":[{"school":"Alabama","mascot":"Crimson Tide","abbr":"ALA","espnId":333,
           "primary":"#9E1B32","secondary":"#FFFFFF","logo":"https://…png","logoDark":"https://…png",
           "stadium":"Bryant-Denny Stadium","capacity":100077,
           "coaches":{"hc":{"name":"First Last","rating":5,"traits":["Offensive Guru","QB Whisperer"],"since":2024},
                      "dc":{"name":"First Last","rating":5,"traits":["Turnover Specialist","Defensive Mastermind"]}},
           "roster":[{"name":"First Last","pos":"QB","realPos":"QB","num":12,"yr":"SO","ht":75,"wt":201,
                      "home":"Dallas, TX","espnId":"5141629","spd":3.9,"agi":3.8,"str":3.0,"awr":4.4,"thr":4.9,
                      "acc":4.9,"cat":2.1,"rte":2.0,"car":3.3,"blk":1.6,"tkl":1.0,"cov":1.0,"shd":1.0,"end":4.4,"ovr":97}]}],
 "players":[{"team":"UGA","name":"…","pos":"WR","ovr":88}]}
```

- **Teams** are matched by `espnId` (after a first import), then `abbr`, then school name. School names, colors and conferences in your league don't change.
- **pos** is one of QB RB WR TE OL DL LB CB S K. Common real positions also work: OT/OG/C/G → OL, DE/DT/NT/EDGE → DL, OLB/ILB/MLB → LB, DB → CB, FS/SS → S, PK/P → K, FB/HB → RB, ATH → WR.
- **Ratings**: the 14 attributes go from 1.0 to 5.0. You can also give them on the 25–99 scale. You can give only some attributes, or only an overall `ovr` from 40 to 99, and the rest is generated around it. When `ovr` is given, the game shows that number.
- **yr** is FR/SO/JR/SR or 1–4. Add `"rs":true`, or write "RS SO", for a redshirt. `num`, `ht` (inches), `wt`, `home` and `espnId` are optional. A player's `espnId` also gives him his real headshot in the game (loaded from ESPN's CDN when online, never stored in the save; Settings › Rosters & data › Show real player photos). Players without one get a team-colour avatar with their number.
- Each team keeps its best 60 players. Every position gets its minimum first (QB 3, RB 4, WR 6, TE 3, OL 10, DL 8, LB 6, CB 5, S 4, K 2), then the remaining spots go to the best players left. Open spots are filled with walk-ons.
- **players** (custom players) are always added to the team named in `team` (an abbreviation or school name). If the roster is full, the weakest spare player at that position is dropped.
- **coaches** (optional) replace a team's head coach (`hc`), offensive coordinator (`oc`) and defensive coordinator (`dc`). `rating` is 1–5, `traits` holds one or two signature traits by name or key: Turnover Specialist (TO), Defensive Mastermind (DM), Pass Rush Guru (PR), QB Whisperer (QBW), Offensive Guru (GURU), Air Raid (AIR), Run Game Architect (RUN), Special Teams Ace (ST), Recruiter (REC), Portal King (PK), Developer (DEV), Motivator (MOT), Clock Manager (CLK), Disciplinarian (DIS), Health First (HLT). `age`, `since` (first season at the school) and `interim` are optional. Your own team keeps you as head coach; when you start a dynasty you inherit the school's coordinators. The game itself only makes up coach names: real ones come only from a pack.
- **schedule** (optional) is a real season: `{"season":2026,"through":8,"weeks":13,"updated":"2026-10-25","games":[[1,"TCU","UNC",10,15,5,"08-29","Aer Lingus College Football Classic"],…]}`. Each game is `[week, home, away, home points, away points, flags, "MM-DD", tag]`. Home and away are pack team `abbr`s (a school outside the game is written `"?Name"`). Points are `null` until the game is final. Flags: 1 neutral site, 2 conference game, 4 final. `through` is the last week whose games are all final.
  - `"fmt":2` (written by `tools/data/build_schedule.py`) adds three fields to each game, `[…, tag, ko, site, realWeek]`: `ko` the kickoff in minutes after midnight ET on that date (-1 not set yet), `site` an index into `schedule.sites` (`[name, place, lat, lon, elevation ft, IANA time zone, roof]`) for a game away from the home team's stadium (-1 otherwise), and `realWeek` the real week number (0 = Week 0 on Aug 29, 13 = Thanksgiving weekend, 15 = Army–Navy), taken from the local date. `"MM-DD"` is then the local date. `week` stays CFBD's week (its week 1 holds Week 0 and Labor Day weekend), so older builds read a fmt 2 pack exactly as before. Also `cal` (the Saturday of each real week) and `rules.protected` (annual conference opponents: the SEC's three per team, the Big Ten's protected matchups).
- **rivalries** (optional): `[{"a":"MINN","b":"WIS","name":"Paul Bunyan’s Axe","trophy":"Paul Bunyan’s Axe","annual":true,"week":13,"when":"last"},…]`. `when`: `last` Thanksgiving weekend, `late` its own Saturday after championship weekend (Army–Navy), `w` the fixed real week in `week`, `any` no fixed week. A neutral-site rivalry carries `site`. Only names are used; the game draws a generic trophy.
- A team may carry **loc** `[lat, lon, elevation ft, IANA time zone, roof]` (roof `open`, `dome` or `retractable`) for the climate model (weather by stadium and date, kickoff times in local time).
- Older packs in the `{"conferences":[…],"teams":[…]}` format are still accepted. Their teams are matched by order.

## Real 2026 season mode

When the saved pack ("Use for new dynasties") has a `schedule`, the new-dynasty screen shows **Season: New schedule / Real 2026 schedule / Real 2026 · week N**. **Real 2026 schedule** (the default) plays the whole real schedule from its first week with nothing played: every real game on its real date and kickoff, Week 0, Thursday and Friday nights, neutral sites and Army–Navy on its own Saturday (with a fmt 2 pack the season has 14 weeks, Week 0 to Rivalry Week). A real game against a school the game doesn't have gets an FCS stand-in on the same date. Later seasons come from the scheduler on the pack's rules: rivalries on their traditional weeks, protected opponents, last season's home team visiting, home-and-home series returning, kickoff classics at the pack's neutral sites, Week 0 for a few openers, 12 games and one or two byes. With **Real 2026 · week N** picked, the dynasty starts inside the real season. The league uses the real schedule (week 1 = the week-0 and week-1 games, week 13 = Rivalry Week) and replays every finished week through the normal weekly flow, using the real final scores. That gives every FBS team its real record and points for and against. Standings, rivalry trophies and news follow from those results. Player stat lines are simulated to fit each real score. The AP-style poll is our voter model run week by week over the real results, and the CFP rankings come from the usual committee model from week 10. Your season picks up in week `through + 1` on the real remaining schedule (neutral sites and named games included). Then conference title games, bowls, the CFP and the FCS playoffs come from the game's postseason. Games after Rivalry Week (Army–Navy) are played in Championship Week.

The data covers only games with an FBS team. FCS-vs-FCS games come from the game's own scheduler (moved to an open week when a real game takes their slot, plus extra non-conference games so FCS teams play 10–12). Results for those games are simulated, including the finished weeks. A school that isn't in the game (Merrimack) counts toward its opponent's record. Normal dynasties are unchanged.

`custom-players-template.json` shows every player field. **Settings → Export my roster (JSON)** writes your team in this format.

## Rebuilding the 2026 pack

```
python3 -I tools/data/build_pack.py [outdir]     # default /home/claude/packs
```

The builder reads a local clone of `sportsdataverse/cfbfastR-data`: the 2026 rosters, 2025 and 2026 play-level player stats, ESPN team ids, colors and logo links, the 2026 team info for stadiums, and `schedules/parquet/cfb_schedules_2026.parquet` for the real season (`schedule`). Schedule teams are matched by ESPN id, then by name, the same way as the rosters. To refresh the data, update those files in the clone (for example `git checkout origin/HEAD -- <path>` after a fetch, or download them from raw.githubusercontent.com) and rebuild. It writes the pack and the template. Ratings come from 2025 and 2026 production (usage, efficiency, TDs and INTs, sacks, PBUs, forced fumbles, FG%), class, size compared with the position norm, and program strength. Each team is then calibrated so its `teamOvr()` follows the generated league's curve for that program's strength. Linemen and punters have no box-score stats, so class, size and team decide their ratings. Output is deterministic.

Coaches: the builder adds `coaches` for every FBS program from the 2026 head-coach list in `build_pack.py` (`FBS_HC`, taken from Wikipedia's list of current FBS coaches in October 2026) and the coordinators in `COORDS` that were verified for 2026: 57 offensive and defensive coordinators at 30 programs (the AP Top 25 of Oct 25 2026 plus big brands). They were checked against ESPN's Power 4 coordinator tracker, FootballScoop's 2025-26 FBS OC and DC change tables and in-season news through Oct 26 2026, and each entry notes its source. SMU, Boise State and Wake Forest (both coordinators), the Ole Miss DC, the Penn State OC and the Oregon OC (fired Oct 26) couldn't be verified and stay generated. Ratings and traits are game estimates (`HC_TRAITS`; other coaches get one trait from a fixed hash). FCS teams keep generated coaches. To refresh only the coaches of an existing pack without the roster data: `python3 -I tools/data/build_pack.py --coaches-only [pack.json]`.

## Real stadiums (format `gridiron-live-stadiums`, version 1)

A separate personal file, never shipped: `python3 -I tools/data/build_stadiums.py` writes `/home/claude/packs/gridiron-live-2026-stadiums.json`
(all 138 FBS home stadiums of 2026, about 90 KB). Import it like a pack (Settings › Rosters & data › Import rosters & logos, or the setup
screen); it can also ride inside a roster pack as a `"stadiums"` list. "Apply to this dynasty now" and "Use for new dynasties" work as for
packs; **Use real stadium designs** (Settings › Rosters & data) switches the drawn designs off and on; **Remove imported data** drops them.

```json
{"format":"gridiron-live-stadiums","version":1,"season":2026,"stadiums":[
 {"team":"UW","school":"Washington","espnId":264,"name":"Husky Stadium","city":"Seattle","state":"WA","capacity":70083,"opened":1920,
  "surface":"artificial","roof":"open","turf":"#1d4fb0 (only when colored)","elevation_ft":"(only 2,000 ft and up)","approx":"true when guessed",
  "architecture":{"shape":"horse","axis":"EW","pressBox":"S","decks":{"pressSide":2,"otherSide":2},"ends":{"E":"open","W":"large"},
   "videoBoard":"W","seats":"primary","features":["water","mountains","canopy"],"view":{"far":"S","left":"E","right":"W"}}}]}
```

- Matching: `espnId`, then `team` (the game's abbreviation), then `school`, exactly like pack teams. A match sets `t.stadium`, `t.cap` and
  `t.std` (the compact design 08g draws; see the comment above `STD_KEY` in 02c-packs.js).
- `shape`: `bowl` (enclosed), `horse` (horseshoe), `u` (sidelines + one end), `side` (two sideline grandstands). `ends` per compass end:
  `large`/`medium`/`small` stands, `hill` (grass berm), `building`, `open`. `decks.pressSide` (1–3) and the capacity set the far stands' height.
- `view`: the camera sits across from the press box, so the press-box side is the far stands; `left`/`right` are the ends on screen.
- `seats`: `team`, `primary`, `metal` or two hex colors. `features` (up to 3): hedges, hill, turf, checker, mountains, water, skyline, trees,
  tower, arches, cards, pyro, dome, board, canopy. A dome also keeps rain and snow out (the game is played Clear).
- Neutral-site games keep the standard stadium. Sources: CFBD 2026 schedules (2026 home venue) and team info (city, elevation, roof),
  Wikipedia's FBS stadium list (capacity, opened, surface). The architecture is a stylized description; 111 of 138 entries are `approx`.
- QA: `NODE_PATH=$(npm root -g) node tools/qa/stadiums.js [stadiums.json] [web/index.html] [outdir]` (import through Settings, new-dynasty
  copy, the setting, landscape/portrait/kick-view screenshots of six stadiums, stadium-layer timing).

## Fight songs (`gridiron-live-fight-songs`, version 1)

Built by `python3 -I tools/data/build_fightsongs.py` → `gridiron-live-2026-fight-songs.json` (about 26 KB, one entry per FBS program). Import it like any pack (**Settings → Rosters & data → Import rosters & logos**), on its own or as a `"fightSongs"` list inside a roster pack. It is kept on the device for every dynasty; **Remove imported data** deletes it (your recordings stay).

```json
{"format":"gridiron-live-fight-songs","version":1,
 "songs":[{"team":"MICH","school":"Michigan","espnId":130,"title":"The Victors","year":1898,"composer":"Louis Elbel","pd":true,
           "band":"…","bandNick":"…",
           "alt":{"title":"…","year":1919,"pd":true},
           "melody":{"song":"The Victors","approx":true,"tempo":208,"meter":"2/4","pickup":0,"key":"Bb","notes":[[67,2],[64,0.5],[0,1]]}}]}
```

- Teams match like pack teams (espnId, then `team`/abbr, then school). **No lyrics.** `notes` are `[midi, beats]` (0 = rest).
- `band` (optional, up to 80 characters) is the school's marching band and `bandNick` (optional) its nickname. They show in the halftime band show's lower third, the team entrance, the chip when the band strikes up (touchdown, opening kickoff), the team page and **Settings → Fight songs**. Without `band` the game says "<School> Marching Band" from its own team data. Files without these fields still import.
- A melody is only allowed (builder check + game check) for a song marked `"pd": true`: first published before 1929, so public domain in the US. Melodies are approximate arrangements (`"approx": true`).
- Every other song is metadata only (`"pd": false`). Add your own sounds in **Settings → Fight songs → Team sounds** (below); your Fight song sound always wins over the band. Teams with neither get an original generic march.
- **Team sounds** (not part of any file): for any team, your own audio (MP3, M4A/AAC, WAV, AIFF/CAF when the device decodes it; up to 8 MB a sound, 150 MB in all, with a storage meter) for nine moments: Fight song (after a touchdown), Entrance (the team runs out / the opening kickoff), Victory (final whistle, when they win), Field goal / PAT, Defensive stop (sack, turnover, 4th-down stop), Third down (their defense on the field at home), Halftime band, Rivalry win (a rivalry or trophy game) and Timeout / break. Several sounds in a moment play at random; a moment without one keeps the old sound. Each sound has a name, a trim (start/end on a waveform), a volume and fades. Sounds stay on the device and never go into a save (index `gl.fsx`, the audio in 400 KB pieces `gl.fsa.<team>.<id>.<n>`); a recording from the old one-per-team uploader moves to that team's Fight song.
- The band plays the scoring team's song after a touchdown (the visiting band a little quieter), the host's opening phrase at the opening kickoff, and the winner's song at the final whistle. **Fight songs** On/Off and **Band volume** are in the same card; Sound Off mutes it.

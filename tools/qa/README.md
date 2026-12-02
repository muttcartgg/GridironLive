# QA scripts (headless Chromium via Playwright)

Run from the repo root after `python3 tools/build_web.py`:

```
NODE_PATH=$(npm root -g) node tools/qa/smoke.js            # one full game, offense + defense, prints box score + errors
NODE_PATH=$(npm root -g) node tools/qa/season.js           # full season + offseason + start of next season
NODE_PATH=$(npm root -g) node tools/qa/shots.js web/index.html /tmp/gl-shots   # screenshots (landscape + portrait)
NODE_PATH=$(npm root -g) node tools/qa/slots.js web/index.html /tmp/gl-slots   # five save slots (create 4/5, reload, load, backup, code, delete) + player photos
NODE_PATH=$(npm root -g) node tools/qa/realseason.js [pack.json] [web/index.html] [TEAM]   # "Real 2026 · week N" dynasty: real records check, sims to the national title
NODE_PATH=$(npm root -g) node tools/qa/realsched.js [pack.json] [stadiums.json] [web/index.html] [TEAM]   # "Real 2026 schedule": known CFBD games, game counts, 2027 generator rules, weather
NODE_PATH=$(npm root -g) node tools/qa/camfit.js web/index.html /tmp/gl-camfit # device-fit camera: presnap / drop-back / run shots on SE, 14, 16, Pro Max sizes, both orientations
NODE_PATH=$(npm root -g) node tools/qa/uniforms.js web/index.html /tmp/gl-uni  # uniform editor + preview, share codes, badge/stadium, create-a-school mid-dynasty, pregame picker, in-game custom set (UNI_FIRST=home|away and UNI_CLASH=1 force the road-clash branch)
NODE_PATH=$(npm root -g) node tools/qa/threed.js web/index.html /tmp/gl-3d     # 3D broadcast style (08t): kickoff, slingshot pass through pointer events, run, FG kick view, night / snow / rain, landscape + portrait frames, non-blank WebGL check, screen↔field mapping, frame-cost stats
NODE_PATH=$(npm root -g) node tools/qa/native.js                               # emulated iOS shell: lazy save loading, Back up to Files / Restore from file, controller
NODE_PATH=$(npm root -g) node tools/qa/audio.js web/index.html /tmp/gl-audio   # sound + haptics + TV wipes: offline renders of every effect and crowd situation (no NaN, no clipping, calm < 3rd down < TD, small < big < dome), one instrumented game (sfx / crowd / haptic-pattern counts, live master level), wipe mid-frames landscape + portrait
NODE_PATH=$(npm root -g) node tools/qa/rtg.js                                  # Road to Glory: 4-star WR recruit, visits, commit, one game as only him, season sim (depth-chart move), offseason into year two
NODE_PATH=$(npm root -g) node tools/qa/rtg2.js                                 # Road to Glory: a game each as QB / RB / CB with scripted input, careers to the draft (declare after junior year; return → senior year)
NODE_PATH=$(npm root -g) node tools/qa/presnap.js [web/index.html] [TEAM]   # offensive pre-snap (10e): jet / orbit / across / return motion move the right man and routes start from his spot at the snap; man defender travels, zone bumps; a shift must set a second (illegal shift otherwise); kill call; every new hot route's shape (fade, wheel, seam, whip, quick out, stick, smart, option vs man and zone, block-and-release, chip); max protect; hot read vs a blitz; jet sweep timed off motion; CPU motion by scheme; audible slots edit, persist and reload
NODE_PATH=$(npm root -g) node tools/qa/stadiums.js [stadiums.json] [web/index.html] [outdir]  # real stadium designs: import, new-dynasty copy, setting, 6 stadiums landscape/portrait/kick view, layer timing
NODE_PATH=$(npm root -g) node tools/qa/carousel.js [web/index.html] [outdir]  # coaches (04h): three seasons of the coaching carousel (10–25 FBS head-coach changes a year, rare midseason firings, interims, hires), trait effects on simulated stats, caps, job offers declined / accepted, firing, AD warnings, skill tree, second trait, coordinator hire, save round trip + old-staff migration, studio pregame matchup; with outdir: skill tree, carousel, offers, badges (portrait + landscape)
NODE_PATH=$(npm root -g) node tools/qa/highlights.js web/index.html /tmp/gl-hl   # highlights (08x) + Saturday Studio (04g): bot game → clips captured, ranked, size-capped; studio show auto-play once per week; 3D playback (TV + slow-mo replay angle); season sim to the Heisman finalists, tracker and ceremony (harness: user's sims forced to wins + a printed minimal QB stat bump so the winner's reel runs); landscape + portrait frames
NODE_PATH=$(npm root -g) node tools/qa/players.js [web/index.html] [outdir]   # players (04i) + transfer portal (04j): two seasons through both portal windows; FBS rosters touched 20–35%, entry rate, stars and placement, a bidding war (CPU counters, NIL accounting), injuries per team-game / weeks / season-enders, the four-game redshirt rule at the rollover, a WR→CB position change (translation + learning period), progression ranges, breakouts, FBS strength drift vs the step-4 baseline, stat leaders, save round-trips; outdir: portal board, bidding war, Medical, Training, development report (portrait + landscape)
NODE_PATH=$(npm root -g) node tools/qa/records.js [web/index.html] [outdir]   # record books (04k): pre-dynasty marks ordered school ≤ conference ≤ national, a forced record-breaking game (live broadcast graphic, record book, post-game tag, news), three simulated seasons (records broken per level, career leaders, season log with champions, head-to-head, bowls, coaching leaders, record/milestone news), a forced Hall of Fame induction, a retired number never worn or handed out again, old-save backfill, the development report waiting for Home, save growth (record-book share per season, whole save after season 1); outdir: record book, in-game alert, History, Hall of Fame + retired numbers, Program wall (portrait + landscape)
```

Each takes an optional path to the built page (default `web/index.html`) and a team abbreviation (default UGA).
Pages from `_boot.js` get the QA flag `window.__QA2D__`: the game draws with its 2D fallback renderer, because headless
Chromium renders WebGL in software (slow). `threed.js` and `shots.js` open their pages with `{gl3d:true}` to test the real
3D broadcast view, the only art style players see.
3D graphics quality (08v): Auto picks a preset from the device and adapts to frame time; in a 3D page, `g3Quality('ultra',{hold:true})`
(or 'perf' / 'bal') pins a preset with adaptation off, `g3Quality()` returns to the setting, and `g3Stats()` lists the preset, rung, passes and draw calls.
Exit code is 1 when a page error was thrown. Look at screenshots with an image viewer (or the Read tool).

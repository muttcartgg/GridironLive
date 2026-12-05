# Gridiron Live

A college football dynasty game for iPhone, presented like a TV broadcast in 3D.

- **On the field (v5):** a 50-play playbook (32 pass concepts, 18 runs including options, jet sweeps, reverses and a flea flicker), playable defense with six coverages, a floating joystick for ball carriers and defenders, juke/spin/truck/hurdle/dive buttons, drag-to-aim passing where the camera leads downfield, receivers who keep working after their routes end, zone and man coverage that reads the play, fumbles, big hits, fairer penalties, a real-time college clock with AI timeouts, and celebrations after touchdowns.
- **Broadcast (graphics only, no commentators):** a pregame show (tale of the tape, keys to the game, matchup spotlight) and a halftime report (linescore, team stats, leaders), a kickoff intro card, play result cards, 3rd/4th-down and red-zone graphics, a drive tracker, end-of-quarter linescores, an out-of-town score ticker, player cards, a Heisman tracker, win probability and 4th-down odds, a decibel meter, instant replay with slow-mo, dot tracking and a telestrator, a social feed, and a customizable score bug.
- **Stadium:** animated crowds that bounce, thin out in blowouts and wear student-section themes, cheerleaders, a mascot, the chain crew, coaches who react, fireworks at night, field storming, rivalry trophy presentations, turf wear, muddy uniforms, snow that builds up, afternoon games that turn into night, and signature turf colors.
- **Your program:** all 265 Division I programs (138 FBS, 127 FCS) in their 25 conferences for 2026, with FBS and FCS Top 25 polls, conference title games, the 12-team CFP, a full bowl season, the 24-team FCS playoff and the Celebration Bowl. Also rivalry trophies, the Heisman race and awards, the transfer portal, NIL money, Signing Day, redshirts, early draft declarations, coordinators, facilities, XP, injuries, morale, front-office decisions, the coaching carousel, and school records.
- **Leagues:** all of FBS and FCS (team colors, real rivalries, strength based on recent results), 32 original schools, or your own team pack. Team packs can include real rosters.
- **Saves:** 5 slots (compressed), autosave at every snap, resume a game mid-play, backup files (Files app) and save codes.

## Step 7D: play it with a controller
- A PlayStation (DualSense / DualShock), Xbox or MFi controller plays like a console college game. PlayStation glyphs by default; Settings › Controller › Button glyphs: Auto (reads the controller), PlayStation or Xbox.
- **At the line:** ✕ snap · □ audible (✕ ○ □ △ or the d-pad pick one of your four slots) · △ hot route and ○ motion (press the button, then the receiver's button, then pick from the bar) · R1 protection (slide left / right, max protect, RB chip) · L1 hard count · R2 kill call · d-pad ↑ Adjust · L2 change the play · touchpad timeout · Options pause.
- **Passing:** a button floats over every receiver (✕ ○ □ △ R1), in 3D and 2D. Press for a touch pass, hold for a bullet (Settings › Pass style can make every throw a bullet); L1 + button lobs, L2 + button throws low; R2 scrambles; R3 throws it away; a right-stick flick still throws that way.
- **Ball carrier:** R2 sprint (faster, burns stamina) · right stick ↔ juke, ↑ truck, a half turn spins · ○ spin · △ hurdle · □ dive (the QB slides) · R1 stiff arm · L1 protect the ball · ✕ burst · L2 pitch on options. The touch moves' cooldowns apply.
- **Defense:** at the line ○ switches (nearest the ball, then cycles; tilt the stick to pick a direction), □ the coordinator's picks, △ the defensive Adjust menu, R1 / L1 shift the line and the linebackers. After the snap ○ switch, ✕ tackle, □ dive or swat, △ play the ball, R1 strip, R2 sprint, a right-stick flick up is the hit stick.
- **Menus everywhere:** the d-pad or left stick moves a gold focus ring, ✕ selects, ○ backs out, L1 / R1 switch tabs (hub views, call-sheet tabs, Playbook filters, the creator's players), L2 / R2 page, the right stick scrolls. Key buttons show their glyph (✕ Snap, L2 Change, △ Adjust) and a legend over the snap bar says what the buttons do right now.
- Touch keeps working: touch the screen and the on-screen buttons come back; press a button and the controller UI returns.
- **On iPhone:** hits, sacks, touchdowns and turnovers rumble in the controller (GCController haptics through Core Haptics; the phone buzzes when the controller can't), the light bar wears your team colour, and a DualSense's R2 stiffens as your sprinting player tires (Settings › Controller: Controller vibration, Adaptive triggers, Stick deadzone). The touchpad click is forwarded to the game.
- QA: `tools/qa/gamepad.js` drives a fake DualSense through every control above.

## Version 14.2: TV networks and postseason score bugs
- Four fictional networks carry the games, each with its own score-bug package: **GLN** (the flagship: team-colour bar, logos standing proud, the mascot in brush script), **PYLON** (the national afternoon window: slanted white tiles, logos on team-colour blocks, a pylon-orange clock tile, mascots in collegiate block caps), **CHALK** (the conference network: one team per row, the mascot written big, a slate clock column with the play clock standing full height) and **hashmark+** (streaming: one smoked pill, team-colour underlines, lime possession dot and play clock, sentence case).
- Games are assigned like a TV contract: both teams ranked, a rivalry, or primetime with a ranked or power-conference team → GLN; other ranked teams → PYLON (CHALK for a noon league game); power-conference league games → CHALK; FCS, buy games and small nonconference games → hashmark+. The CFP and the title game are on GLN; major bowls and conference title games on PYLON or GLN; Group-of-Five title games on CHALK.
- The mascot name is written out beside each logo (Kaushan Script, or Graduate on PYLON) in the team's secondary colour where it reads, sized down to fit, never cut. Touchdowns sign it too.
- Postseason dress on any package: a strip on the bug's inner edge with the bowl name (bronze and gold foil), the playoff round (black and silver, gold play clock: "First Round", "Quarterfinal · <bowl>", "Semifinal · <bowl>"), the title game (gold) or "<Conference> Championship".
- "Live on <network>" in the pregame show, the kickoff card and the next-game card; the network's tag in the corner (top right with the bug at the bottom). Settings › Broadcast › Scorebug: Auto (by network) or any one package. Old "broadcast package" choices map onto the networks.

## Version 13.3: broadcast type
- Score bug restyled like a TV college-football bug, same size and place: a heavy, slightly condensed sports face (Barlow Semi Condensed 700/800) for team names, scores, clock and down, with ordinals in smaller caps (2ND, 4TH & 2); team-colour panels with a fine grain, a top-lit gradient and a bright top edge; bigger logos that stand a little proud of the bar; timeout dashes under the team name beside the record; a dark clock module with crisp etched rules and a yellow play clock.
- The same face replaces League Gothic as the display font across the menus, banners and cards (League Gothic stays only for paint in the 3D stadium). Long play names, pregame team names and banner titles step down to fit.

## Version 13.2: TV scoreboard and broadcast menus
- New score bug: a TV scoreboard bar along the bottom centre in landscape (a compact bar across the top in portrait) with a game tag, both teams' tiles (logo or monogram, rank, abbreviation, record, score, timeout bars, possession football), the quarter, game clock and play clock (red at :05), and the down and distance with the ball spot. The old strip under the bug is folded in; stamina shows once it drops below 90%, wind from 10 mph.
- Takeovers inside the bug: score flips with a flash of the team colour, a touchdown wipe with the logo, 1st down, a yellow flag slide-out with the foul, timeout (the used bar flashes out), two-minute warning, end of quarter, turnovers and replay reviews. Settings › Score bug in landscape: Bottom (default) or Top.
- Menus restyled as a broadcast graphics package: League Gothic and Libre Franklin, a lower-third team header with the head coach (tap "Add your name"), record, conference record and rank, plain resource labels, a painted night-stadium backdrop, a scores ticker on the hub, panels with title bars, one bevelled button family.

## Version 12: 3D broadcast only

- The Pixel style is gone: 3D broadcast is the one art style, and every dynasty switches to it once. The title screen and menus use the broadcast theme. Without WebGL 2 (or if 3D can't start) the game shows the 2D HD view, with one notice.
- Polish: control tips sit under the score bug and clear away for result graphics; win odds never read a flat 0 or 100%; standings and the schedule fit a phone without scrolling sideways; the final score's dash sits between the scores; roomier box score, bracket and coach's picks.
- Smaller app: the Pixel renderer, sprites, theme and fonts (about 155 KB) are removed.

## Version 11.1: smooth pixel scrolling

- Pixel style: the field no longer jumps a whole art pixel at uneven intervals when the camera follows a play sideways. The art buffer is shifted by the camera's sub-pixel remainder, and players, the ball and overlays are drawn at whole device pixels, so everything glides.

## Version 11: 3D broadcast style

- Settings › Graphics › Art style › 3D broadcast: a WebGL (three.js r170) presentation with a two-tier stadium bowl and an animated crowd, a live scoreboard, painted lines and end zones, day/dusk/night lighting with sun shadows, rain and snow.
- Cameras: TV sideline, kickoff/punt, behind-the-kicker for field goals and extra points, and a low replay/TD camera. TV-style blue and yellow lines are painted on the turf; the Arcade aim arc and receiver badges work through 3D screen↔field mapping.
- 3D athletes sized by height, weight and position, with team uniforms (glossy helmets, numbers, stripes), blended animation, signalling officials, a thrown flag and a spiralling college football. The menus and HUD use the broadcast theme.
- Without WebGL 2 it falls back to Pixel (v12: to the 2D HD view).

## Version 10: Pixel art

- Pixel is the default style: hand-made pixel sprites with three builds and a full animation set, a pixel field, stadium and crowd, pixel overlays and kick view, and a fixed, pixel-snapped camera.
- Every screen, from the HUD and play calling to the menus, banners and broadcast cards, uses the same pixel theme with crisp pixel fonts (Silkscreen, Tiny5 and a small original symbol font).

## Version 9: Arcade feel and new players

- New players: a skeletal figure with football proportions (broad pads, smaller helmet, thick legs; linemen bulkier, DBs leaner), shaded uniforms from the scene light, and keyframed animation that blends between states — run cycles tied to ground speed (no foot sliding), dropback and throw, catch, jukes, spins, stiff arms, hurdles, dives, blocks, tackles, falls and get-ups, celebrations. Officials use the same figure.
- Arcade controls (default): pull back anywhere to throw, with a dotted arc that lands on the receiver's lead spot, or tap a receiver's badge for a bullet (badges show how open he is). Runners go upfield on their own: drag to steer, flick to juke or spin, tap to burst, stiff-arm or hurdle, two fingers to dive. On defense your man plays his assignment until you drag; tap to switch, flick at the carrier to dive. Settings › Controls & camera › Controls: Simulation keeps the joystick and move buttons.
- Steady side-view camera: fixed zoom per orientation, one small pull-out on passes, smooth horizontal follow. Crisper starts, cuts and stops for everyone, with even-game stats still realistic (about 4.6 yards per carry, 66% completions, 7.3 yards per attempt).
- A one-time tip the first time each control comes up (Settings › Controls & camera › Control tips).

## Version 7.8: editorial pass

- The hub has six places to go, in a tab bar at the bottom (a rail in landscape): Home, Team (Roster, Stats), Season (Schedule, Rankings, Playoff, News, League), Recruiting, Program and More (Settings, How to play).
- Home is a dashboard: this week's game, any decision waiting on you (no more popups), your season at a glance, this week's news and recruiting. League-wide cards moved to Season › News.
- Settings in eight sections (Gameplay, Controls & camera, Graphics & sound, Broadcast, Rosters & data, Saves & backups, Accessibility, About), with the rarely used options under More and switches for On/Off settings.
- A short tour on first launch, a rewritten How to play, loading placeholders for saves, quieter toasts, consistent buttons, labels and pressed states, and haptics that follow the Haptics setting.

## Version 8: polished and lighter

- One cohesive design: a bottom tab bar (side rail in landscape) — Home · Team · Season · Recruiting · Program · More — a focused Home dashboard, Settings in clear sections with switches, rewritten text, fewer popups, a short first-run tour.
- Lighter play calling (Retro Bowl feel): a 30-play Core playbook by default in three groups (Run · Pass · Special) with big cards, three Coach's picks and one-tap Repeat; simple defense calls (Coach's call, Base, Cover 3, Cover 2, Man, Blitz, Prevent, Goal line, Sim drive); nothing scrolls. Settings › Gameplay › Playbook: Full (112) brings back every play. Tap the field to snap.
- Game feel: about 1 second from whistle to the next play call, tap to skip anything, broadcast-style camera cuts with no jumpy zoom, players jog into formation and turn smoothly, catches meet the ball, early button presses count, an aim marker that shows the receiver's spot, brief hit-stop on big hits.
- Clean field during plays: only the score bug shows while the ball is live; faint routes; bigger selection rings.
- Fight songs (separate file): brass-band versions of public-domain fight songs and each school's band name, your own sounds for any team and moment (Settings › Fight songs › Team sounds), an original march for the rest.
- Fixes: timeout buttons inside both play-call sheets, the pause button no longer covers tabs, and many smaller bugs from an independent test pass.

## Version 7.7: UI polish and real stadium designs

- UI polish: stat comparison bars line up on shared columns; the drive chart is drawn to scale with correct starts, ends and yards; halftime turnovers match the box score; quarter and two-minute cards wait for a dead ball; only one center graphic at a time; the score bug hides after the final; readable route lines for dark-colored teams.
- Real stadium designs (separate file, not in the app): import gridiron-live-2026-stadiums.json in Settings › Rosters & data to draw all 138 FBS home stadiums from their real shape, decks, end-zone seating, seat colors, video board, roof, turf and signature features (hedges, hills, mountain/lake/skyline backdrops, checkerboard end zones, colored turf…), including the kick view. Domes keep the weather out. "Use real stadium designs" setting.

## Version 7.6: Road to Glory

- A player career mode inside a normal league (generated or imported real rosters): create a recruit (QB, RB, WR, TE, LB, CB or S; home state; 2–5 stars; archetype), see your senior-year recap, weigh 5–8 offers, take up to three official visits and commit.
- In games you control only your player — the AI plays everyone else, the camera follows you, and snaps you sit out (and special teams) are fast-forwarded with a sideline overlay.
- Earn the job: game grades, practice evaluations and coach trust move you up the depth chart; XP buys skill points; NIL deals unlock as your profile grows; national awards and the Heisman are in play.
- Declare for the NFL draft after your junior season or come back for your senior year; the career ends at the draft with a career summary.
- The career hub replaces the coach hub in this mode (player card, ratings, depth chart spot, next game, goals, NIL, grades, draft projection).

## Version 7.5: uniform and team builder

- Uniform editor (Program tab or any team page): Home, Away, Alternate and Throwback sets — helmet color and finish (matte, gloss, chrome), facemask, decal style, helmet stripes, jersey, numbers and outline, sleeve stripes, pants and stripe, socks — with a live, turning preview. Used in games, replays, photo mode and retro style.
- Auto-rotation rules per team (home, road, rivalry, primetime, bowl/playoff) or pick before each game; the pregame screen shows both teams' uniforms side by side.
- Create a school (new-dynasty setup or League tab): name, colors, a badge designer, seat colors, end-zone design, turf and midfield badge; it replaces a team you choose with a valid schedule.
- Share codes for a uniform set or a whole school.

## Version 7.4: coach mode and key moments

- Coach mode: you call every play on offense and defense and the AI plays it out with the broadcast camera; 1×/2×/Result speed bar; every decision (PAT, 4th down, penalties, onside) is still yours.
- Key moments: normal drives are simmed fast behind a play-by-play overlay (tap "Take over now" any time), and you get the ball for the moments that matter — red zone, two-minute drills, a close 4th quarter, overtime, goal-line stands and big 4th downs — with a banner explaining why.
- Settings › Gameplay › Play style (Full control / Coach mode / Key moments), also switchable from the pause menu mid-game.
- Fixed: live drives weren't being recorded in the drive chart.

## Version 7.3

- Camera fitted to your iPhone: the app reads the model (iPhone SE through the 17 series; unknown models by screen size) and its safe areas, then sizes the field so players stay the same size on every phone: about 32–40 yards across in landscape (more on bigger screens), sideline to sideline in portrait. The presnap shot frames the whole formation, the drop-back frames every receiver, and your defender stays in the shot. Settings › Camera zoom: Auto (default) or Wide / Normal / Close on top of the fit, with the detected model shown.
- Back up to Files: Settings › Saves › Back up to Files saves this dynasty or all slots as a .json file (iCloud Drive, On My iPhone). Restore from file on the title screen or in Settings puts it in an empty slot or replaces one (the replaced dynasty is kept as that slot's backup).
- Faster launch: only settings and the last-played dynasty load at startup; other slots, backups, custom sounds and roster packs load on demand or in the background.
- Bluetooth controllers (Xbox, PlayStation, MFi): left stick moves, A snaps / selects / tackles, B jukes / switches, X spins / bullet, Y trucks / lob, RB / LB pick a receiver and A throws (or flick the right stick), Start pauses, and the d-pad moves a focus ring through the play-call sheet and menus. Full mapping in Settings › How to play.

## Version 7.3

- Camera fits your iPhone: the app detects your model and its notch or Dynamic Island and sizes the field so players look the same on every phone (Settings › Camera zoom: Auto, plus Wide/Normal/Close).
- Back up to Files: save one dynasty or all slots to Files/iCloud and restore them later (title screen or Settings).
- Faster startup: only your last-played save loads at launch; the others load when you open them.
- Bluetooth controllers (Xbox, PlayStation, MFi): left stick moves, buttons snap, juke, spin, truck, pause; see How to play.
- Real 2026 season mode (with the roster pack): start a dynasty at the current week with every team's real record and results, then play out the real remaining schedule into the title games, bowls and playoff.
- The roster pack now has stats through Week 8 and 57 verified 2026 coordinators at 30 top programs, each with traits.
- CPU quarterbacks read short and intermediate routes first, take deep shots in the right situations and get sacked at a realistic rate (about 29% deep throws and 6% sacks in testing).
- Replay can overturn fumble, sideline-catch and goal-line calls when the call on the field was wrong.
- The 10-second runoff late in each half.

## Version 7.2

- Real player photos for imported rosters: headshots load from ESPN when you're online (links only, nothing is stored in the app) on the roster, player sheet, team pages, stat leaders, in-game player cards, studio shows and award cards; players without a photo, or offline, get a team-color avatar with their number. Settings › Rosters & data › Show real player photos.
- Five dynasty slots instead of three. Importing a save code picks the first empty slot and warns before replacing one.

## Version 7.1 (polish)

- "Sim the rest" plays out the remaining points as drives, so the box score, player and season stats, drive chart, play-by-play and linescore are complete (ties go to a simulated overtime).
- A resumed game keeps its play-by-play log and drive chart.
- Draft: no school gets more than 14 players drafted in a year (top programs usually 9–14).
- Real-roster pack: kickers and punters are rated realistically (best around 90, typical FBS starters 70–83).
- Coach's picks each give a different, specific reason.
- HB passes complete about half the time.
- Uniform clash check: when both teams' jerseys or helmets are too similar, the road team switches to a contrasting set.
- Your defender keeps his highlight ring during CPU interception and fumble returns.
- Penalties: a block in the back cuts the return yards back to the foul spot in the stats; offsetting fouls on a kick mean a re-kick.
- The score ticker shows imported logos.

## Version 7 (final check)

- An independent test pass: full games with strong, weak and FCS teams, six full seasons, imported real rosters, v6.1 saves (including a game in progress) loading and continuing, and every hub and offseason button clicked in portrait and landscape — no errors or stuck screens.
- Fixed: the replay controls ran off the screen in portrait; far too many juniors declared for the draft (about 110 a year now); Settings › How to play matches the new play-call sheet; the pause button stays reachable while picking a play.

## Version 7 (part 17): development, awards, draft and simulation

- Player development: small weekly gains for players who play, offseason growth by class year, development trait, potential, coach traits and training; the real 4-game redshirt rule with an auto-redshirt option; slower growth after injuries; targeting suspensions carry into the next game under the 2026 rules.
- Awards: Heisman finalists and ceremony, the Maxwell, Walter Camp, Davey O'Brien, Doak Walker, Biletnikoff, Mackey, Outland, Rimington, Bednarik, Nagurski, Butkus, Thorpe, Lou Groza, Ray Guy and Broyles awards, Coach of the Year, All-America and Freshman All-America teams, all-conference teams and conference players of the year.
- NFL draft: early declarations, a mock draft board during the season, a 7-round, 224-pick draft and draft counts per program (they help recruiting).
- Simulation: about 27–28 points per game for FBS teams, a home edge of about 2.5 points, lower scoring in bad weather, and realistic stat leaders (about 4,300 passing, 1,500 rushing and 1,500 receiving yards, 14 sacks, 7 interceptions).
- Record book (game, season and career records), Hall of Fame and program timeline.
- Smaller, faster saves: about half the size, saving in well under a second; old saves load as before.

## Version 7 (part 16): transfer portal, NIL and coaching career

- Every team has a head coach, offensive and defensive coordinators with ratings, contracts and 1–2 signature traits (Turnover Specialist, QB Whisperer, Offensive Guru, Air Raid, Run Game Architect, Defensive Mastermind, Pass Rush Guru, Special Teams Ace, Recruiter, Portal King, Developer, Motivator, Clock Manager, Disciplinarian…) that matter in live games, simulated games and the season. The roster pack adds the real 2026 head coaches and Alabama DC Kane Wommack (Turnover Specialist); the app itself keeps generated names.
- Coaching career: contract, athletic director target with a hot-seat meter, coach XP and a skill tree, coordinators who get poached when they win, and a carousel where CPU schools fire, retire and hire.
- One yearly player budget (revenue sharing + NIL collective) on the Program tab for retention deals, portal offers and recruiting pitches.
- 2026 transfer portal rules: one January window (Jan 2–16) plus a window after a coaching change; players enter over playing time, morale, money and coaching changes; you get retention offers first, then compete for portal players.

## Version 7 (part 15): season-long recruiting

- About 2,000 prospects every season with composite ratings (2–5 stars, ~30–35 five-stars nationally), national, position and state rankings, real home states, size, hidden true ratings and development traits (gems and busts), and what each one cares about (playing time, contender, pro potential, NIL, close to home, academics, coach stability, exposure, conference).
- Recruit all season: spend weekly hours to scout, contact, pitch, offer and host official visits at home games (the result and the hype matter). Every school recruits against you; prospects commit and sometimes decommit; early signing after Championship Week and Signing Day in the offseason; 247-style class rankings.
- New Recruiting tab: your board, a prospect search, prospect sheets and your class; a recruiting card on Home. "Let my staff handle it" (on by default) recruits for you.
- Freshmen arrive with their true ratings (gems and busts revealed), and development traits speed up growth.

## Version 7 (part 14): the 2026 college landscape

- Every FBS team now plays exactly 12 regular-season games (one bye, its league games, rivalries in Rivalry Week, an FCS opponent for many Power 4 teams); FCS teams play 12 (Ivy League 10).
- 2026 conference formats: 9-game ACC (8 for Boston College, Clemson, Florida State, Georgia Tech and North Carolina), Sun Belt and SWAC divisions, the Pac-12's 7-game round robin plus a flex game; Army–Navy doesn't count in the standings.
- Conference title games pair the top two (division winners in the Sun Belt and SWAC), with head-to-head, common-opponent and ranking tiebreakers, at real neutral sites or the top seed's stadium.
- 35 real bowls with conference tie-ins in date order (6 wins needed, topped up with 5–7 teams). CFP quarterfinals at the Fiesta, Peach, Rose and Cotton; semifinals at the Orange and Sugar; the title game in Las Vegas on January 25. 24-team FCS playoff ending in Nashville.
- Team strengths updated from the 2026 AP poll (48 teams).
- Existing dynasties pick up the new formats at their next season.

## Version 7 (part 13): menus and look

- New design across every menu: deep navy panels with light grain, team-color accents and Barlow Condensed headings; sheets slide up from the bottom in portrait.
- Title screen with animated stadium lights, save slots as team-colored cards, and a "What's new" sheet.
- Team select with search, division and conference chips, and team cards (stars, overall/offense/defense, stadium and capacity, a fit hint).
- Team-colored hub header with record, conference record and AP/CFP rank; a scrollable tab bar with sliding tabs.
- Home tab: next-game card split in both teams' colors with the point spread, win odds, weather and stadium; season progress, top news and quick actions. Matching pregame screen.

## Version 7 (part 12): playbook and play calling

- 112 plays in 12 formations (Shotgun, Pistol, I-Form, Singleback, Empty, Trips, Bunch, Flexbone, Wildcat, Jumbo and more): RPOs, zone read, triple option and midline, QB power and counter, zone, duo, power, counter, trap, toss, jet sweep, speed option, screens, play-action shots, quick game, dropback concepts, goal line, two-minute plays, Hail Mary and trick plays. Option and RPO reads are real: the QB gives, keeps, pulls or throws based on the read defender. Navy, Army and Air Force run option-heavy offenses.
- New play-call sheet: category tabs, formation chips, route-art cards, three Coach's picks with a reason, no-huddle; only the play list scrolls.
- Snap bar: Change · Adjust · SNAP. Adjust holds audibles from the same formation, flip, motion, a hard count (can draw the CPU offside), slide protection and hot routes.
- Defense: 6 fronts × 13 coverages and blitzes, plus a Coach's call.
- Smarter CPU: situational calls, team identity, a real two-minute drill, clock-killing and kneels, 4th-down and two-point decisions by the numbers, and starters resting in blowouts.
- Mismatches look real (a strong team beats a weak one like 45–7, not 63–0); even games: about 4.7 yards per carry, 60–65% completions.

## Version 7 (part 11): 2026 rules, clock and penalties

- Penalties are called during plays: pre-snap fouls (false start, offside, encroachment, neutral zone, delay of game, illegal formation, illegal motion, too many men) stop the play; live fouls (holding, pass interference — offensive is 10 yards under the 2026 rule — grounding, illegal forward pass, ineligible downfield, roughing the passer, targeting, face mask, late hits, unsportsmanlike conduct, block in the back, kick-catch interference, running into or roughing the kicker) drop the official's flag at the spot and are enforced after the whistle. You choose accept or decline when declining could help you; offsetting fouls replay the down; a penalty on the last play of a half gives an untimed down.
- Targeting goes to replay and the player is ejected for the rest of the game.
- Replay reviews of goal-line and pylon touchdowns, sideline catches, fumbles and targeting.
- College clock: out of bounds restarts on the ready signal except inside two minutes of a half; first downs stop the clock only inside two minutes; the two-minute timeout in each half; no back-to-back timeouts.
- Current NCAA overtime: alternating possessions from the 25, two-point tries required from the second overtime, alternating two-point plays from the third.
- Crowd noise: road offenses in loud stadiums get more false starts and slower snaps.
- Settings → Gameplay → Penalties (Normal / Fewer / Off); penalties by type in the box score.

## Version 7 (part 10): live turnovers and special teams

- Interceptions and fumbles are live: the play keeps going, loose balls bounce and roll, players dive for them, and whoever recovers can run it back (pick-sixes and scoop-and-scores happen naturally). You steer the returner when your team makes the play.
- Playable kickoffs: deep, squib or onside; touchbacks and fair catches inside the 25 go to the 25; you return kicks behind a wall of blockers. The CPU tries onside kicks when it trails by 9–16 late.
- Playable punts: gunners, coffin-corner and rugby punts, fair catches (tap), muffs, downed punts and rare blocks; punt touchbacks go to the 20. The best leg punts and the most accurate kicker kicks field goals.
- Rare blocked field goals and extra points, and the 2026 fair catch kick (a free kick for 3 after a fair catch).
- Special-teams stats in the box score: return yards, punts and average, touchbacks, fair catches, field goals, blocks, forced and recovered fumbles, interception return yards.

## Version 7 (part 9): passing and coverage

- Throwing: accuracy from the QB's accuracy rating, worse under pressure, on the run and near his max range; arm strength sets ball speed and distance. Bullets are fast and flat; lobs float over underneath defenders but give DBs time. Underthrown balls get undercut; long balls sail.
- Tipped passes at the line (more against short QBs) and deflections that pop up for anyone to catch.
- Catching: contested catches decided by hands and strength against coverage and ball skills, drops on bullets, big hits and bad weather, and toe-tap catches at the sideline and end line.
- Coverage: press jams, defenders a step late when a good route runner breaks, trail technique, real zone depths with pattern-matching, safety help, a QB spy, and linebackers and safeties biting on play-action based on awareness.
- 13 defensive calls (Cover 0, 1, 1 Spy, 2, 2-man, Tampa 2, 3, 4, 6, fire zone, A-gap and corner blitzes, prevent); the CPU picks them by situation. In tests: about 60–68% completions, 7–8 yards per attempt and 2.5–3% interceptions.

## Version 7 (part 8): score bug, broadcast graphics and sound

- Passing camera: on pass plays the camera keeps your QB and his target in view together (the deepest receiver during the dropback, your aim point while aiming, the landing spot in the air), zooming out only as far as needed, in portrait and landscape.
- Rankings: the AP and CFP Top 25 now have a stats table you can swipe sideways — record, conference record, strength-of-schedule rank, best win, worst loss, record vs Top 25, power rating, and points for/against per game.

- New TV-style score bug: logos (imported) or team-colored monograms, ranks, records, timeout pips, possession football, quarter, game clock and play clock; scores slide in with a sweep; the down-and-distance strip turns red in the red zone.
- Big-moment graphics in team colors: touchdown, pick six, two-point, safety, interception, fumble, turnover on downs, field goal good/no good; first down, red zone, 3rd/4th down and turnover chips; two-minute, end-of-quarter, halftime and final cards with linescores.
- Less clutter: smaller player cards that hide after a few seconds, a decibel meter only when it's loud, and short tips that fade.
- Win probability bar with both team colors, a game-long history line and swing callouts; shown at key moments (or always, or off) and in the pause menu.
- Pregame and halftime shows and the final card rebuilt as a TV package (tale of the tape, keys to the game, top performers).
- Sound: crowd that swells on third down and big plays, a stadium horn after touchdowns, a sharper whistle, bass thumps on big hits, and a drumline cadence during breaks. New athletic font (Barlow Condensed, OFL).

## Version 7 (part 7): movement, blocking and tackling

- Real momentum: acceleration from agility and weight, top speed from speed; sharp cuts cost speed, reversals plant first. Your ball carrier is a little more responsive than the CPU's.
- Fatigue builds with sprinting, contact and snaps (stamina sets the rate) and recovers between plays; tired starting backs, receivers and defensive linemen sit for a play or two while the next man up plays.
- Blocking battles resolve over time: pass rushers use bull rushes, swims, rips, speed rushes and spins based on their ratings; free blockers double-team the best rusher; run blockers climb to linebackers.
- Tackling depends on angle, closing speed, weight and ratings: arm tackles miss more, broken tackles make the runner stumble, gang tackles finish, and big backs fall forward. New tackles-for-loss and broken-tackle stats.
- Fixed an overtime bug that could run the end-of-game code repeatedly.

## Version 7 (part 6): rankings overhaul

- AP Top 25 that moves like real voters: wins hold or move you up (more for ranked and road wins), losses drop you by how bad they were (a loss to an unranked team costs about 12 spots; a close loss to a top-10 team about 3), teams with fewer losses generally rank higher, unbeaten Group of 5 teams usually sit behind one-loss Power 4 contenders, and head-to-head always counts. Preseason poll from prestige, roster and last year's final poll. Same logic for the FCS Top 25.
- CFP committee rankings from Week 10 on, rebuilt weekly from résumés (record, schedule strength, wins over ranked teams, bad losses, conference titles).
- 2026 playoff selection from the final CFP rankings: the four Power 4 champions and the best Group of 5 champion get automatic bids, Notre Dame is in if it is in the top 12, and seeds follow the rankings (top 4 get byes, 5–8 host the first round).
- Rankings tab: AP / CFP switch with movement arrows, résumé notes and playoff seed tags.

## Version 7 (part 5)

- Stadium: lower and upper decks with aisles and rails, team-colored sections, a club level with suites that light up at night, a press box with the school name, glowing light towers, end-zone stands with the band, and both team benches with players and coaches in headsets.
- Ribbon boards in team colors scroll the school name, score, down and big-play messages.
- The crowd reacts to touchdowns, turnovers, sacks and big plays, goes quiet when the visitors score, does the wave, lights up phones at night and stripes the stadium for rivalry and primetime games.
- Smoother broadcast camera that leads passes and runs; prettier kick view with sky by time of day.
- Settings → Graphics → Graphics quality (High / Battery saver).
- Rankings: a team that beat a team with the same or a worse record is always ranked ahead of it.

## Version 7 (part 4)

- New player models: helmets with stripes, face masks, decals (or the imported logo) and gloss; shoulder pads; jerseys with numbers that face the right way; pants stripes, socks, cleats, gloves, visors and sleeves; body size from each player's real height and weight.
- New animations: stances, a speed-scaled running stride, backpedals, QB drops and throws, hands up for catches, ball tucked to the sideline, jukes, spins, trucks, hurdles, dives, blocks, wrap tackles, falls and getting up. Shadows follow the stadium lighting.
- A better football that spirals, tips with its arc and wobbles on bad throws.
- A 7-person officiating crew that moves with the play and signals touchdowns, first downs and incompletions, spots the ball and throws yellow flags (Settings → Graphics to hide them).

## Version 7 (part 3)

- New field: mowed-grass stripes, college markings (block numbers with arrows, hashes and yard ticks, 3-yard line, stars at the 25s), end zones in the home team's colors with the school name (Tennessee's checkerboard and a few striped end zones), a midfield badge (or the imported logo), 2.5D goal posts with wind ribbons, and TV-style line of scrimmage and first-down lines.
- Lighting by kickoff time: crisp daytime, warm sunset with stadium shadow, darker night games with light pools; muddy, glossy rain games and snow that builds up.

## Version 7 (part 2)

- Real 2026 rosters and logos as a separate file you import (it is not built into the app): every FBS and FCS program, about 28,000 players with numbers, positions, class, height, weight and hometowns, rated from their real 2025–26 stats. Logos are links that load when you're online; offline, the game's own badges show.
- Settings → Rosters & data → Import rosters & logos: pick the JSON file from Files (or paste it), check the preview, then apply it to your current dynasty and/or save it for new dynasties. You can also import your own custom players and export your roster as JSON. See docs/PACKS.md.
- Imported logos appear on team badges and the score bug (turn them off in Settings).
- Fixed: a win could be saved as a loss (score flipped) in neutral-site games such as conference title games, bowls and the playoff.

## Version 7 (part 1)

- Realistic win probability: a point-spread model that uses the score, time left, field position, down and distance, timeouts, team strength and home field.
- The playbook fits on screen and scrolls with a finger in portrait and landscape.
- Deeper ratings: every player now has 14 ratings (speed, agility, strength, awareness, throw power, throw accuracy, catching, route running, ball carrying, blocking, tackling, coverage, block shedding, stamina) plus height and weight. Rosters are deeper (51 players, up to 60). Existing saves are converted automatically.
- Groundwork for the next parts: an event system for on-field effects, a settings registry, separate style sheets, and automated test scripts in tools/qa.

## Version 6.1

- Opponent stats are tracked for simulated drives too, so halftime and post-game numbers are complete for both teams.
- Redesigned bottom score ticker: every out-of-town game has its own kickoff time, so you see upcoming, live and final games with ranks, team colors and quarter/clock; upset alerts; Heisman and Top 5 headlines.
- The bottom score bug option now sits cleanly above the ticker.
- Rankings tab: Top 25 with record vs Top 25, best win, strength-of-schedule rank and power rating, plus others receiving votes; an All teams view of every FBS or FCS team; and a Results view of every game, by week, with filters.
- Better polls: ranked teams that win can't fall more than two spots, and head-to-head results break near-ties.
- New Playoff tab: a full 12-team CFP bracket (projected from today's rankings during the season, live in December) with seeds, bowl names, scores and the champion, plus bubble watch, every bowl result and the FCS bracket.
- The build workflow now publishes the .ipa as a GitHub Release.

## Version 6 additions

**Gameplay:** hot routes (tap a receiver after picking a play), pre-snap motion, no-huddle (repeat your last play instantly), bullet and lob throws, real wind that pushes passes and kicks, in-game injuries with backups stepping in, gameplay sliders (your QB accuracy and run blocking, CPU coverage and tackling, injury frequency), iPhone haptics, a coin toss where you call it and choose to receive or defer, and the CPU icing your kicker late.

**Game tools:** box score, play-by-play log and drive chart in the pause menu, post-game player grades and drive chart, uniform choices (traditional, home colors, road whites, alternate dark, color rush), helmet decals, position body types, and a photo mode with camera control and filters.

**Dynasty and menus:** poll movement arrows, national stat leaders, a trophy case, a game of the week, Quick Play exhibitions between any two programs, automatic save backups you can restore, larger text and color-blind friendly colors.

**Broadcast polish:** team records on the score bug, a points flyout and count-up, a running-clock indicator, scoring-drive and turnover-margin graphics, a broadcast penalty card, punt result cards, a player's game line after big plays, a fourth-quarter moment, a final score graphic with the linescore, championship celebrations, a go-ahead-score slow-mo, upset alerts and headlines in the ticker, temperature and attendance, the offense's formation and personnel shown on defense, the coverage you faced on pass results, on-field line-to-gain and down-and-distance graphics, a field goal range line, pylons, a ball trail and height-based shadow, camera flashes in the stands at night, a score bug entrance, a network bug, a splash screen, smoother menu transitions and tap feedback.

## Play it right now (no install)

Open `web/index.html` in Safari or any browser. In Safari on iPhone, tap Share, then **Add to Home Screen**, and it runs full-screen like an app.

## Build the .ipa (free, from your phone or a computer)

You can't build iPhone apps on Linux or Windows, so this project uses GitHub's free macOS build machines:

1. Create a free GitHub account if you don't have one, then create a new **private** repository.
2. Unzip `gridiron-live.zip`, open the `gridiron-live` folder, and upload **what's inside it** (the `ios`, `web`, `src`, `tools`, `docs` and `.github` folders plus `README.md`) to the repository, keeping the folder structure. On github.com use **Add file → Upload files** and drag the folders in. The `.github` folder is hidden on Mac and iPhone; if it doesn't upload, create `.github/workflows/build-ipa.yml` with **Add file → Create new file** and paste its contents.
3. Open the repository's **Actions** tab. The **Build IPA** workflow runs on every push, or you can start it with **Run workflow**. It takes about 5–10 minutes.
4. When it finishes, open your repository's **Releases** (right side of the repo page, or `/releases`) and tap **GridironLive.ipa** under "Gridiron Live (latest build)". That downloads the .ipa directly, even on iPhone. (The same file is also in the run's Artifacts as a .zip.)
5. Install it with your sideloading tool, such as Sideloadly or AltStore. They sign the app with your Apple ID during install.

Notes:
- With a free Apple ID, sideloaded apps expire after 7 days. Re-install, or let AltStore refresh it, to keep playing. Your save is kept as long as you don't delete the app.
- macOS build minutes on GitHub are limited on private repositories, but one build uses only a few.

## Making changes

Edit files in `src/` (the page is `src/index.html`; the code is in `src/js/`), then run:

```
python3 tools/build_web.py
```

That rebuilds `web/index.html`, the file the app ships. Push it, and GitHub builds a new .ipa.

See `docs/ARCHITECTURE.md` for how everything fits together.

## Controls

| Action | How |
|---|---|
| Call a play | Pick from **Pass**, **Run** or **Special**, or tap **Coach's pick**, then tap **Snap** (**Flip** mirrors it) |
| Throw | Drag backward from anywhere, then release. The circle shows how accurate the throw will be. |
| Bullet pass | Tap a second finger while dragging, or turn on **Bullet** |
| Scramble | Tap the field before throwing, or **Run** |
| Move a ball carrier | Put a finger down anywhere and drag (floating joystick) |
| Moves | **Juke ▲ / Juke ▼ / Spin / Truck / Hurdle / Dive**; on options, **Pitch** |
| Defense | Pick a coverage. Drag to move your player (gold ring). **Tackle** dives at the carrier or plays the ball in the air. **Switch** takes the defender nearest the ball. Tap any defender before the snap to control him. |
| Celebrate | Tap **Celebrate** right after a touchdown |
| Replay | Tap **Replay** after a big play; turn on dot tracking or draw with the telestrator |
| Kick | Tap to lock direction, tap again to lock power |
| Timeout | **Timeout** button before the snap while the clock is running |
| Pause / sim to final / save & exit | Pause button, top-left |

## Real names

New all-of-Division-I dynasties place a handful of well-known 2026 players on their teams (for example Keelon Russell and Ryan Williams at Alabama, Julian Sayin and Jeremiah Smith at Ohio State, Arch Manning at Texas). Everyone else is generated. Edit any name in the roster editor, or import a team pack with full rosters. Social accounts are fictional.

## Team packs and real rosters

In the League tab, **Export team pack** gives you the current league as text. Edit it, or write your own, and **Import team pack** to apply it. Each team can include a `roster` list such as `{"name":"First Last","pos":"QB","num":7,"yr":"JR","ovr":4}`. Positions like EDGE, OT, DT and FS are understood, and empty spots are filled with walk-ons. On the new-dynasty screen, **Load a team pack** starts a dynasty with your pack.

## Credits

Save compression uses lz-string by pieroxy (MIT License, see `tools/LZ-STRING-LICENSE.txt`).

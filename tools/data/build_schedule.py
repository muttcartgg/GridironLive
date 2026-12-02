#!/usr/bin/env python3
"""The real 2026 schedule, game sites, team locations (for the climate model) and rivalries for the Gridiron Live roster
pack (NOT shipped with the app).

  python3 -I tools/data/build_schedule.py [pack.json]
      patches an existing roster pack (default /home/claude/packs/gridiron-live-2026-rosters.json): copies it to
      <name>-v1.json first (only if that backup does not exist yet), then rewrites "schedule", "rivalries" and each team's "loc".
  build_pack.py calls schedule_section() / rivalries_section() / team_locs() when it writes a full pack.

Inputs (cfbfastR-data): schedules/parquet/cfb_schedules_2026.parquet (every 2026 game with an FBS team, CFBD) and
team_info/parquet/cfb_team_info_2026.parquet (home venue latitude/longitude/elevation/time zone/dome).

schedule (fmt 2) rows: [week, home, away, homePts|null, awayPts|null, flags, 'MM-DD', tag, ko, site, realWeek]
  week   CFBD's week (1-15; week 1 holds Week 0 and Labor Day weekend): unchanged from fmt 1, so older app builds still read it.
  realWeek the real week number: 0 = Week 0 (Aug 29), 1 = Labor Day weekend ... 13 = Thanksgiving weekend, 15 = Army-Navy,
         from the local date (Tuesday..Monday around a Saturday). fmt 2 builds index weeks by it.
  flags  1 neutral site, 2 conference game, 4 final
  'MM-DD' the local date at the stadium; ko the kickoff in minutes after midnight ET on that date (-1: time not set yet)
  site   index into schedule.sites ([name, place, lat, lon, elevation ft, time zone, roof]) for a game away from the home
         team's stadium, else -1
schedule.cal: the Saturday of each week number (cal[0] = Week 0).
rivalries: [{a, b, name, trophy, week, when, annual, conf, site}] - the traditional week is where the pair played in 2026
  (when 'last' = Thanksgiving weekend, 'late' = its own Saturday after championship weekend, 'w' a fixed week number).
schedule.rules.protected: annual conference opponents (SEC 2026-29 annual opponents, Big Ten protected matchups).
team loc: [lat, lon, elevation ft, IANA time zone, roof 'open'|'dome'|'retractable'] for the climate model.
"""
import os, re, sys, json, shutil, datetime as dt
from zoneinfo import ZoneInfo
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('CFBD_DIR', '/home/claude/data/cfbd')
EXTRA = os.environ.get('CFBD_EXTRA', '/home/claude/data/extra')
ET = ZoneInfo('America/New_York')
SAT0 = dt.date(2026, 8, 29)   # Week 0
SLOT_NOTE = re.compile(r'^(FLEX|EARLY|AFTERNOON|NIGHT|LATE|Will be played|TBA|TBD)', re.I)


def norm(s):
    s = str(s).lower().replace('é', 'e').replace('ʻ', '').replace("'", '').replace('&', ' and ').replace('st.', 'state')
    s = re.sub(r'[().\-]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


ALIAS = {'Appalachian State': 'App State', 'Louisiana-Monroe': 'UL Monroe', 'Hawaii': "Hawai'i", 'San Jose State': 'San José State', 'FIU': 'Florida International',
         'UMass': 'Massachusetts', 'Albany': 'UAlbany', 'Penn': 'Pennsylvania', 'Citadel': 'The Citadel', 'Southeastern Louisiana': 'SE Louisiana',
         'UTRGV': 'UT Rio Grande Valley', 'St. Thomas': 'St. Thomas (MN)', 'LIU': 'Long Island University', 'Pine Bluff': 'Arkansas-Pine Bluff',
         'Grambling State': 'Grambling', 'Miami': 'Miami', 'Miami (OH)': 'Miami (OH)'}

# venues away from a team's own stadium (neutral sites, alternates, title-game and bowl stadiums): place, lat, lon, elevation ft, tz, roof
VENUES = {
    'Aviva Stadium': ('Dublin, Ireland', 53.335, -6.228, 30, 'Europe/Dublin', 'open'),
    'Wembley Stadium': ('London, England', 51.556, -0.280, 160, 'Europe/London', 'open'),
    'Mercedes-Benz Stadium': ('Atlanta, GA', 33.755, -84.401, 1000, 'America/New_York', 'dome'),
    'Lambeau Field': ('Green Bay, WI', 44.501, -88.062, 640, 'America/Chicago', 'open'),
    'Nissan Stadium': ('Nashville, TN', 36.166, -86.771, 430, 'America/Chicago', 'open'),
    'TQL Stadium': ('Cincinnati, OH', 39.111, -84.522, 490, 'America/New_York', 'open'),
    'Bank of America Stadium': ('Charlotte, NC', 35.226, -80.853, 750, 'America/New_York', 'open'),
    'Ryan Field': ('Evanston, IL', 42.066, -87.692, 600, 'America/Chicago', 'open'),
    'Cotton Bowl': ('Dallas, TX', 32.779, -96.760, 450, 'America/Chicago', 'open'),
    'Gillette Stadium': ('Foxborough, MA', 42.091, -71.264, 290, 'America/New_York', 'open'),
    'Ford Field': ('Detroit, MI', 42.340, -83.046, 600, 'America/Detroit', 'dome'),
    'MetLife Stadium': ('East Rutherford, NJ', 40.814, -74.074, 10, 'America/New_York', 'open'),
    'EverBank Stadium': ('Jacksonville, FL', 30.324, -81.637, 15, 'America/New_York', 'open'),
    'Lucas Oil Stadium': ('Indianapolis, IN', 39.760, -86.164, 715, 'America/Indiana/Indianapolis', 'dome'),
    'AT&T Stadium': ('Arlington, TX', 32.748, -97.093, 560, 'America/Chicago', 'dome'),
    'Allegiant Stadium': ('Las Vegas, NV', 36.091, -115.184, 2030, 'America/Los_Angeles', 'dome'),
    'Caesars Superdome': ('New Orleans, LA', 29.951, -90.081, 5, 'America/Chicago', 'dome'),
    'State Farm Stadium': ('Glendale, AZ', 33.528, -112.263, 1070, 'America/Phoenix', 'dome'),
    'NRG Stadium': ('Houston, TX', 29.685, -95.411, 50, 'America/Chicago', 'dome'),
    'Hard Rock Stadium': ('Miami Gardens, FL', 25.958, -80.239, 10, 'America/New_York', 'open'),
    'Rose Bowl': ('Pasadena, CA', 34.161, -118.168, 850, 'America/Los_Angeles', 'open'),
    'Camping World Stadium': ('Orlando, FL', 28.539, -81.403, 100, 'America/New_York', 'open'),
    'Raymond James Stadium': ('Tampa, FL', 27.976, -82.503, 30, 'America/New_York', 'open'),
    'Alamodome': ('San Antonio, TX', 29.417, -98.479, 650, 'America/Chicago', 'dome'),
    'Yankee Stadium': ('Bronx, NY', 40.829, -73.926, 50, 'America/New_York', 'open'),
    'Fenway Park': ('Boston, MA', 42.346, -71.097, 20, 'America/New_York', 'open'),
    'Lincoln Financial Field': ('Philadelphia, PA', 39.901, -75.168, 20, 'America/New_York', 'open'),
    'M&T Bank Stadium': ('Baltimore, MD', 39.278, -76.623, 30, 'America/New_York', 'open'),
}

# ---- rivalries: [a, b, name, trophy ('' when the series has none), annual (played every year)] ----
# names and trophies are the series' public names; the game draws its own generic trophy (no real designs or logos)
RIVALRIES = [
    ['ALA', 'AUB', 'Iron Bowl', '', 1], ['ALA', 'TENN', 'Third Saturday in October', '', 1], ['ALA', 'LSU', 'Alabama–LSU', '', 0],
    ['UGA', 'UF', 'Florida–Georgia', 'Okefenokee Oar', 1], ['UGA', 'AUB', 'Deep South’s Oldest Rivalry', '', 1], ['UGA', 'GT', 'Clean, Old-Fashioned Hate', 'Governor’s Cup', 1],
    ['UF', 'FSU', 'Sunshine Showdown', '', 1], ['SC', 'CLEM', 'Palmetto Bowl', '', 1], ['UK', 'LOU', 'Governor’s Cup', 'Governor’s Cup', 1],
    ['MISS', 'MSST', 'Egg Bowl', 'Golden Egg', 1], ['LSU', 'ARK', 'Battle for the Golden Boot', 'Golden Boot', 1], ['LSU', 'MISS', 'Magnolia Bowl', 'Magnolia Bowl Trophy', 1],
    ['TEX', 'OU', 'Red River Rivalry', 'Golden Hat', 1], ['TEX', 'TAMU', 'Lone Star Showdown', '', 1], ['MIZ', 'ARK', 'Battle Line Rivalry', 'Battle Line Trophy', 1],
    ['TENN', 'VAN', 'Tennessee–Vanderbilt', '', 1], ['TENN', 'UK', 'Tennessee–Kentucky', '', 1], ['OU', 'OKST', 'Bedlam', '', 0], ['MIZ', 'KU', 'Border Showdown', '', 0],
    ['OSU', 'MICH', 'The Game', '', 1], ['MICH', 'MSU', 'Paul Bunyan Trophy', 'Paul Bunyan Trophy', 1], ['MICH', 'MINN', 'Little Brown Jug', 'Little Brown Jug', 0],
    ['MINN', 'WIS', 'Paul Bunyan’s Axe', 'Paul Bunyan’s Axe', 1], ['IOWA', 'MINN', 'Floyd of Rosedale', 'Floyd of Rosedale', 1], ['IOWA', 'WIS', 'Heartland Trophy', 'Heartland Trophy', 1],
    ['IOWA', 'NEB', 'Heroes Game', 'Heroes Trophy', 1], ['IOWA', 'ISU', 'Cy-Hawk Series', 'Cy-Hawk Trophy', 1], ['IU', 'PUR', 'Old Oaken Bucket', 'Old Oaken Bucket', 1],
    ['ILL', 'PUR', 'Purdue Cannon', 'Purdue Cannon', 1], ['ILL', 'NW', 'Land of Lincoln Trophy', 'Land of Lincoln Trophy', 1], ['MSU', 'PSU', 'Land Grant Trophy', 'Land Grant Trophy', 0],
    ['NEB', 'WIS', 'Freedom Trophy', 'Freedom Trophy', 0], ['MINN', 'NEB', 'Broken Chair Trophy', '$5 Bits of Broken Chair Trophy', 0], ['MINN', 'PSU', 'Governor’s Victory Bell', 'Governor’s Victory Bell', 0],
    ['OSU', 'ILL', 'Illibuck', 'Illibuck Trophy', 0], ['IU', 'MSU', 'Old Brass Spittoon', 'Old Brass Spittoon', 0], ['OSU', 'PSU', 'Ohio State–Penn State', '', 0],
    ['MD', 'RUTG', 'Maryland–Rutgers', '', 1], ['ORE', 'UW', 'Oregon–Washington', '', 1], ['UCLA', 'USC', 'Crosstown Showdown', 'Victory Bell', 1],
    ['ORE', 'ORST', 'Civil War', 'Platypus Trophy', 1], ['UW', 'WSU', 'Apple Cup', 'Apple Cup', 1], ['STAN', 'CAL', 'Big Game', 'Stanford Axe', 1],
    ['KU', 'KSU', 'Sunflower Showdown', 'Governor’s Cup', 1], ['ISU', 'KSU', 'Farmageddon', '', 1], ['BAY', 'TCU', 'Revivalry', '', 1], ['TCU', 'SMU', 'Battle for the Iron Skillet', 'Iron Skillet', 0],
    ['TCU', 'TTU', 'West Texas Championship', 'Saddle Trophy', 0], ['UTAH', 'BYU', 'Holy War', '', 1], ['ARIZ', 'ASU', 'Duel in the Desert', 'Territorial Cup', 1],
    ['PITT', 'WVU', 'Backyard Brawl', '', 0], ['HOU', 'RICE', 'Bayou Bucket', 'Bayou Bucket', 0], ['COLO', 'CSU', 'Rocky Mountain Showdown', 'Centennial Cup', 0],
    ['COLO', 'UTAH', 'Rumble in the Rockies', '', 0], ['COLO', 'NEB', 'Colorado–Nebraska', '', 0], ['CIN', 'LOU', 'Keg of Nails', 'Keg of Nails', 0], ['UCF', 'USF', 'War on I-4', '', 0],
    ['DUKE', 'UNC', 'Tobacco Road', 'Victory Bell', 1], ['UNC', 'NCST', 'UNC–NC State', '', 1], ['CLEM', 'NCST', 'Textile Bowl', '', 0], ['FSU', 'MIA', 'Florida State–Miami', '', 1],
    ['UVA', 'VT', 'Commonwealth Clash', 'Commonwealth Cup', 1], ['UVA', 'UNC', 'South’s Oldest Rivalry', '', 0], ['BC', 'SYR', 'BC–Syracuse', '', 0], ['PITT', 'SYR', 'Pitt–Syracuse', '', 0],
    ['ND', 'USC', 'Notre Dame–USC', 'Jeweled Shillelagh', 1], ['ND', 'NAVY', 'Navy–Notre Dame', '', 1], ['ND', 'STAN', 'Legends Trophy', 'Legends Trophy', 0], ['ND', 'PUR', 'Shillelagh Trophy', 'Shillelagh Trophy', 0],
    ['ND', 'BC', 'Holy War', 'Ireland Trophy', 0], ['ND', 'MICH', 'Michigan–Notre Dame', '', 0],
    ['ARMY', 'NAVY', 'Army–Navy Game', '', 1], ['AF', 'NAVY', 'Commander-in-Chief’s Trophy series', '', 1], ['AF', 'ARMY', 'Commander-in-Chief’s Trophy series', '', 1],
    ['CSU', 'WYO', 'Border War', 'Bronze Boot', 1], ['NEV', 'UNLV', 'Battle for Nevada', 'Fremont Cannon', 1], ['UNM', 'NMSU', 'Rio Grande Rivalry', '', 0],
    ['SJSU', 'FRES', 'Valley Trophy', 'Valley Trophy', 0], ['BOIS', 'FRES', 'Milk Can game', 'Milk Can', 0], ['SDSU', 'FRES', 'Old Oil Can game', 'Old Oil Can', 0],
    ['USU', 'WYO', 'Bridger’s Rifle', 'Bridger’s Rifle', 0], ['USU', 'BYU', 'Old Wagon Wheel', 'Old Wagon Wheel', 0], ['ORST', 'WSU', 'Oregon State–Washington State', '', 0],
    ['TOL', 'BGSU', 'Battle of I-75', 'Battle of I-75 Trophy', 1], ['M-OH', 'OHIO', 'Battle of the Bricks', '', 1], ['CMU', 'WMU', 'Victory Cannon', 'Victory Cannon', 1],
    ['AKR', 'KENT', 'Wagon Wheel', 'Wagon Wheel', 1], ['BALL', 'NIU', 'Bronze Stalk', 'Bronze Stalk', 0], ['M-OH', 'CIN', 'Victory Bell', 'Victory Bell', 0], ['MRSH', 'OHIO', 'Battle for the Bell', 'Bell', 0],
    ['APP', 'GASO', 'Deeper Than Hate', '', 1], ['GASO', 'GAST', 'Modern Day Hate', '', 1], ['TROY', 'USA', 'Battle for the Belt', 'Championship Belt', 1],
    ['ULL', 'ULM', 'Battle on the Bayou', '', 1], ['ODU', 'JMU', 'Royal Rivalry', '', 1], ['MTSU', 'WKU', '100 Miles of Hate', '', 0], ['FAU', 'FIU', 'Shula Bowl', 'Don Shula Award', 0],
    ['LT', 'USM', 'Rivalry in Dixie', '', 0], ['UTSA', 'TXST', 'I-35 Rivalry', '', 0], ['MEM', 'UAB', 'Memphis–UAB', '', 0], ['TUL', 'USM', 'Battle for the Bell', 'Bell', 0],
    ['ECU', 'MRSH', 'East Carolina–Marshall', '', 0], ['UCON', 'MASS', 'UConn–UMass', '', 0],
    ['NDSU', 'SDST', 'Dakota Marker', 'Dakota Marker', 0], ['MONT', 'MTST', 'Brawl of the Wild', 'Great Divide Trophy', 1], ['HARV', 'YALE', 'The Game (Ivy)', '', 1],
    ['LEH', 'LAF', 'The Rivalry', '', 1], ['GRAM', 'SOU', 'Bayou Classic', '', 1], ['CIT', 'VMI', 'Military Classic of the South', 'Silver Shako', 1],
    ['UCD', 'SAC', 'Causeway Classic', 'Causeway Carriage', 0], ['WSU', 'IDHO', 'Battle of the Palouse', '', 0], ['UND', 'NDSU', 'Nickel Trophy', 'Nickel Trophy', 0],
]
# annual conference opponents beyond the named rivalries: the SEC's three per team (2026-29 schedule release) and the Big Ten's
# protected matchups; the game keeps them on every league schedule
PROTECTED = {
    'SEC': 'ALA-AUB ALA-MSST ALA-TENN ARK-LSU ARK-MIZ ARK-TEX AUB-UGA AUB-VAN UF-UGA UF-UK UF-SC UGA-SC UK-SC UK-TENN LSU-MISS LSU-TAMU MSST-MISS MSST-VAN '
           'MIZ-OU MIZ-TAMU OU-MISS OU-TEX TENN-VAN TEX-TAMU',
    'Big Ten': 'ILL-NW ILL-PUR IU-PUR IOWA-MINN IOWA-NEB IOWA-WIS MD-RUTG MICH-MSU MICH-OSU MINN-WIS ORE-UW UCLA-USC',
}


def find_parquet(*names):
    for base in (DATA, EXTRA):
        for n in names:
            for p in (os.path.join(base, n), os.path.join(base, os.path.basename(n))):
                if os.path.exists(p):
                    return p
    return None


def tz_off(tz, d, hour=19):
    """hours between ET and the zone on that date (e.g. -3 for Pacific)"""
    t = dt.datetime(d.year, d.month, d.day, hour, tzinfo=ZoneInfo(tz))
    return round((t.utcoffset() - t.astimezone(ET).utcoffset()).total_seconds() / 3600)


def team_info():
    p = find_parquet('team_info/parquet/cfb_team_info_2026.parquet', 'cfb_team_info_2026.parquet')
    if not p:
        return {}, {}
    df = pd.read_parquet(p)
    by_id, by_venue = {}, {}
    for r in df.itertuples():
        if pd.isna(r.latitude) or pd.isna(r.longitude):
            continue
        try:
            el = float(r.elevation) * 3.28084 if r.elevation not in (None, '') and not pd.isna(r.elevation) else 0
        except (TypeError, ValueError):
            el = 0
        ent = {'lat': round(float(r.latitude), 3), 'lon': round(float(r.longitude), 3), 'el': int(round(el)), 'tz': r.timezone if isinstance(r.timezone, str) else '',
               'dome': bool(r.dome) if not pd.isna(r.dome) else False, 'city': f'{r.city}, {r.state}' if isinstance(r.city, str) else '', 'venue': r.venue_name, 'vid': r.venue_id}
        by_id[int(r.team_id)] = ent
        for nm in (r.school, r.alt_name1, r.alt_name2, r.alt_name3, r.abbreviation):
            if isinstance(nm, str) and nm:
                by_id.setdefault('n:' + norm(nm), ent)
        if not pd.isna(r.venue_id):
            by_venue[int(r.venue_id)] = ent
    return by_id, by_venue


TZ_STATE = {'HI': 'Pacific/Honolulu', 'AZ': 'America/Phoenix'}


def team_locs(teams_out, roofs=None):
    """[lat, lon, elevation ft, tz, roof] per pack team abbr (roof from the stadium pack when given, else CFBD's dome flag)"""
    by_id, _ = team_info()
    out = {}
    for t in teams_out:
        e = by_id.get(int(t['espnId'])) if t.get('espnId') else None
        for nm in ([] if e else (t.get('dataName'), t['school'], ALIAS.get(t['school']), t['abbr'])):
            e = e or (by_id.get('n:' + norm(nm)) if nm else None)
        if not e:
            continue
        tz = e['tz'] or ('America/Chicago' if e['lon'] > -90 and e['lon'] < -85 and e['lat'] < 37 else 'America/New_York' if e['lon'] > -86 else 'America/Chicago' if e['lon'] > -101 else 'America/Denver' if e['lon'] > -114 else 'America/Los_Angeles')
        roof = (roofs or {}).get(t['abbr']) or ('dome' if e['dome'] else 'open')
        out[t['abbr']] = [e['lat'], e['lon'], e['el'], tz, roof]
    return out


def stadium_roofs(path='/home/claude/packs/gridiron-live-2026-stadiums.json'):
    try:
        d = json.load(open(path, encoding='utf-8'))
        return {s['team']: s.get('roof') or 'open' for s in d.get('stadiums', []) if s.get('team')}
    except (OSError, ValueError):
        return {}


def week_of(d):
    """real week number of a local date: the Tuesday..Monday around each Saturday from Week 0 (Aug 29)"""
    return max(0, ((d - SAT0).days + 4) // 7)


def schedule_section(teams_out, locs):
    path = find_parquet('schedules/parquet/cfb_schedules_2026.parquet', 'cfb_schedules_2026.parquet')
    if not path:
        print('no 2026 schedule file: pack has no season data')
        return None
    df = pd.read_parquet(path)
    df = df[df.season_type == 'regular'].sort_values(['start_date', 'game_id'])
    by_e = {int(t['espnId']): t['abbr'] for t in teams_out if t.get('espnId')}
    by_n = {}
    for t in teams_out:
        for k in (t.get('dataName'), t['school'], ALIAS.get(t['school'])):
            if k:
                by_n.setdefault(norm(k), t['abbr'])
    unknown = set()

    def key(i, name):
        ab = (by_e.get(int(i)) if pd.notna(i) else None) or by_n.get(norm(name))
        if not ab:
            unknown.add(str(name))
            return '?' + str(name)[:30]
        return ab
    info, by_venue = team_info()
    sites, site_ix = [], {}
    rows, last, moved = [], '', []
    for r in df.itertuples():
        h, a = key(r.home_id, r.home_team), key(r.away_id, r.away_team)
        hv = info.get(int(r.home_id), {}) if pd.notna(r.home_id) else {}
        away_venue = pd.notna(r.venue_id) and hv.get('vid') is not None and int(r.venue_id) != int(hv['vid'])
        site = -1
        tz = (locs.get(h) or [0, 0, 0, 'America/New_York'])[3]
        if r.neutral_site or away_venue:
            v = VENUES.get(str(r.venue))
            if not v and pd.notna(r.venue_id) and int(r.venue_id) in by_venue:
                e = by_venue[int(r.venue_id)]
                v = (e['city'], e['lat'], e['lon'], e['el'], e['tz'] or tz, 'dome' if e['dome'] else 'open')
            if v and (r.neutral_site or str(r.venue) in VENUES):
                if r.venue not in site_ix:
                    site_ix[r.venue] = len(sites)
                    sites.append([str(r.venue), v[0], v[1], v[2], v[3], v[4], v[5]])
                site = site_ix[r.venue]
                tz = v[4]
        u = pd.Timestamp(r.start_date).tz_convert('UTC').to_pydatetime()
        loc_t = u.astimezone(ZoneInfo(tz))
        e_t = u.astimezone(ET)
        tbd = bool(r.start_time_tbd) or e_t.strftime('%H:%M') in ('00:00', '23:59')
        day = loc_t.date() if not tbd else e_t.date()
        wk = week_of(day)
        if wk >= 2 and int(r.week) != wk:
            moved.append(f'{a}@{h} cfbd wk {r.week} -> {wk}')
        midnight = dt.datetime(day.year, day.month, day.day, tzinfo=ET)
        ko = -1 if tbd else int((e_t - midnight).total_seconds() // 60)
        done = bool(r.completed) and pd.notna(r.home_points) and pd.notna(r.away_points)
        note = r.notes if isinstance(r.notes, str) and not SLOT_NOTE.match(r.notes) else ''
        if not note and r.neutral_site and isinstance(r.venue, str):
            note = r.venue
        rows.append([int(r.week), h, a, int(r.home_points) if done else None, int(r.away_points) if done else None,
                     (1 if r.neutral_site else 0) | (2 if r.conference_game else 0) | (4 if done else 0), day.strftime('%m-%d'), note.strip()[:44], ko, site, wk])
        if done:
            last = max(last, day.isoformat())
    rows.sort(key=lambda g: (g[10], g[6], g[8] if g[8] >= 0 else 9999))
    # through: the last CFBD week whose games are all final (CFBD week 1 = real Weeks 0 and 1, so the number means the same
    # in both numberings: older app builds read row[0], fmt 2 builds row[10])
    through = 0
    for w in sorted({g[0] for g in rows}):
        if w <= 13 and all(g[5] & 4 for g in rows if g[0] == w):
            through = w
        else:
            break
    assert all(g[5] & 4 for g in rows if g[10] <= through), 'a real week up to "through" has a game that is not final'
    cal = [(SAT0 + dt.timedelta(days=7 * k)).isoformat() for k in range(16)]
    wk0 = sum(1 for g in rows if g[10] == 0)
    print(f'schedule: {len(rows)} games, Week 0 {wk0} games, real weeks {min(g[10] for g in rows)}-{max(g[10] for g in rows)}, final through week {through}, '
          f'{sum(1 for g in rows if g[8] < 0)} kickoffs TBD, {len(sites)} sites; week differs from CFBD: {moved}; not in the game: {sorted(unknown)}')
    return {'season': 2026, 'fmt': 2, 'through': through, 'weeks': 13, 'realWeeks': 14, 'updated': last, 'cal': cal, 'sites': sites,
            'rules': {'protected': [p.split('-') for c in PROTECTED.values() for p in c.split()]},
            'source': 'CFBD schedule via cfbfastR-data (schedules/parquet/cfb_schedules_2026.parquet); kickoffs in ET, dates local; '
                      'Week 0 split out of CFBD week 1 by date', 'games': rows}


def rivalries_section(sched, teams_out):
    abbrs = {t['abbr']: t for t in teams_out}
    out, miss = [], []
    for a, b, name, trophy, annual in RIVALRIES:
        if a not in abbrs or b not in abbrs:
            miss.append(f'{a}-{b}')
            continue
        g = next((r for r in (sched or {}).get('games', []) if {r[1], r[2]} == {a, b}), None)
        e = {'a': a, 'b': b, 'name': name}
        if trophy:
            e['trophy'] = trophy
        e['annual'] = bool(annual)
        e['conf'] = abbrs[a].get('conference') == abbrs[b].get('conference') and abbrs[a].get('conference') not in (None, '', 'FBS Independents', 'FCS Independents')
        if g:
            e['week'] = g[10]
            e['when'] = 'late' if g[10] >= 14 else 'last' if g[10] == 13 else 'w'
            if g[5] & 1:
                e['site'] = g[9]
                e['home'] = g[1]
            else:
                e['home2026'] = g[1]
        else:
            e['when'] = 'last' if annual and name not in ('Commander-in-Chief’s Trophy series',) else 'any'
        out.append(e)
    print(f'rivalries: {len(out)} ({sum(1 for e in out if e.get("trophy"))} trophy games, {sum(1 for e in out if "week" in e)} played in 2026); not in the pack: {miss}')
    return out


def main():
    sys.path.insert(0, HERE)
    from build_pack import write_pack
    path = next((a for a in sys.argv[1:] if a.endswith('.json')), '/home/claude/packs/gridiron-live-2026-rosters.json')
    bak = re.sub(r'\.json$', '-v1.json', path)
    if not os.path.exists(bak):
        shutil.copyfile(path, bak)
        print('backed up', path, '->', bak)
    else:
        print('backup already there:', bak)
    pk = json.load(open(path, encoding='utf-8'))
    locs = team_locs(pk['teams'], stadium_roofs())
    for t in pk['teams']:
        if t['abbr'] in locs:
            t['loc'] = locs[t['abbr']]
    sched = schedule_section(pk['teams'], locs)
    if sched:
        pk['schedule'] = sched
        pk['notes'] = re.sub(r' Schedule: .*$', '', pk.get('notes', '')) + (
            f" Schedule: the real 2026 FBS schedule (Week 0 to Army-Navy, local dates, ET kickoffs) with results through week {sched['through']} "
            f"(CFBD via cfbfastR-data, games through {sched['updated']}). Rivalries: public series and trophy names; the game draws generic trophies.")
    pk['rivalries'] = rivalries_section(sched, pk['teams'])
    write_pack(path, pk)
    print(f'wrote {path} {os.path.getsize(path) / 1e6:.2f} MB; team locations {len(locs)}/{len(pk["teams"])}')


if __name__ == '__main__':
    main()

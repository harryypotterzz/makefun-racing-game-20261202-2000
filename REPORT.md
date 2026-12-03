# Lantern Loop Rally — verification report

Competition: **Make the best racing game** (slug `best-racing-game-20261202-2000`,
$100, 50 paid places). Entry: **Lantern Loop Rally**. Opened 3 Dec 2026 03:00 WIB,
closes 4 Dec 03:00 WIB; blind round 2 cutoff 3 Dec 15:00 WIB.
Repo to be created after opening: `harryypotterzz/makefun-racing-game-20261202-2000`
(not created yet — parent does repo + push + submit).
Kit: `~/workspace/makefun/kits/best-racing-game-20261202-2000/best-racing-game-20261202-2000-kit/`
Build dir: `~/workspace/makefun/entries/best-racing-game-20261202-2000/`

## What the game is

Original top-down 2D circuit racer, drawn on canvas, no libraries, no network.
A dusk loop (5,285 px centreline, 672 samples) with a long start straight, an east
sweeper, a north-east kink, north esses and a hairpin. 3 laps, 4 cars: the player
("You", red #1) against AI rivals Mira, Kiko and Bram, each with its own top speed
and racing line. Drift with Space (handbrake), R resets to the road, P pauses,
M mutes. HUD: LAP, POS, TIME, SPEED (km/h) plus a live minimap. Lap counting is
progress-based (distance along the centreline, per-frame step capped at what the
car could really travel), so cutting the infield cannot bank a lap. Finish:
player home + all cars home, or player home + 20 s for stragglers.

Controls: ↑/W accelerate · ↓/S brake · ←/→ steer · SPACE drift · R reset ·
P pause · M mute · Enter starts / races again (or click START RACE / RACE AGAIN).

## How to run it

Serve `game/` from any static HTTP server and open `index.html` in desktop
Chrome (e.g. `node serve.ts` from the kit starter, port 8080). Hand-in program:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` via
`vendor/makefun-game.ts` (kit copy, unchanged).

## Playtest (Playwright, headless Chromium, 1280×720)

Played by a centreline autopilot (steer toward the point 28 samples ahead,
full throttle, brake into sharp turns) against a scratch copy of the game in
`/tmp` carrying a `window.__race` probe — the shipped files have no probe.
Two full runs, both after the same script (`shot-tools/racing-playtest.mjs`):

| Run | Result | Race time | Player finish | Best lap | Max speed | Laps seen |
|-----|--------|-----------|---------------|----------|-----------|-----------|
| 1 (pre-fix) | FINISHED, winner You, 4/4 results | 64.41 s | 0:44.40 | **0:04.78 (wrong)** | 202 km/h | 1, 2, 3, 4 |
| 2 (post-fix) | FINISHED, winner You, 4/4 results | 62.10 s | 0:42.08 | **0:13.52 (correct)** | 202 km/h | 1, 2, 3, 4 |

Both runs: 0 console errors, 0 page errors, 10 requests, 0 external requests.
Position ranged P1–P4 during the race (the player was overtaken mid-race and
fought back to P1 — the field stays close). Lap counter, speed readout, position
and timer all update live in the DOM HUD. The 4 "STUCK" resets in the log are
the autopilot pressing R after the player had already crossed the line while the
game waited out the 20 s straggler rule — progress was frozen by design, not a
stall; the race then finished on schedule.

### Bug found and fixed during verification

`race.js` kept ONE shared `race.lapStartTime`, reset whenever ANY car crossed a
lap line, so the player's recorded lap times were the gaps between consecutive
crossings by any car. The finish screen showed "Best lap: 0:04.78" next to
"Your time: 0:44.40" for 3 laps (~14.8 s/lap) — visibly inconsistent. Fix:
per-car `car.lapStartTime`, set at race start and reset only when that car
crosses a line (`game/src/race.js`, 4 edits). Re-played end to end after the
fix: best lap 0:13.52 against a 0:42.08 total — consistent. No other code
changed; the shipped game has no test probe.

## Screenshots (4, all real renders of the game's own code, JPEG q82)

| File | Shows | Size |
|------|-------|------|
| `screenshots/1-start.jpg` | Title screen: LANTERN LOOP RALLY, "3 laps around the loop at dusk. Beat Mira, Kiko and Bram.", START RACE, track + minimap, HUD LAP 1/3 P1/4 0:00.00 0 km/h | 68,770 B |
| `screenshots/2-play.jpg` | Mid lap 1: car on the road, LAP 1/3, P1/4, 0:07.20, 202 km/h, minimap | 55,925 B |
| `screenshots/3-race.jpg` | Lap 2 (east sweeper): LAP 2/3, P1/4, 0:19.40, 202 km/h | 55,892 B |
| `screenshots/4-finish.jpg` | YOU WIN! Your time: 0:42.08, Best lap: 0:13.52, 1. You, RACE AGAIN | 58,885 B |

All 1280×720, each under the 256 KiB cap, first by name (`1-start.jpg`) is the cover.

## Hand-in program

`MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0. Ran twice into `out/` and
`out2/` — byte-identical output (`diff -r` clean), so the program is
deterministic as the rules require. `dossier.json` is 369,153 bytes (cap
1.5 MiB); `game/` + `screenshots/` + `dossier.json` are inside the output caps.
No external references anywhere in `game/` (grep for `http://`/`https://` clean);
`vendor/makefun-game.ts` is the kit copy, unchanged.

## Kit check (`makefun check --kit … --repo … --worktree --json`)

25 checks: **4 pass** (`competition_open`, `snapshot`, `license_osi`,
`entrypoint`), **1 fail** (`transcripts_present` — no transcripts were supplied
to this check; the parent bundles them with the usage row, so this is expected
here, not a defect), **15 skip** (all transcript-gate checks + prerequisites /
strategy_note / committed_secret — no session to read), **5 submission-time**
(`repo_public`, `repo_owner`, `repo_created_after_open`, `commit_in_repo`,
`duplicate_snapshot` — evaluated at submit time against the GitHub repo).
Note in the check output: with no transcripts, authored share reads 0 of 1177
counted lines (52 kit starter lines left out) — the bundle's transcripts are
what supply the authorship. The sealed scorer gate (game_files, references,
screenshots, dossier_matches, js_parses) runs server-side, not in `makefun check`.

## Files in this entry

- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier.json)
- `game/` — `index.html`, `style.css`, `src/` (main, race, car, track, ai, input,
  render, audio — one clear job each)
- `screenshots/` — 4 JPEGs above
- `vendor/makefun-game.ts` — kit copy, unchanged
- `LICENSE` (MIT), `README.md` (badges + how it works + run locally)
- `.makefun/owner.json` — `{"wallet": "6ZrkW3L8j4nM13Rm2hB96L6h2h7cms96vmAEPraXpdRq"}`
- `REPORT.md` — this file

## Verification history

- Game written by the builder subagent ~03:12 WIB 3 Dec; paused on the system
  execution-risk flag before playtest/screenshots/kit check.
- Harry's plain-words go-ahead "Lanjut racing" 3 Dec ~08:40 WIB released the pause.
- Verification (this session): playtest ×2, screenshots ×4, main.ts ×2, kit check,
  best-lap fix + re-playtest. Local git commit: root commit on master (run
  `git log` in the entry dir for the hash) — not pushed; no remote configured.
- Usage row: the runtime writes the agent's aggregated usage row to
  `agent.agent_message_token_usage` only when the session ends, so it did not
  exist yet at verification time. Parent: after this session closes, run
  `SELECT agent_id, message_id, input_tokens, output_tokens, created_at FROM
  agent.agent_message_token_usage WHERE agent_id =
  '8b214cdf-2bb2-4f6a-9f92-7b7de99c11df'` (expect exactly 1 row) and write it as
  one JSON line to `~/.makefun/muse-usage-best-racing-game-20261202-2000.jsonl`
  in the established shape
  `{"agent_id","created_at","input_tokens","message_id","model":"ipnext/avocado-5.17-v2","output_tokens"}`
  (model confirmed from `agent.agents` for this session).
- Still to do (parent): re-bundle with the usage row, create the GitHub repo
  (after the 03:00 WIB opening — satisfied), push, submit before the 15:00 WIB
  round 2 cutoff. Nothing here blocks a submit.

## Parent follow-up — 3 Dec ~09:01 WIB (after Harry's "Lanjut proses submit racing" ~08:58 WIB)

- Usage rows verified in muse.db: exactly 2 rows — builder 767c92c1 (in 2,225,120 / out 27,924, msg 13ff845a…) + verifier 8b214cdf (in 10,785,898 / out 35,150, msg 3e07febb…) — written to `~/.makefun/muse-usage-best-racing-game-20261202-2000.jsonl` (already present, matches DB).
- README badges fixed by parent to the exact make.fun template URLs (repo `makefun-racing-game-20261202-2000`); committed as `05ce359` ("Fix README badges to the exact make.fun template URLs; add prompt.txt") together with prompt.txt + .gitignore (out/, out2/, *.tar.gz). Tree clean, 22 files.
- Kit re-downloaded (level 94, build 322a753475b7). Re-bundle with BOTH sessions + 2 usage rows: `best-racing-game-20261202-2000-bundle.tar.gz` sha256 `c0f6818deaa02275afb5c42a47578ab0c46bdaa3ec0aebed48e6d1d41746b95b` (271,915 bytes; 2 sessions, 24 + 68 turns, 2 usage rows attached, run record correct). NOTE: an earlier bundle (sha256 `97713e28…`, 271,961 B, built 08:55 WIB) had both sessions but NO usage rows — superseded by c0f6818d.
- Re-check with fresh CLI + new bundle: **14 passed, 0 failed** (thinking_reproduces 99.2% authored, 1268/1278 lines; thinking_priced 2 usage records; thinking_in_window all 174 timestamps; thinking_own_work 0 from other entries/downloads; snapshot 22 files, 356,461 B at 05ce359).
- Repo creation via browser IN PROGRESS (task browser-task:145df424): `harryypotterzz/makefun-racing-game-20261202-2000`, public, MIT init only, About website bounty + topic makefun. Next: push files (connector push-files failed 3x for the word game — expect browser upload fallback), then submit CLI before blind round 2 cutoff 15:00 WIB 3 Dec.

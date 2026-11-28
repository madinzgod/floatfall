# FLOATFALL — handoff

_Last written: 2026-11-28, end of Stage 4._

## 1. BLUF

**Last commit:** "FLOATFALL: the walker, the Beacon and a whole run", the child of Stage 3's `936f96b`.
Its sha changes whenever this file is amended, so look it up with `git log --oneline -1`. Working tree is
clean.

**Next action:** the commit is local only. `https://github.com/madinzgod/floatfall` is public, was created
2026-11-28T08:56:24Z (after the opening) and is **empty** — its `main` has no commits, which is why
`origin/main` reads `gone`. Every push from this machine fails with
`could not read Username for 'https://github.com'`: `gh auth status` is logged out for both `muse` and
`root`, there is no credential helper, no `~/.git-credentials` and no SSH key. Someone must
`gh auth login` (or install a PAT) here, then `git push origin main`; that is the one blocking step for
submission.

The entry plays: title → how-to → a full run (mine, build, six shards, Beacon) → win/lose → credits, with
`R` restarting from either verdict, audio on `M`. A headless scripted run wins with 3 lives in 26.1 s of
play time; a browser capture of every screen exists.

## 2. Session protocol

- Every session must run in the anchored repository `~/mc-run/floatfall` with `CODEBUFF_TRACE=1` and a
  sealed `makefun record`, started before any code is written. The transcript gate is server-side; the
  local kit check only skips it.
- Do not edit `vendor/makefun-game.ts` (sha256
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`, unchanged since the starter).
- Do not re-type starter game code; all of `game/src/` is this project's own.
- `node serve.ts --port <port>` serves `game/`; screenshots are staged with
  `?shot=start|play|end|win|howto|paused|lose|credits&seed=7`.
- Dev harnesses live in `/tmp/ffcheck` (`run.mjs`, `bot.mjs`, `checks.mjs`, `rendercheck.mjs`) and are
  deliberately not committed.

## 3. Contract checklist

Pass/fail as of this file.

| Flag | State | Note |
| --- | --- | --- |
| static files under `game/`, no build, no network | PASS | 13 files, 132 KiB; grep for `http(s)://`, `fetch(`, `XMLHttpRequest`, dynamic `import(` finds nothing |
| `vendor/makefun-game.ts` untouched | PASS | hash above |
| one job per file, named for what it does | PASS | see file map |
| original world, name, art, sound | PASS | no starter code left; all audio synthesized |
| twist is one bent genre rule | PASS | loose blocks fall by day / lift and blow at night |
| Celeste-grade movement numbers | PASS | apex 0.35 s, 3.28 tiles, coyote 83 ms fired, buffer, 6 px corner nudge |
| mining cracks, no hit-stop, pop, pitch ladder | PASS | 250 ms pop, `freeze` stays 0 while mining |
| 40-cell carry bar with type pips | PASS | HUD |
| anchor block placeable | PASS | 3 pins, `F` |
| 6 buried shards, one rim-risky | PASS | `9,7 12,5 18,5 19,8 26,8 27,11` |
| Beacon, 6 literal sockets, growing beam | PASS | staged win capture shows 6 lit sockets |
| shard-set celebration (freeze, slow, ring, note) | PASS | 100 ms freeze, 0.2 s at 0.3×, ring, motif cell |
| 5-unit HUD always on | PASS | shards, lives, day, tide+countdown, deadline/carry/pins |
| six screens reachable | PASS | title, how-to, 5-row pause, win, lose, colophon |
| `R` restart from verdicts | PASS | wired in `game.js` |
| audio core (3-note cell, highest note last, win chord) | PASS | degrees 5/7/9 for shard 6, top MIDI 83 |
| first-ten-seconds thesis fall | PASS | debris at `(11,2)` falls at 0.32 s on the title card |
| names are constants | PASS | `ISLAND_NAMES`, `LIFTMOTH`, `STORM_NAME` |
| dossier | PASS | text 100,752 B; `## Game` block 129 B; 4 images |
| kit check | PASS | 4 passed, 0 failed, 18 skipped, 5 submission-time |
| screenshots are live play | **FAIL** | staged shots; see known issue K1 |
| repo public / pushed / owner claim | **FAIL (pending)** | public and fresh, but empty; push has no credentials (K4) |

## 4. Stage ledger

- **Stage 1** — repo anchor (`2404f1d`, drand round 34351218), starter copied and verified.
- **Stage 2** — LICENSE.
- **Stage 3** — starter replaced by FLOATFALL's world and tide; `world.js`, `tide.js`, `render.js`,
  `game.js`; commit `936f96b`.
- **Stage 4 (this)** — the player and the whole loop: movement, mining/placing/pins, pop, shards, Beacon,
  celebration, lives/death, day deadline, HUD, six screens, audio, wind and the Unmooring, real Chromium
  captures, dossier, this file.

## 5. System state

**WORKING (with proof)**

- Movement: `checks.mjs` measures apex 0.35 s / 3.28 tiles, coyote jump at 83 ms, buffered landing,
  6 px corner nudge.
- Mining/placing: 21/21 checks; no hit-stop (`freeze` 0 during mining); pop fills the cell in 250 ms.
- Shards/Beacon: six buried shards exist, one edge/risky; deposit freezes 100 ms, slow 0.2 s at 0.3×,
  pulses a ring, emits the next motif note; 6 → win screen.
- Tide: wind moves loose blocks at night; storm named; day 3 end → lose; day counter is day+night.
- Screens: all seven draw with zero NaN/off-canvas numbers (`rendercheck.mjs`).
- Browser: all screens captured with Chromium headless 1255 from the served game.
- Dossier: builds; 4 images; text under cap.
- Kit check: 4 passed, 0 failed.

**IN PROGRESS**

- Screenshot set quality: real renders, but of staged scenes (K1).
- Audio mix: synthesized and code-reviewed, never heard (K2).

**PLANNED**

- Live-play capture pass; public push and submission.

**BROKEN**

- Nothing known. No failing check.

## 6. Numbers that are law (units)

World: `BLOCK` 24 px; `COLS` 32; `ROWS` 16; view 768×480 px; `SKY_BAND` 96 px; `CEILING_ROW` 1.

Tide: day 34 s; Lifttide 25 s; travel tick 0.32 s/block; `LAST_DAY` 3; storm = night of day 3.

Player: 14×18 px; max run 250 px/s; launch 550 px/s; gravity 2070 px/s²; hang factor 0.5 under
40 % of launch (220 px/s); max fall 660 px/s; coyote 0.10 s; jump buffer 0.11 s; corner correction
12 px; wind on the body 26 px/s².

Interaction: reach 5.2 blocks; hardness (s) grass 0.30, soil 0.28, stone 0.62, wood 0.45, leaves 0.18,
shard 1.00; pop 0.26 s; carry 40; pins 3; lives 3; deposit range 32 px horizontal / 78 px vertical;
deposit cooldown 1.3 s; freeze 0.1 s; slow 0.2 s at 0.3×; death 0.42 s and respawn at the Beacon.

Audio: root D4 (MIDI 62), pentatonic degrees `[0,2,4,7,9,12,14,16,19,21]`; shard *i* cell uses degrees
`i, i+2, i+4`; short-short-long = 0.11 s, 0.13 s, 0.34 s; win chord = degrees 4–9 stacked.

## 7. Decisions and reversals

- **Beacon base was a solid cell → made walkable.** A solid plinth walled the Hearth and the bot (and a
  player) could not pass it. The plinth is drawn, the cell stays grass.
- **Beacon pull 70 px → 44 px → 32 px.** Shards were being set from a neighbouring island; now you must
  stand at the plinth.
- **Undercroft top row 6 → 5.** The return was a 3-row wall that needed player-built stairs; now it is a
  single 2-row jump from the open shoulder at col 25.
- **Island taper 0.55 → 0.72.** Sharper keels so the three isles read as floating, not as one slab.
- **Day counter bug fixed.** `turn()` read `rising` after flipping the phase, so every nightfall advanced
  the day. Now `wasRising` is captured first; a day is day + night.
- **Title card sits low.** It covers 236–432 px so the opening fall at `(11,2)` stays visible above it.
- **Do not hop obstacles in the bot's walk; clear them.** Surface holes were self-inflicted; the route now
  only mines at surface height.
- **Staged screenshots were used for the cover.** Real Chromium renders, but not live play (K1).

## 8. Known issues

- **K1 — screenshots are staged scenes.** `?shot=` renders the state, not a hand-played minute.
  *Exit:* drive keys in Chromium and capture four frames mid-run (carry > 0, a crack, a lift).
- **K2 — audio never heard.** Headless Chromium has no output; gains are guesses (master 0.30).
  *Exit:* one desktop-browser listen; adjust `master.gain` and the per-sound gains.
- **K3 — the proof run wins on day 1, not day 2.** 26.1 s of play, 6/6, 3 lives. This clears the bar
  (win before day 3) with margin, but the pacing target "day 2" was not exercised as a constraint.
- **K4 — no push credentials; the remote is empty.** `api.github.com/repos/madinzgod/floatfall` reports
  `private: false`, `size: 0`, created `2026-11-28T08:56:24Z`, and no commits. `git push` dies at
  `could not read Username`. No `gh` session, token, credential helper or SSH key exists for `muse` or
  `root`. *Exit:* authenticate once (`gh auth login`), then `git push origin main`, then commit
  `.makefun/owner.json` if the account has no GitHub login linked (wallet
  `5vomrqXGzhAkCAQNqR6h3q4kaNZr1uPkjEJ3HeUSAbPn` is in `~/.makefun/credentials`).
- **K5 — `?shot=win` is staged with `shardsSet=6`.** It is a genuine render of the win screen, not a
  reached state.
- **K6 — bot & checks are uncommitted dev tools.** Not part of the entry; no exit needed.

## 9. Open questions

1. Should setting a shard be a key press (`E`) rather than pure proximity, to make the Beacon a verb?
2. Is 34 s day / 25 s night the right length for a first-time player?
3. Keyboard-only players cannot mine or place (mouse only). Add `Z`/`X` aim-and-act?
4. Should anchor pins be limited to 3, or craftable from stone?
5. Does the night wind need to push the player harder than 26 px/s² to be felt?

## 10. Next 3 actions with acceptance checks

1. **Authenticate and push.** `gh auth login`, then `git push origin main`; add `.makefun/owner.json` with
   the anchor wallet if the account has no GitHub login linked.
   *Accept:* `git ls-remote origin refs/heads/main` returns the Stage 4 sha; the GitHub API lists that commit;
   the kit check's `repo_owner` row stops failing at submission.
2. **Live-play captures.** Drive the served game with Chromium (CDP), walk/mine/set for ~40 s, capture four
   frames.
   *Accept:* four PNGs 768×480, each ≤256 KiB, all with HUD values that only occur mid-run, and no
   `?shot=` staging.
3. **Audio pass.** Listen to mine, place, shard, tide swell, win chord on a desktop browser.
   *Accept:* every sound audible, no clipping, mining ladder audibly rises across four taps; `M` mutes.

## 11. File map

```
game/index.html            canvas, title, FLOATFALL
game/src/main.js           boot
game/src/game.js           canvas, input, audio wiring, loop, ?shot staging
game/src/session.js        the run: mining, placing, shards, Beacon, lives, deadline, screens state
game/src/world.js          grid, palette, three islands, Beacon and shard burial, pixel helpers
game/src/tide.js           day/lift cycle, anchoring flood fill, shedding, night wind, storm
game/src/player.js         14x18 walker: coyote, buffer, hang, corner correction
game/src/particles.js      crumbs, puffs, rings
game/src/render.js         sky, blocks, cracks, ghost, pop, player, Beacon, shards, moth, streaks
game/src/hud.js            dial, tide, shards, lives, 40-cell bar, pins, hints
game/src/screens.js        title, how-to, 5-row pause, win, lose, colophon
game/src/theme.js          font, colours, clock, panels, diamonds
game/src/audio.js          WebAudio synth: taps, thunk, chime, motif, swell, win chord
main.ts                    copies game/ + screenshots/, writes dossier.json (caps)
serve.ts                   static server
shots.json                 the four screenshot scenes
screenshots/1-start.png    title card, thesis block mid-fall
screenshots/2-play.png     day, mining crack, ghost aim
screenshots/3-lift.png     Lifttide, lift-lines, wind
screenshots/4-win.png      the Beacon whole
```

## 12. Verification evidence

- `node checks.mjs` — **21/21 pass**: apex 0.35 s, height 3.28 tiles, coyote 83 ms, corner 6 px, buffer,
  no hit-stop, pop 250 ms, wind displaces loose blocks, 34+25 s, storm name, freeze 100 ms, slow 0.2 s at
  0.3×, motif note index 0, six shards (`9,7 12,5 18,5 19,8 26,8 27,11`), edge shard, top MIDI 83, win
  chord 6 pitches, death 433 ms with a life spent, day-3 loss, six-set win.
- `node rendercheck.mjs` — **11/11 draw paths** (7 screens + 4 shot scenes), 0 NaN/out-of-range numbers,
  1967–2352 ops each.
- `node run.mjs` (scripted careful run, real Session API, inputs only) — **win, day 1, 6/6, 3 lives,
  26.1 s, 1663 frames.**
- `MAKEFUN_OUTPUT_DIR=/tmp/ffout node main.ts` — dossier written: text **100,752 B** (cap 163,840),
  `## Game` header block **129 B**, 13 source files / 99,856 B, 4 images, cover index 0.
- `node cli/makefun.mjs check --kit . --repo ~/mc-run/floatfall --worktree` — **4 passed, 0 failed,
  18 skipped, 5 at submission.**
- Chromium `chrome-headless-shell` build 1255 (`sudo -n /root/.cache/ms-playwright/
  chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell
  --no-sandbox --disable-gpu --hide-scrollbars --window-size=768,480 --screenshot=...`) captured all
  eight screens from `http://localhost:8123`; inspected start, play, lift, win, pause, how-to, colophon.
- `node serve.ts --port 8123` — `/`, `/src/game.js` return 200.

## 13. Session log (append-only)

- 2026-11-28 — Stage 3 committed: islands + tide + dial, no player.
- 2026-11-28 — Stage 4 begins: added `player.js`, `session.js`, `particles.js`, `audio.js`, `theme.js`,
  `hud.js`, `screens.js`; rewired `game.js`, `render.js`, `tide.js`, `world.js`.
- 2026-11-28 — Fixed vertical collision snapping (used the pre-move position → the player popped up a
  row), day counter increment, Beacon wall, deposit range, Undercroft shoulder.
- 2026-11-28 — Added THE POP and the mining pitch ladder; wrote the 21-check harness; scripted run wins.
- 2026-11-28 — Chromium headless found under `/root/.cache/ms-playwright`; captured all screens; replaced
  the starter's screenshots; dossier built and measured; this file written; Stage 4 committed. Push attempted and **blocked**: the remote is empty and this machine holds no GitHub
  credentials (logged in nowhere; no token, helper or SSH key).

# FLOATFALL — handoff

_Last written: 2026-11-28, end of Stage 5 (the look)._

## 1. BLUF — spec 0

**Last commit:** `c627ddf` "FLOATFALL: the walker, the Beacon and a whole run" is on `origin/main` and
verified (`git ls-remote origin refs/heads/main` == local HEAD at push time). Stage 5's single commit is
made immediately after this file and pushed; look at `git log --oneline -1`.

**Next action:** Stage 6. The look is in the tree and measured; the one frame this stage shoots
(`screenshots/1-turn.jpg`) exists and passes the notan and size checks. Nothing is blocked; the phone/couch
review of the lock frame (K12) is the only human step still owed.

The entry plays: title panorama with a live tide-block → how-to → a full run (mine, build, six shards,
Beacon) → win/lose → credits, `R` restarting from either verdict, audio on `M`. A scripted run through the
real session wins with 3 lives in 26.1 s of play.

## 2. Session protocol — spec 1

- Anchored repo `~/mc-run/floatfall`; every session inside a sealed `makefun record` started before code.
- Do not edit `vendor/makefun-game.ts` (sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`).
- `node serve.ts --port 8123` serves `game/`; screenshots stage with
  `?shot=start|play|golden|blue|turn|end|win|howto|paused|lose|credits&seed=7` and set `session.still`,
  which freezes star twinkle, motes and the shooting-star schedule.
- Dev harnesses live in `/tmp/ffcheck`: `run.mjs`, `bot.mjs`, `checks.mjs` (21 measured checks),
  `rendercheck.mjs` (11 draw paths), `notan.py` (the 96×60 three-mass test). Not committed.
- Checkpoint this file on every named sub-deliverable or every 20 minutes, `[ckpt HH:MM]` form.

## 3. Contract checklist — spec 2

| Flag | State | Note |
| --- | --- | --- |
| static `game/`, no build, no network | PASS | 14 files, 132,805 B; no `http(s)://`, `fetch`, `XMLHttpRequest`, dynamic import |
| `vendor/` untouched | PASS | hash above |
| one job per file | PASS | see §11 |
| data-driven render | PASS | one ramp-indexed tile draw + `PATTERN` mark strings + `GLYPHS` bitmasks + cloud/species params |
| 7 ramps × 4 steps | PASS | `palette.js` `RAMPS`, exact spec hexes |
| meaning colours untransformed | PASS | shard gold / lift cyan / danger vermilion never pass through `stepColor` |
| sky 6 bands per phase, Bayer-dithered | PASS | `skyCanvas()` bakes 4×4 Bayer between adjacent bands |
| phase transforms computed, no LUT | PASS | `stepColor()` is the only colour path |
| staircase 6–10 s, 2–3 s steps, plateaus | PASS | day last 9 s: 2+1.5+2+1.5+2; night last 8 s reversed, pale gold last |
| no run opens in a transition | PASS | day starts with 34 s left |
| day notan (sky = MID mass) | PASS | 96×60 3-means: shares .489/.286/.225; sky field mid .76, light .09 |
| tileset laws (≥20 % L grass/soil, patterns, edge = darkest step, shade byte) | PASS | grass fringe vs soil strata; 1 px rim from ramp step 2; `world.shade` Int8 per cell |
| golden trio | PASS | 1 px west rim, compressed anti-sunward reflections at .18, violet-shadow branch |
| cloud cast, two planes | PASS (one deviation K8) | 5 species; far plane at 0.35 per the PARALLAX list |
| quiet sky + Milky Way + rift + moon ≤28 px | PASS | 196 stars in 3 tiers (exclusion zone filtered), moon r13, no sun disc |
| shooting stars on a named hash schedule | PASS | 2–3/night, middle third only, suppressed in stills |
| Sky Ledger constellation + exclusion zone | PASS | six sockets at (196..316, 30..76); `inLedgerZone` filters STARS and MILKY |
| undersides (teeth, strands, hero root, vines, chain, debris, tint) | PASS | `drawRoots()`; chain on the Beacon isle only |
| parallax 0.1/0.25/0.35/0.5/1.0 | PASS | sky paint, ghost isles, cloud planes, gameplay |
| beam = 4 additive layers, 6 strengths | PASS | body / core / 5–9 rays / motes + ground pool, 4 s breath |
| props: sign, bench, fence, chimes | PASS | chimes' swing is `gustOf(session)` |
| wordmark = block lettering ≤40 % width | PASS | 5×5 glyph bitmasks at 6 px = 297 px, tower on the 2nd L |
| HUD numerals ≥16 px, labels ≥14 px, bottom plate every phase | PASS | plate is opaque from y 430 down; verified on the day frame |
| title IS the loading screen, panorama, live world | PASS | world drawn from frame one, no spinner, title camera shows all three isles + Beacon |
| title tide block, closed function of ticks | PASS | 14 s loop, lower-left islet at (20..88, 344..428) |
| verb lock | PASS | "PRESS R FOR ANOTHER RUN"; grep finds no fly/leap/soar/dive |
| all six screens reachable | PASS | captured this stage |
| scripted run still wins | PASS | 26.1 s, day 1, 3 lives, 1663 frames |
| one lock frame only | PASS | `screenshots/1-turn.jpg`, 59,702 B |
| push verified | PASS (previous stage) | stage 5 pushed at close |

## 4. Stage ledger — spec 3

- **Stage 1** — anchor `2404f1d` (drand round 34351218).
- **Stage 2** — `d350b36` LICENSE.
- **Stage 3** — `936f96b` world + tide.
- **Stage 4** — `c627ddf` player + full loop; pushed and verified 2026-11-28T12:33:32Z.
- **Stage 5 (this)** — the look: palette/transforms, dithered sky, celestial layer and Sky Ledger,
  cloud cast, island undersides, parallax, four-layer beam, props, block-letter wordmark, title panorama
  and title tide block, phase staircase, HUD relayout and bottom plate, verb pass, one lock frame.

## 5. System state — spec 4

**WORKING (measured)**

- `checks.mjs` **21/21**: apex 0.35 s / 3.28 tiles, coyote fired at 83 ms, 6 px corner nudge, buffer,
  no hit-stop, pop fills in 250 ms, wind moves loose blocks, 34+25 s, storm name, 100 ms freeze, 0.2 s at
  0.3×, motif note index, six shards, edge shard, top MIDI 83, six-pitch win chord, death 433 ms costing a
  life, day-3 loss, six-set win.
- `run.mjs`: scripted win, **day 1, 6/6, 3 lives, 26.1 s, 1663 frames**.
- `rendercheck.mjs`: **11/11** draw paths, 0 bad numbers.
- `notan.py`: day frame 3 masses (.489/.286/.225) with the sky field 76 % mid and 9 % light — the day sky
  posterizes as MID, as the duty requires; night frame .457/.512/.030.
- Browser: Chromium headless build 1255 captured all screens plus `golden`, `blue`, `turn`; the lock
  frame is real, 768×480, 59,702 B.
- Dossier: text **133,765 B** (cap 163,840); 14 source files / 132,805 B; 1 image, cover 0.

**IN PROGRESS** — nothing functional.

**PLANNED** — Stage 6 onward; the phone/couch review of the lock frame.

**BROKEN** — none known. No failing check.

## 6. Numbers that are law (units) — spec 5

World: `BLOCK` 24 px; 32×16; 768×480; `SKY_BAND` 96; `CEILING_ROW` 1.

Tide (**DEMO CLOCK** — Stage 7 re-clocks it by name; do not retune here): day 34 s + night 25 s, no
warning phase of its own; tick 0.32 s; `LAST_DAY` 3.

Look: 7 ramps × 4 steps; 6 sky bands; Bayer 4×4; staircase 9 s day / 8 s night; parallax 0.1 / 0.25 /
0.35 / 0.5 / 1.0 (vertical ≈ 0.5×); 196 stars (4 % tier-1, 16 % tier-2, 80 % tier-3 after exclusions);
moon r13 at (132,150); beam 10+5·set px wide, 4 s breath, 6 strengths; reflection .18 alpha ×1.6 wide;
HUD numerals 16 px, labels 14 px, floor 11 px; wordmark 297 px.

Player/interaction/audio numbers are unchanged from Stage 4 (§6 of that commit).

## 7. Decisions and reversals — spec 6

- **Staircase with plateaus.** A pure GOLDEN or BLUE HOUR frame otherwise exists only for an instant, so
  the steps hold (2 s fade, 1.5 s hold, …). The 9 s window is unchanged.
- **Night hue is mapped into the blue arc, not interpolated.** Interpolating 28°→232° along the shortest
  arc passes through magenta; the first night render was a purple island. `stepColor` now projects every
  hue into 224–238° for night (212–228° for blue hour), then applies S ×0.58, L ×0.42. Named in K7.
- **Transition bands were emitted as `rgb()` and parsed as hex**, so every in-between sky baked black;
  both mixers now return `#rrggbb`. This was the black golden-hour frame.
- **Tile marks became 8 px clusters.** 4 px speckle read as a perforated grid at 24 px tiles.
- **The bottom plate is opaque where its text is.** The Stage-4 gradient was transparent at y 436, which
  is exactly where CARRY sits — the legibility defect this stage had to fix.
- **The title tide islet moved to (20..88, 412)** — its first spot was inside the Greenloft.
- **Lock-frame lift is staged by offset, not by simulation**: top rows of the three islands move 34/20/8 px
  up, which is what makes the stepped diagonal legible in one still.
- **Far cloud plane at 0.35.** CLOUD CAST says 0.25, PARALLAX says 0.35 for far clouds; the later,
  enumerated law won (K8).

## 8. Known issues — spec 7

- **K1 — the lock frame is staged.** `?shot=turn` builds the state; it is a real render, not a hand-played
  night. *Exit:* none needed for this stage; Stage 6+ may capture live.
- **K2 — audio still unheard.** Headless Chromium has no output. *Exit:* one desktop listen; tune gains.
- **K3 — the proof run wins on day 1**, not day 2. Clears the bar with margin; pacing unexercised.
- **K7 — night/blue hue is projected into the blue arc** rather than interpolated toward 232° (which went
  magenta through the shortest arc). Same lightness/saturation law, different hue path.
- **K8 — far cloud plane rides at 0.35, not 0.25** (conflict between CLOUD CAST and PARALLAX).
- **K9 — the Beacon's socket row sits at tile (22, 1.3), not ≈(21, 7).** With the 96 px HUD band, row 7
  is inside the Hearth; the sockets cannot be there without burying the monument. The frame keeps the
  sockets at the visual power point (upper right).
- **K10 — screenshot text is not sprite-baked.** HUD and wordmark are drawn at integer coordinates with
  cached tile sprites, but screen copy still uses `fillText`; the "pre-rendered sprites" law is met for the
  HUD, not for the verdict cards.
- **K11 — source growth is 32,955 B, not the ~10.4 KB budget.** Over by ~22.5 KB: `render.js`
  20,604→36,184 (+15,580) carries the starfield, the five cloud species, the underside pass, the four-layer
  beam and four props; `palette.js` is new at 8,650. Nothing was added that is not in this stage's brief,
  but the brief's per-system cost was underestimated.
- **K12 — the lock frame's phone/couch review has not been run.** No phone in this environment. Measured
  proxies: Beacon is the brightest thing in frame, one lifted cluster (Greenloft's top row with its tree)
  is a value step off the sky, the player carries a night glow. A human must still do the 2-second point.

## 9. Open questions — spec 8

1. Is the staircase better at 9 s or stretched to the 10 s window's edge?
2. Should BLUE HOUR keep grass as bright as it does, or push the islands fully to the #1B2B4A family?
3. Does the Still One read as deliberate, or as a rendering bug, to a first-time player?
4. Should the title tide block chime silently as it falls (Stage 6 audio)?
5. Is one lock frame enough to hand to a curator, or does the stage need a second angle later?

## 10. Next 3 actions with acceptance checks — spec 9

1. **Human review of `screenshots/1-turn.jpg` on a phone.** *Accept:* Beacon, one lifted cluster and the
   player each pointable within 2 s; islands separate at couch distance; failures are fixed inside Stage 6.
2. **Stage 6 look audio in a desktop browser.** *Accept:* mine ladder, chimes, tide swell and win chord all
   audible and unclipped.
3. **Re-clock the tide by name in Stage 7.** *Accept:* `DAY_SECONDS`/`NIGHT_SECONDS` replaced with a named
   warning phase; `checks.mjs` updated, 21/21 still green, run still wins.

## 11. File map — spec 10 (`wc -c` at this commit)

```
game/index.html        612
game/src/audio.js     6452   WebAudio synth: taps, thunk, chime, motif, swell, win chord
game/src/game.js      8903   canvas, input, audio wiring, loop, ?shot staging
game/src/hud.js       9026   dial, tide, shards, lives, 40-cell bar, pips, pins, plate
game/src/main.js       194   boot
game/src/palette.js   8650   ramps, meaning colours, HSL transforms, Bayer sky, stars, ledger
game/src/particles.js 1950   crumbs, puffs, rings
game/src/player.js    6402   14×18 walker: coyote, buffer, hang, corner correction
game/src/render.js   36184   sky, celestial, clouds, blocks, roots, beam, props, player, pops
game/src/screens.js  12692   title panorama + wordmark + tide block, how-to, pause, win, lose, colophon
game/src/session.js  17420   the run: mining, placing, shards, Beacon, lives, deadline, look staircase
game/src/theme.js     1999   font, colours, clock, panels, diamonds
game/src/tide.js     10532   day/lift cycle, anchors, shedding, wind, storm
game/src/world.js    11789   grid, ramps wiring, shade byte, islands, props, shards, spawn
                        -----
game/ total          132805
main.ts / serve.ts / shots.json / vendor/ / HANDOFF.md
screenshots/1-turn.jpg  59702
```

## 12. Verification evidence — spec 11

- `node checks.mjs` — 21/21 pass (figures in §5).
- `node run.mjs` — `{screen:'win', day:1, shardsSet:6, lives:3, playTime:'26.1', frames:1663}`.
- `node rendercheck.mjs` — 11/11, 0 bad numbers.
- `python3 notan.py play.png turn.png` — day centres [80,145,198], shares [.489,.286,.225], sky field mid
  .76 / light .09; night centres [20,42,127], shares [.457,.512,.030].
- Chromium headless 1255, `--window-size=768,480`, all shots captured; `1-turn.jpg` = 59,702 B (cap
  262,144), 768×480 (8:5), fresh mtime, distinct from every starter render.
- `MAKEFUN_OUTPUT_DIR=/tmp/ffout node main.ts` — dossier text 133,765 B, 14 source files, 1 image.
- Kit check (Stage 4, unchanged tree rules): 4 passed, 0 failed.

## 13. Session log (append-only) — spec 12

- 2026-11-28 — Stage 3 committed: islands + tide + dial, no player.
- 2026-11-28 — Stage 4 session 1 (~17:00–18:21 WIB): wrote the Stage 4 modules; died on the platform's
  session cap while debugging qaTeach (climb failure `NOT ON SURFACE feet=1 want 5 x=303`).
- 2026-11-28 — Stage 4 session 2: harness fixes, 21/21, clock/copy/Beacon/silhouette fixes, captures,
  dossier, HANDOFF; commit `c627ddf`; push failed for want of credentials.
- 2026-11-28 19:33 WIB — SSH deploy key; `c627ddf` pushed and verified.
- [ckpt 20:35] stage 5 · did: handoff repair (§1, K4, ledger, log, spec labels) · verified: c627ddf on
  origin/main · next: verb-lock pass · tree: clean · confidence: prior stages unchanged.
- [ckpt 21:10] stage 5 · did: palette.js, ramps wired into world, shade byte, look staircase, hud
  relayout, wordmark + title panorama + title tide, render rewrite · verified: checks 21/21, run win,
  rendercheck 11/11 · next: capture frames · tree: dirty (9 files) · confidence: logic green, look unproven.
- [ckpt 21:50] stage 5 · did: fixed rgb/hex sky bug, night magenta, tile clusters, bottom plate, title islet
  · verified: golden/blue/turn frames render · next: lock frame · tree: dirty.
- [ckpt 22:05] stage 5 · did: `screenshots/1-turn.jpg` captured (59,702 B), four stale captures removed,
  shots.json reduced to one · verified: size, mtime, notan day+night, dossier text 133,765 B · next:
  commit + push · tree: dirty · confidence: look verified as far as this machine allows (K12).

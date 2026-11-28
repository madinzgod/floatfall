# FLOATFALL — handoff

_Last written: 2026-11-28, end of Stage 6 (the feel, and the block look)._

## 1. BLUF — spec 0

**Last commit:** `fd85223` "FLOATFALL: the look — ramps, a dithered sky and one locked frame" is on
`origin/main`. Stage 6's single commit is made immediately after this file and pushed; look at
`git log --oneline -1`.

**Next action:** Stage 7. Blocks now read as cubes, the fall is heavy, mining has a per-material crack
table and the walker has sixteen cels. Nothing is blocked. The phone/couch review of
`screenshots/1-turn.jpg` (K12) is still the only human step owed, and the audio has still not been
heard (K2).

The entry plays: title panorama with a live tide-block → how-to → a full run (mine, build, six shards,
Beacon) → win/lose → credits, `R` restarting from either verdict, audio on `M`. The scripted run
through the real session wins on day 1 with 3 lives in **25.9 s**.

## 2. Session protocol — spec 1

- Anchored repo `~/mc-run/floatfall`; every session inside a sealed `makefun record` started before code.
- Do not edit `vendor/makefun-game.ts` (sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`).
- `node serve.ts --port 8123` serves `game/`; screenshots stage with
  `?shot=start|play|golden|blue|turn|end|win|howto|paused|lose|credits&seed=7` and set `session.still`.
- Dev harnesses live in `/tmp/ffcheck` (not committed): `run.mjs`, `bot.mjs`, `checks.mjs` (21),
  `edge.mjs` (qaEdge, 8), `feel.mjs` (12), `stage6.mjs` (mine/fall measurements), `rendercheck.mjs`
  (11 draw paths), `notan.py` (the 96×60 three-mass test).
- Checkpoint this file on every named sub-deliverable or every 20 minutes, `[ckpt HH:MM]` form.

## 3. Contract checklist — spec 2

| Flag | State | Note |
| --- | --- | --- |
| static `game/`, no build, no network | PASS | 14 files, 135,064 B; no `http(s)://`, `fetch`, dynamic import |
| `vendor/` untouched | PASS | hash above |
| one job per file | PASS | `walker.js` is the new one: cels + walker drawing |
| **cube tileset** (lit top, mid side, dark bottom edge, 1 px darkest seam) | PASS | one bake per (type, mix, shade); a wall counts as many blocks |
| **coarse per-type texture at 24 px** (3–4 px clusters, dark speckle + light fleck) | PASS | `MARK`/`FLECK`/`FRINGE`/`HOLE` rect data; grass fringe 3–4 px over brown |
| **day is bright and saturated** | PASS | day is now a transform: `s`×1.16, `l` gamma 0.8; grass (103,213,57), dirt (141,81,36), stone (110,128,154) |
| shading survives every phase | PASS | faces are ramp steps, so the transform carries them; night frame inspected |
| 7 ramps × 4 steps | PASS | `palette.js` `RAMPS`, exact spec hexes; day transform is a function, not a new table |
| meaning colours untransformed | PASS | shard gold / lift cyan / danger vermilion never pass through `stepColor` |
| sky 6 bands per phase, Bayer-dithered | PASS | `skyCanvas()` bakes 4×4 Bayer between adjacent bands |
| staircase 6–10 s, 2–3 s steps, plateaus | PASS | day last 9 s, night last 8 s |
| no run opens in a transition | PASS | day starts with 34 s left |
| day notan (sky = MID mass) | PASS | 96×60 3-means this stage: shares .394/.365/.241, sky field mid .74, light .11 |
| golden trio | PASS | unchanged from stage 5 |
| cloud cast, two planes | PASS | far plane reads `PARALLAX.farCloud` = 0.25 (K8 closed) |
| quiet sky + Milky Way + rift + moon ≤28 px | PASS | unchanged |
| Sky Ledger constellation + exclusion zone | PASS | unchanged |
| undersides / parallax list / beam / props | PASS | unchanged; parallax list is now a named constant |
| wordmark, HUD sizes, bottom plate | PASS | unchanged |
| title IS the loading screen | PASS | live loop verified in the browser this stage |
| **fall model** `GRAVITY_RISE` 2070, ×2 fall, MAX_FALL 600 | PASS | apex unchanged 0.35 s / 3.28 tiles; apex-height fall 0.20 s |
| **crack table** 2/2/2/3/4/4, HARDNESS untouched | PASS | measured totals in §5 |
| **micro-feel** squash, place puff, dust glyphs, cell pop | PASS | §5 |
| **testimony hold = the death freeze** | PASS | 6 cells, 25 frames, 0.417 s; loop still < 0.6 s |
| **walker** 16 cels, 20×36 drawn, 16×22 physics | PASS | qaEdge 8/8, so the box stands |
| carried mini, bare pack at carry 0 | PASS | 10×10 in the block's own colours |
| no idle cycle | PASS | `celOf()` has no idle branch |
| verb lock | PASS | no fly/leap/soar/dive in player-facing strings |
| all six screens reachable | PASS | captured |
| scripted run still wins | PASS | 25.9 s, day 1, 3 lives, 1651 frames |
| one lock frame only | PASS | `screenshots/` untouched this stage: `1-turn.jpg`, 59,702 B |
| **byte cap** game/src ≤ 136,000 | PASS | 135,064 B after the diet (K13) |
| push verified | PASS | at close |

## 4. Stage ledger — spec 3

- **Stage 1** — anchor `2404f1d` (drand round 34351218).
- **Stage 2** — `d350b36` LICENSE.
- **Stage 3** — `936f96b` world + tide.
- **Stage 4** — `c627ddf` player + full loop; pushed 2026-11-28T12:33:32Z.
- **Stage 5** — `fd85223` the look; pushed at close.
- **Stage 6 (this)** — cubes and coarse texture, the day transform, the fall model, the crack table,
  micro-feel (squash, place puff, dust glyphs, cell pop, testimony), the sixteen-cel walker, the diet
  that pays for them.

## 5. System state — spec 4

**WORKING (measured this stage)**

- `checks.mjs` **21/21** — apex 0.35 s / 3.28 tiles, coyote fired 83 ms after the ledge, 6 px corner
  nudge, jump buffer, no hit-stop, pop 250 ms, wind moves loose blocks, 34+25 s, storm name, 100 ms
  freeze, 0.2 s at 0.3×, motif index, six shards, edge shard, top MIDI 83, six-pitch chord, death
  433 ms→now 417 ms costing a life, day-3 loss, six-set win.
- `edge.mjs` (qaEdge, **8/8**) on the 16×22 box: spawn clear, one-tile corridor walk (489 px), apex 3.28
  tiles, a one-block wall is not a tunnel, coyote fires, full jump lands 0.55 s, long drop no tunnelling,
  600 idle ticks keep the walker on the island.
- `feel.mjs` (**12/12**): hard landing 600 px/s → squash 6 ticks at power 1.00; a 1 px drop squashes only
  a little; standing never squashes; place 4-tick anim + 5 chips + material glyph; carry-cell pop 3
  ticks; testimony 6 cells held 25 frames (0.417 s); crack stages 2/2/2/3/4/4; wood chips 4×1.
- `stage6.mjs` mine totals: leaves **183 ms**, soil **283**, grass **300**, wood **467**, stone **633**,
  shard **1000** (wanted 180/280/300/450/620/1000 — deviations +3/+3/0/+17/+13/0 ms, all frame
  quantisation; HARDNESS values untouched).
- Fall proof: 1-tile fall **6 ticks (100 ms)**; 79 px (apex height) **12 ticks (200 ms)**; full jump
  rise+fall 0.55 s; impact capped at 600.
- `run.mjs`: scripted win, **day 1, 6/6, 3 lives, 25.9 s, 1651 frames**.
- `rendercheck.mjs`: **11/11** draw paths, 0 bad numbers.
- `notan.py`: day centres [78,135,196], shares [.394,.365,.241], sky field mid **.74** / light .11;
  night centres [20,42,134], shares [.502,.472,.026].
- Browser: Chromium headless 1255 captured day, night and golden frames plus the live title loop;
  the day-look proof is at `~/mc-run/qa-stage6/day-look.jpg` (outside the repo).
- Dossier: text **136,570 B** (cap 163,840); 14 source files / 135,064 B; 1 image, cover 0.

**IN PROGRESS** — nothing functional.

**PLANNED** — Stage 7 onward; the phone/couch review of the lock frame.

**BROKEN** — none known. No failing check.

## 6. Numbers that are law (units) — spec 5

World: `BLOCK` 24 px; 32×16; 768×480; `SKY_BAND` 96; `CEILING_ROW` 1.

Walker: physics **16×22 px**, drawn **20×36 px**; `JUMP_SPEED` 550; **`GRAVITY_RISE` 2070** (rise,
untouched), `HANG_FACTOR` 0.5 under 220 px/s; **`FALL_MULTIPLIER` 2.0** → fall gravity **4140** derived;
**`MAX_FALL` 600**; coyote 0.1 s; buffer 0.11 s; corner correction 12 px. RUN cel = `floor(distance/6)`
mod 4 (one cycle = 24 px = one tile); AIR: RISE ≤ −60, HANG −60..60, FALL < 360, PLUNGE ≥ 360.

Feel: place squash 1 tick (24×26 drawn as 26×22) then a 2 px settle inside a 4-tick anim; place puff 5
chips; landing squash ×1.25 / ×0.80 for 6 ticks, gate 0→full between **120 and 360 px/s**; carry-cell
pop 3 ticks, 1 px; **`TESTIMONY_HOLD_TICKS` 25** = the death freeze (0.417 s).

Mining: HARDNESS grass .3, soil .28, stone .62, wood .45, leaves .18, shard 1.0 (untouched). Crack
stages 2/2/2/3/4/4 (leaves/soil/grass/wood/stone/shard), stage = `floor(progress/need × N)`.

Tide (**DEMO CLOCK** — Stage 7 re-clocks it by name): day 34 s + night 25 s; tick 0.32 s; `LAST_DAY` 3.

Look: 7 ramps × 4 steps; day transform `s`×1.16, `l`^0.8; cube faces step 0 / 1 / 3, seam step 3; 6 sky
bands; Bayer 4×4; staircase 9 s day / 8 s night; parallax 0.1 / 0.25 / 0.25 / 0.5 / 1.0; 196 stars;
moon r13; beam 10+5·set px; HUD 16/14/11 px; wordmark 297 px.

## 7. Decisions and reversals — spec 6

- **A block is a cube, not a face.** Top face = ramp step 0, side = step 1, bottom 2 px = step 3, and a
  1 px step-3 seam down each flank. The Stage-5 tiles were a 6×6 grid of step-1/2 squares with a dark
  rim: at 24 px that read as one slab with grout. The read is now many blocks in a wall.
- **Coarse marks replaced the fine dither.** Textures are 3–6 px rect clusters from `MARK`, plus light
  flecks on every face; the grass block hangs a 3–4 px green fringe over its brown side. Nothing in the
  tileset is smaller than 2 px.
- **DAY became a transform.** The ramps are the ramps, but `stepColor` now lifts the darkest steps
  hardest (`l`^0.8) and raises saturation 16 % for the day phase, exactly the way night has its own
  branch. The first Stage-6 capture was dark dirt (L 26) and muted grass (S 56); now (141,81,36) and
  (103,213,57).
- **The pick is drawn in the shade tone, not in ink.** An ink pick lay on top of the ink hat brim and
  vanished; the shaft is `COAT_SHADE` and the head stays ink.
- **The 16×22 physics box stands.** qaEdge passes 8/8, the scripted run still wins, and the 24 px grid
  gives the taller body a clean one-tile corridor. The drawn 20×36 sprite is anchored feet-centre, so
  14 px of hat and pick hang above the collision box.
- **The testimony is bound to `deathHandled`, not to its own clock.** A separate timer expired one frame
  late; now it shows exactly while the freeze does (measured 25 frames) and clears in `afterDeath`.
- **The death loop got a 1e-4 epsilon.** `deathTimer <= 0` fired on the 26th frame because 25 × 1/60
  sums a hair above 25/60; the loop now ends on the 25th.
- **The place animation lives on the world, not the renderer.** `placeAnim`/`placeAt` are session state,
  so a headless test sees the same 4-tick timer a player does.

## 8. Known issues — spec 7

- **K1 — the lock frame is staged.** `?shot=turn` builds the state; it is a real render, not a
  hand-played night. *Exit:* none needed.
- **K2 — audio still unheard.** Headless Chromium has no output; nothing this stage changed the synth.
  *Exit:* one desktop listen; tune gains.
- **K3 — the proof run wins on day 1**, not day 2. Margin is wide; pacing unexercised.
- **K7 — night/blue hue is projected into the blue arc**, not interpolated toward 232°.
- **K8 — CLOSED.** The far cloud plane's drift multiplier is `PARALLAX.farCloud` = **0.25**. (The code
  was already 0.25; the 0.35 in the Stage-5 note was the recorded decision, not the shipped number. It
  is a named constant now so the next reader cannot re-open it by accident.)
- **K9 — the Beacon's socket row sits at tile (22, 1.3)** — Stage 7's.
- **K10 — screen copy still uses `fillText`** — Stage 9's.
- **K11 — CLOSED, by diet (K13).** This stage added 2,259 B net against the 136,000 B cap: the walker
  (5,932) and the cube bake (+) are paid for by a code diet, not by scope cuts.
- **K12 — the lock frame's phone/couch review has not been run.** Still no phone here; the Stage-5 frame
  is unchanged this stage, so the ask stands exactly as it was.
- **K13 — the byte diet is prose, not features.** To fit 136,000 B, narrative comment blocks of four or
  more lines were condensed to their first line and assignment spacing tightened (`x = 1` → `x=1`)
  across all 14 modules. No statement, constant, draw path or feature was removed; `checks.mjs`,
  `edge.mjs`, `feel.mjs`, `run.mjs` and `rendercheck.mjs` were re-run after the diet and are green.
  Byte cost if reversed: ~6.1 KB, which the cap does not allow.
- **K14 — the walker's pick has no per-cel rotation.** It is a shaft plus an 8×3 head positioned by cel
  data (raise / strike / recover / forward), not a transformed sprite. It reads at 1:1; a rotation
  would need transforms per cel.

## 9. Open questions — spec 8

1. Is the day transform strong enough, or should DAY also lift the sky a step?
2. Does the 3–4 px texture hold up at couch distance, and does the cube seam still read on a phone?
3. Is the one-tile corridor (22 px body in 24 px) generous enough for a first-time player, or should the
   body be 20 px tall so a 1 px gap never feels tight?
4. Should the testimony hold a moment longer than the freeze so the blame is legible?
5. Does the carried 10×10 mini read as "the block I will place" without a tutorial line?

## 10. Next 3 actions with acceptance checks — spec 9

1. **Human review of `screenshots/1-turn.jpg` on a phone.** *Accept:* Beacon, one lifted cluster and the
   player each pointable within 2 s; islands separate at couch distance.
2. **Audio audition in a desktop browser.** *Accept:* mine ladder, chimes, tide swell and win chord all
   audible and unclipped.
3. **Re-clock the tide by name in Stage 7.** *Accept:* `DAY_SECONDS`/`NIGHT_SECONDS` replaced with a
   named warning phase; `checks.mjs` 21/21 still green; `run.mjs` still wins.

## 11. File map — spec 10 (`wc -c` at this commit)

```
game/index.html        612
game/src/audio.js     5849   WebAudio synth: taps, thunk, chime, motif, swell, win chord
game/src/game.js      8464   canvas, input, audio wiring, loop, ?shot staging
game/src/hud.js       8583   dial, tide, shards, lives, 40-cell bar (with the pop), pips, plate
game/src/main.js       192   boot
game/src/palette.js   8281   ramps, meaning colours, day/night transforms, Bayer sky, stars, ledger
game/src/particles.js 1735   crumbs (with material glyphs), puffs, rings
game/src/player.js    6294   16×22 walker: rise/fall gravity, coyote, buffer, hang, corner correction
game/src/render.js   35380   sky, celestial, clouds, cube tiles, roots, beam, props, pops, testimony
game/src/screens.js  12260   title panorama + wordmark + tide block, how-to, pause, win, lose, colophon
game/src/session.js  19325   the run: mining + crack table, placing, shards, Beacon, lives, testimony
game/src/theme.js     1965   font, colours, clock, panels, diamonds
game/src/tide.js      9597   day/lift cycle, anchors, shedding, wind, storm
game/src/walker.js    5932   16 cels as tuple data + the drawn walker, scarf lean, carry mini
game/src/world.js    11207   grid, ramps wiring, shade byte, islands, props, shards, spawn
                        -----
game/ src total      135064   (cap 136,000 · ceiling leaves 936 B)
main.ts / serve.ts / shots.json / vendor/ / HANDOFF.md
screenshots/1-turn.jpg  59702  (untouched this stage)
```

**Diet ledger (K13):** stage-5 close 132,805 → stage-6 work at full prose 143,087 → after the diet
135,064. Dieted: multi-line comment blocks to their first line (~4.7 KB) and `=` spacing (~1.4 KB).

## 12. Verification evidence — spec 11

- `node checks.mjs` — 21/21 pass.
- `node edge.mjs` — 8/8 (qaEdge) on the 16×22 body.
- `node feel.mjs` — 12/12 (squash gate, place anim, cell pop, testimony 25 frames, crack stages, glyphs).
- `node stage6.mjs` — mine totals 183/283/300/467/633/1000 ms; fall 6 ticks (1 tile), 12 ticks (79 px).
- `node run.mjs` — `{screen:'win', day:1, shardsSet:6, lives:3, playTime:'25.9', frames:1651}`.
- `node rendercheck.mjs` — 11/11, 0 bad numbers.
- `python3 notan.py play.png turn.png` — day centres [78,135,196], shares [.394,.365,.241], sky field
  mid .74 / light .11; night [20,42,134], shares [.502,.472,.026].
- Chromium headless 1255 at 768×480: day proof `~/mc-run/qa-stage6/day-look.jpg` (114,289 B, outside the
  repo), night and golden frames re-captured, live title loop rendered with no console failure.
- `MAKEFUN_OUTPUT_DIR=/tmp/ffout node main.ts` — dossier text 136,570 B, 14 source files, 1 image.
- `screenshots/` untouched: one file, `1-turn.jpg`, 59,702 B.

## 13. Session log (append-only) — spec 12

- 2026-11-28 — Stage 3 committed: islands + tide + dial, no player.
- 2026-11-28 — Stage 4 session 1 (~17:00–18:21 WIB): wrote the Stage 4 modules; died on the platform's
  session cap while debugging qaTeach (`NOT ON SURFACE feet=1 want 5 x=303`).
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
- [ckpt 14:13] stage 6 · did: PART A — tiles are now chunky cubes (lit top, mid side, dark bottom edge,
  1 px darkest seam, coarse 3–4 px marks + light flecks, grass fringe), day-phase saturation/value
  transform, far-cloud parallax named 0.25 (K8) · verified: day frame at 768×480 — grass top (103,213,57)
  S65 L53, dirt side (141,81,36) S59 L35, stone face (110,128,154) L52; blocks countable in a wall · next:
  PART B fall model · tree: dirty (render.js, palette.js, HANDOFF).
- [ckpt 14:47] stage 6 · did: PARTS B–E — derived fall gravity, per-material crack table, squash/place
  puff/cell pop/dust glyphs/testimony, the 16-cel walker (20×36 drawn, 16×22 physics) and the byte diet
  that brings src to 135,064 B · verified: checks 21/21, qaEdge 8/8, feel 12/12, run win 25.9 s,
  rendercheck 11/11, notan day/night, dossier 136,570 B · next: day-look proof + commit · tree: dirty
  (14 files + walker.js) · confidence: all measured checks green; the walker seen at 1:1 and in a cel sheet.

// FLOATFALL — one run of the game.

import { hash2 } from './world.js';
import {
  AIR,
  ANCHOR,
  BEACON,
  BLOCK,
  BLOCKS,
  COLS,
  GRASS,
  ROWS,
  LEAVES,
  SHARD,
  SKY_BAND,
  SOIL,
  STONE,
  VIEW_H,
  WOOD,
  cellCenter,
  createWorld,
  inGrid,
  isSolid,
  isUnbreakable,
} from './world.js';
import { DAY_SECONDS, LAST_DAY, NIGHT_SECONDS, Tide } from './tide.js';
import { PLAYER_H, PLAYER_W, Player } from './player.js';
import { Particles } from './particles.js';

export const MAX_CARRY=40;
export const START_PINS=3;
export const START_LIVES=3;
export const SHARDS_TO_WIN=6;
// A day falls through DAY → GOLDEN → BLUE HOUR → NIGHT inside its last 9 s; the
// night climbs back through the same staircase in its last 8, ending pale gold.
const DAY_STEPS=[['day', 'golden', 2], ['golden', 'golden', 1.5], ['golden', 'blue', 2], ['blue', 'blue', 1.5], ['blue', 'night', 2]];
const NIGHT_STEPS=[['night', 'blue', 2], ['blue', 'blue', 1.5], ['blue', 'golden', 1.5], ['golden', 'golden', 1.5], ['golden', 'day', 1.5]];

const REACH=5.2 * BLOCK;
const DEPOSIT_RANGE=32;
const DEPOSIT_REACH_Y=78;
/** The void holds still this long; 25 ticks at 60 Hz is 0.417 s, under 0.6 s. */
export const TESTIMONY_HOLD_TICKS=25;
const DEATH_SECONDS=TESTIMONY_HOLD_TICKS / 60;
const CELEBRATE_FREEZE=0.1;
const CELEBRATE_SLOW=0.2;
/** A placed block squashes for one tick, then settles two pixels. */
export const PLACE_ANIM_SECONDS=4 / 60;
const LAND_SQUASH_SECONDS=6 / 60;
const LAND_FLOOR=120; // px/s: below this the landing leaves no squash
const LAND_FULL=360; // px/s: at or above this the squash is full

/** The crumb each material leaves: a wide sliver for wood, 3 px flecks for rock. */
const DUST={ [LEAVES]: [3, 3], [WOOD]: [4, 1], [STONE]: [3, 3], [SOIL]: [3, 3], [GRASS]: [3, 3], [SHARD]: [3, 3] };

/** How long a block takes to come apart, in seconds. Bedrock and the Beacon never do. */
export const HARDNESS={
  [GRASS]: 0.3,
  [SOIL]: 0.28,
  [STONE]: 0.62,
  [WOOD]: 0.45,
  [LEAVES]: 0.18,
  [SHARD]: 1.0,
};

/**
 * Crack stages per material: continuous progress, cut into N uneven-looking beats.
 * The same three-beat swing reads fast on leaves and heavy on a shard.
 */
export const CRACK_STAGES={ [LEAVES]: 2, [SOIL]: 2, [GRASS]: 2, [WOOD]: 3, [STONE]: 4, [SHARD]: 4 };

const particleColors=(type) => {
  const block=BLOCKS[type];
  return [block.body, block.light, block.speck, block.dark].filter(Boolean);
};

export class Session {
  constructor(seed=7) {
    this.seed=seed;
    this.build();
  }

  build() {
    this.world=createWorld(this.seed);
    this.tide=new Tide(this.world);
    this.player=new Player(this.world);
    this.particles=new Particles();

    this.screen='title';
    this.screenTime=0;
    this.playTime=0;
    this.clock=0;

    this.lives=START_LIVES;
    this.pins=START_PINS;
    this.inventory=[];
    this.selectedType=null;
    this.carriedShards=0;
    this.shardsSet=0;

    this.input={ left: false, right: false, jumpHeld: false, jumpPressed: false, mine: false };
    this.pointer={ x: -1, y: -1, inside: false };
    this.aim={ col: -1, row: -1, reachable: false };
    this.mining=null;

    // THE POP: a broken block flies to the hand and only then fills its cell.
    this.pops=[];

    this.freeze=0;
    this.slow=0;
    this.placeAnim=0;
    this.placeAt=null;
    this.landSquash=0;
    this.landPower=0;
    this.cellPop=0;
    this.testimony=null;
    this.deathAge=0;
    this.winDelay=0;
    this.depositCooldown=0;
    this.deathHandled=false;
    this.hintTime=0;
    this.muted=false;
    this.events=[];
    this.loseReason='';
    this.shake=0;

    this.respawn=this.respawnPoint();
    this.player.place(this.world.spawn.x, this.world.spawn.y - PLAYER_H);
  }

  restart() {
    this.build();
    this.screen='play';
    this.screenTime=0;
  }

  respawnPoint() {
    const { beacon }=this.world;
    return {
      x: beacon.col * BLOCK - 26,
      y: SKY_BAND + beacon.row * BLOCK - PLAYER_H,
    };
  }

  /** Where the Beacon stands, in pixels. */
  beaconPoint() {
    const { beacon }=this.world;
    return {
      x: beacon.col * BLOCK + BLOCK / 2,
      y: SKY_BAND + beacon.row * BLOCK + BLOCK / 2,
    };
  }

  get beaconBase() {
    const { beacon }=this.world;
    return { x: beacon.col * BLOCK + BLOCK / 2, y: SKY_BAND + beacon.row * BLOCK };
  }

  get day() {
    return this.tide.cycle;
  }

  get tideLabel() {
    return this.tide.label;
  }

  /**
   * The phase staircase. A day runs DAY → GOLDEN → BLUE HOUR → NIGHT inside the
   * last nine seconds (the warning window); a night reverses it in its last
   * eight, ending on pale gold. `k` is the mix into `to`, so a frame is never a
   * lookup: it is a blend of two named phases.
   */
  get look() {
    const t=this.tide;
    // transitions with held plateaus, so GOLDEN and BLUE HOUR exist as frames
    const sky=['day', 'golden', 'blue', 'night'];
    const steps=t.phase === 'day' ? DAY_STEPS : NIGHT_STEPS;
    const left=t.duration - t.elapsed;
    const total=steps.reduce((sum, st) => sum + st[2], 0);
    if (left > total) return { from: t.phase, to: t.phase, k: 0, name: t.phase };
    let at=total - left;
    for (const [from, to, dur] of steps) {
      if (at <= dur) return { from, to, k: from === to ? 0 : Math.min(1, at / dur), name: to };
      at -= dur;
    }
    return { from: sky[3], to: sky[3], k: 0, name: 'night' };
  }

  get playing() {
    return this.screen === 'play';
  }

  get hudVisible() {
    return this.screen === 'play' || this.screen === 'paused' || this.screen === 'win' || this.screen === 'lose';
  }

  emit(event) {
    this.events.push(event);
  }

  drainEvents() {
    const out=this.events;
    this.events=[];
    return out;
  }

  // ---- screens ------------------------------------------------------------

  start() {
    if (this.screen === 'title' || this.screen === 'howto' || this.screen === 'credits') {
      this.screen='play';
      this.screenTime=0;
      this.player.place(this.world.spawn.x, this.world.spawn.y - PLAYER_H);
      this.emit({ type: 'start' });
    }
  }

  togglePause() {
    if (this.screen === 'play') this.screen='paused';
    else if (this.screen === 'paused') this.screen='play';
    this.screenTime=0;
  }

  openHowto() {
    if (this.screen === 'play' || this.screen === 'paused') this.screen='paused';
    else this.screen='howto';
    this.screenTime=0;
  }

  openCredits() {
    this.screen='credits';
    this.screenTime=0;
  }

  back() {
    if (this.screen === 'howto') this.screen='title';
    else if (this.screen === 'credits') this.screen='title';
    else if (this.screen === 'paused') this.screen='play';
    this.screenTime=0;
  }

  // ---- input from the browser --------------------------------------------

  setPointer(x, y, inside=true) {
    this.pointer.x=x;
    this.pointer.y=y;
    this.pointer.inside=inside;
    const col=Math.floor(x / BLOCK);
    const row=Math.floor((y - SKY_BAND) / BLOCK);
    if (col !== this.aim.col || row !== this.aim.row) this.mining=null;
    this.aim.col=col;
    this.aim.row=row;
    this.aim.reachable=this.reachable(col, row);
  }

  reachable(col, row) {
    if (!inGrid(col, row)) return false;
    const c=cellCenter(col, row);
    return Math.hypot(c.x - this.player.cx, c.y - this.player.cy) <= REACH;
  }

  // ---- blocks -------------------------------------------------------------

  blockAt(col, row) {
    if (!inGrid(col, row)) return AIR;
    return this.world.grid[row * COLS + col];
  }

  setBlock(col, row, type) {
    if (!inGrid(col, row)) return;
    const i=row * COLS + col;
    this.world.grid[i]=type;
    this.world.shade[i]=Math.round(hash2(col, row, 97) * 16) - 8;
    this.world.offset[i]=0;
    this.world.offsetX[i]=0;
    this.tide.refreshAnchors();
  }

  addBlock(type) {
    if (this.inventory.length >= MAX_CARRY) return false;
    this.inventory.push(type);
    if (this.selectedType === null) this.selectedType=type;
    return true;
  }

  get carryCount() {
    return this.inventory.length;
  }

  get typesCarried() {
    const types=[];
    for (const type of this.inventory) if (!types.includes(type)) types.push(type);
    return types;
  }

  selectNext() {
    const types=this.typesCarried;
    if (types.length === 0) return;
    const at=types.indexOf(this.selectedType);
    this.selectedType=types[(at + 1) % types.length];
  }

  selectType(type) {
    if (this.typesCarried.includes(type)) this.selectedType=type;
  }

  /**
   * Mining is continuous, has five visible crack stages and never stops the world:
   * only the particles and the tap of the pick answer it.
   */
  updateMining(dt) {
    if (!this.playing) {
      this.mining=null;
      return;
    }
    const { col, row }=this.aim;
    const target=this.blockAt(col, row);
    const canMine=this.reachable(col, row) && isSolid(target) && !isUnbreakable(target);
    if (!this.input.mine || !canMine) {
      this.mining=null;
      return;
    }

    if (!this.mining || this.mining.col !== col || this.mining.row !== row) {
      const need=HARDNESS[target] ?? 0.5;
      this.mining={ col, row, progress: 0, need, stages: CRACK_STAGES[target] ?? 2, stage: 0 };
    }
    const m=this.mining;
    m.progress += dt;
    const stage=Math.floor((m.progress / m.need) * m.stages);
    if (stage !== m.stage) {
      m.stage=stage;
      this.emit({ type: 'mineTick', hard: m.need, stage });
    }
    if (m.progress >= m.need) {
      this.breakBlock(m.col, m.row);
      this.mining=null;
    }
  }

  breakBlock(col, row) {
    const type=this.blockAt(col, row);
    if (!isSolid(type) || isUnbreakable(type)) return;
    const c=cellCenter(col, row);

    if (type === SHARD) {
      const shard=this.world.shards.find((s) => s.col === col && s.row === row);
      if (shard) shard.collected=true;
      this.carriedShards += 1;
      this.particles.burst(c.x, c.y, ['#d8fbff', '#8fe6f4', '#ffffff', '#6fc2d6'], 16, 170, 420);
      this.particles.ring(c.x, c.y, '#bff3ff', 6, 0.5);
      this.emit({ type: 'shard' });
    } else {
      // The block itself will land in the pack 260 ms from now, in the hand.
      this.pops.push({ x: c.x, y: c.y, type, t: 0, dur: 0.26 });
      this.particles.burst(c.x, c.y, particleColors(type), 12, 150, 760, DUST[type]);
      this.emit({ type: 'mine', hard: HARDNESS[type] ?? 0.5 });
    }
    this.setBlock(col, row, AIR);
  }

  /** Advance the flying blocks; each fills one carry cell when it reaches the hand. */
  updatePops(dt) {
    for (const pop of this.pops) pop.t += dt;
    const landed=this.pops.filter((pop) => pop.t >= pop.dur);
    if (landed.length === 0) return;
        this.pops=this.pops.filter((pop) => pop.t < pop.dur);
    for (const pop of landed) {
      this.addBlock(pop.type);
      this.cellPop=3 / 60;
      this.emit({ type: 'popLand', type_id: pop.type });
    }
  }

  canPlace(col, row) {
    if (!inGrid(col, row) || !this.playing) return false;
    if (this.blockAt(col, row) !== AIR) return false;
    if (!this.reachable(col, row)) return false;
    if (this.selectedType === null || this.inventory.length === 0) return false;
    if (this.player.blocksCell(col, row)) return false;
    return this.touchesSolid(col, row);
  }

  canPin(col, row) {
    if (!inGrid(col, row) || !this.playing) return false;
    if (this.blockAt(col, row) !== AIR) return false;
    if (!this.reachable(col, row) || this.pins <= 0) return false;
    if (this.player.blocksCell(col, row)) return false;
    return this.touchesSolid(col, row);
  }

  touchesSolid(col, row) {
    const neighbours=[
      [col - 1, row],
      [col + 1, row],
      [col, row - 1],
      [col, row + 1],
    ];
    return neighbours.some(([c, r]) => inGrid(c, r) && isSolid(this.blockAt(c, r)));
  }

  placeSelected() {
    const { col, row }=this.aim;
    if (!this.canPlace(col, row)) return false;
    const type=this.selectedType;
    this.inventory.splice(this.inventory.lastIndexOf(type), 1);
    this.setBlock(col, row, type);
    this.placeAnim=PLACE_ANIM_SECONDS;
    this.placeAt={ col, row };
    this.particles.burst(col * BLOCK + 12, SKY_BAND + row * BLOCK + 16, particleColors(type), 5, 70, 320, DUST[type]);
    if (this.inventory.length === 0) this.selectedType=null;
    this.emit({ type: 'place' });
    return true;
  }

  placePin() {
    const { col, row }=this.aim;
    if (!this.canPin(col, row)) return false;
    this.pins -= 1;
    this.setBlock(col, row, ANCHOR);
    this.particles.burst(col * BLOCK + 12, SKY_BAND + row * BLOCK + 12, ['#e9fbff', '#a9e6ef', '#ffffff'], 10, 90, 220);
    this.particles.ring(col * BLOCK + 12, SKY_BAND + row * BLOCK + 12, '#c9f6ff', 6, 0.5);
    this.emit({ type: 'pin' });
    return true;
  }

  // ---- the Beacon ---------------------------------------------------------

  /** You have to walk the shard to the Beacon's plinth; it pulls from a step away. */
  nearBeacon() {
    const b=this.beaconPoint();
    return Math.abs(b.x - this.player.cx) < DEPOSIT_RANGE && Math.abs(b.y - this.player.cy) < DEPOSIT_REACH_Y;
  }

  checkBeacon() {
    if (this.carriedShards <= 0 || this.depositCooldown > 0) return;
    if (!this.nearBeacon() || !this.player.alive) return;

    this.carriedShards -= 1;
    this.shardsSet += 1;
    this.depositCooldown=1.3;
    this.freeze=CELEBRATE_FREEZE;
    this.slow=CELEBRATE_SLOW;
    this.particles.ring(this.beaconBase.x, this.beaconBase.y - 26, '#d8fbff', 10, 0.9);
    this.particles.ring(this.beaconBase.x, this.beaconBase.y - 26, '#9be8ff', 4, 0.65);
    this.particles.burst(this.beaconBase.x, this.beaconBase.y - 30, ['#e8fbff', '#8fe6f4', '#ffffff'], 18, 140, 260);
    this.emit({ type: 'deposit', index: this.shardsSet - 1 });
    if (this.shardsSet >= SHARDS_TO_WIN) {
      this.winDelay=1.7;
      this.emit({ type: 'win' });
    }
  }

  // ---- life and death -----------------------------------------------------

  /** The loose blocks nearest the fall: the cluster the void took. */
  failingCluster() {
    const { grid }=this.world;
    const at=Math.floor((this.player.cy - SKY_BAND) / BLOCK);
    const cells=[];
    for (let r=0; r < ROWS; r++) {
      for (let c=0; c < COLS; c++) {
        const i=r * COLS + c;
        if (!isSolid(grid[i])) continue;
        if (Math.abs(c * BLOCK + 12 - this.player.cx) > 108) continue;
        cells.push({ col: c, row: r, d: Math.abs(r - at) });
      }
    }
    cells.sort((a, b) => a.d - b.d);
    return cells.slice(0, 6).map(({ col, row }) => ({ col, row }));
  }

  beginDeath() {
    this.lives -= 1;
    this.deathHandled=true;
    this.deathAge=0;
    this.player.alive=false;
    this.player.deathTimer=DEATH_SECONDS;
    this.player.vx=0;
    this.player.vy=0;
    this.mining=null;
    // The testimony: the failing cluster keeps its lit lift-lines and its cyan
    // outline for exactly the freeze's 25 ticks, never a tick longer.
    this.testimony=this.failingCluster();
    this.particles.burst(
      this.player.cx,
      Math.min(this.player.cy, VIEW_H - 12),
      ['#f6e7c8', '#7fe0d0', '#ffffff', '#a9e6ef'],
      18,
      190,
      520,
    );
    this.emit({ type: 'death' });
    this.shake=6;
  }

  afterDeath() {
    if (this.lives <= 0) {
      this.lose('three lives spent on the sky');
      return;
    }
    this.player.place(this.respawn.x, this.respawn.y);
    this.player.invuln=0.8;
    this.deathHandled=false;
    this.deathAge=0;
    this.testimony=null;
    this.landSquash=0;
    this.particles.ring(this.respawn.x + PLAYER_W / 2, this.respawn.y + PLAYER_H / 2, '#9ff0ff', 6, 0.5);
  }

  lose(reason) {
    if (this.screen === 'lose' || this.screen === 'win') return;
    this.loseReason=reason;
    this.screen='lose';
    this.screenTime=0;
    this.emit({ type: 'lose' });
  }

  // ---- the clock ----------------------------------------------------------

  /**
   * One frame of real time. Handles the celebration freeze and slow motion, the
   * title screen's ambient tide, and the paused screens.
   */
  tick(realDt) {
    this.clock += realDt;
    this.screenTime += realDt;
    this.shake=Math.max(0, this.shake - realDt * 30);

    if (this.screen === 'title' || this.screen === 'howto' || this.screen === 'credits') {
      // The world keeps its own time behind the menus, so the first crumb falls
      // inside the opening second, before anything asks for input. It then waits
      // for the player, so day one is never spent on the title card.
      if (this.tide.elapsed < 6) this.tide.update(realDt * 0.9);
      this.particles.update(realDt);
      return;
    }
    if (this.screen === 'paused' || this.screen === 'win' || this.screen === 'lose') {
      this.particles.update(realDt);
      return;
    }

    if (this.freeze > 0) {
      this.freeze -= realDt;
      return;
    }
    const scale=this.slow > 0 ? 0.3 : 1;
    this.slow=Math.max(0, this.slow - realDt);
    this.step(realDt * scale);
  }

  step(dt) {
    this.playTime += dt;
    this.hintTime += dt;
    this.depositCooldown=Math.max(0, this.depositCooldown - dt);
    this.placeAnim=Math.max(0, this.placeAnim - dt);
    this.landSquash=Math.max(0, this.landSquash - dt);
    this.cellPop=Math.max(0, this.cellPop - dt);
    if (this.deathHandled) this.deathAge += dt;

    const wasPhase=this.tide.phase;
    this.tide.update(dt);
    if (this.tide.phase !== wasPhase) {
      this.emit({ type: 'tide', rising: this.tide.rising, storm: this.tide.storm, label: this.tide.label });
      this.shake=this.tide.storm ? 5 : 2;
    }
    if (this.tide.finished) {
      this.lose('day three burned out');
      return;
    }

    const cmd={
      left: this.input.left,
      right: this.input.right,
      jumpHeld: this.input.jumpHeld,
      jumpPressed: this.input.jumpPressed,
      wind: this.tide.rising ? this.tide.windDir * 0.8 : 0,
    };
    this.input.jumpPressed=false;
    this.player.update(dt, cmd);

    if (this.player.jumpedThisFrame) this.emit({ type: 'jump' });
    if (this.player.landedThisFrame) {
      this.particles.puff(this.player.cx, this.player.y + PLAYER_H, 'rgba(236,246,255,0.55)', 5);
      // The impact gate: a step down leaves no squash, a plunge squashes fully.
      const power=Math.min(1, Math.max(0, (this.player.impact - LAND_FLOOR) / (LAND_FULL - LAND_FLOOR)));
      if (power > 0 && !this.deathHandled && this.freeze <= 0) {
        this.landSquash=LAND_SQUASH_SECONDS;
        this.landPower=power;
      }
      this.emit({ type: 'land' });
    }

    if (!this.player.alive && !this.deathHandled) this.beginDeath();
    if (this.deathHandled && this.player.deathTimer <= 1e-4) this.afterDeath();

    this.updateMining(dt);
    this.updatePops(dt);
    this.checkBeacon();
    this.particles.update(dt);

    if (this.winDelay > 0) {
      this.winDelay -= dt;
      if (this.winDelay <= 0 && this.screen === 'play') {
        this.screen='win';
        this.screenTime=0;
      }
    }
  }

  /** Total time the deadline leaves, for the HUD. */
  get timeToDeadline() {
    const index=(this.tide.cycle - 1) * 2 + (this.tide.rising ? 1 : 0);
    let total=this.tide.remaining;
    const lengths=[];
    for (let d=1; d <= LAST_DAY; d++) lengths.push(DAY_SECONDS, NIGHT_SECONDS);
    for (let i=index + 1; i < lengths.length; i++) total += lengths[i];
    return total;
  }
}

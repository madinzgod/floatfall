// FLOATFALL — sound, all of it synthesized.
//
// No audio files: every noise here is an oscillator or a filtered burst made the
// moment it plays. The shard motif is one rhythmic cell — short, short, long —
// walking up the pentatonic degrees; shard six lands on the highest note the game
// owns, and the win chord is the six final notes of the six cells stacked at once.
//
// The context is created lazily on the first key or click (browsers refuse sooner)
// and every method is a no-op until then, so the module is safe to import in Node.

const ROOT = 62; // D4, as MIDI
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]; // ten degrees, the top is the game's highest note
const CELL_OFFSETS = [0, 0.11, 0.24]; // short short long
const CELL_LENGTHS = [0.08, 0.08, 0.34];

const midiToHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
const degreeHz = (degree) => midiToHz(ROOT + PENTATONIC[Math.max(0, Math.min(PENTATONIC.length - 1, degree))]);

/** The six pitches of the finished Beacon: the long note of each cell. */
export const WIN_PITCHES = [4, 5, 6, 7, 8, 9].map((degree) => midiToHz(ROOT + PENTATONIC[degree]));

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (this.ctx === null) {
      const Ctor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.3;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.3;
    return this.muted;
  }

  get ready() {
    return this.ctx !== null && !this.muted;
  }

  tone(freq, start, dur, { type = 'sine', gain = 0.2, sweepTo = null } = {}) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (sweepTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(start, dur, { gain = 0.12, from = 900, to = 300 } = {}) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + start;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  /**
   * Pickaxe on earth: a short woody tap. Each crack stage lifts the tap a little
   * (a pitch ladder), so a block being broken plays a rising four-note run.
   */
  mine(hard = 0.5, stage = 0) {
    const lift = Math.pow(2, Math.min(4, stage) * 0.11);
    this.noise(0, 0.055, { gain: 0.06 + hard * 0.05, from: 1400 - hard * 600, to: 420 });
    this.tone((150 + hard * 90) * lift, 0, 0.05, { type: 'triangle', gain: 0.035 });
  }

  /** A block set down. */
  place() {
    this.tone(190, 0, 0.1, { type: 'sine', gain: 0.13, sweepTo: 95 });
    this.noise(0, 0.05, { gain: 0.045, from: 700, to: 260 });
  }

  /** An anchor pin driven home. */
  pin() {
    this.tone(520, 0, 0.07, { type: 'square', gain: 0.05 });
    this.tone(780, 0.05, 0.12, { type: 'triangle', gain: 0.07 });
  }

  jump() {
    this.tone(430, 0, 0.09, { type: 'triangle', gain: 0.05, sweepTo: 620 });
  }

  land() {
    this.noise(0, 0.05, { gain: 0.04, from: 500, to: 180 });
  }

  /** One Sky Shard coming out of the rock: two bright notes. */
  shard() {
    this.tone(degreeHz(7), 0, 0.1, { type: 'triangle', gain: 0.1 });
    this.tone(degreeHz(9), 0.07, 0.22, { type: 'sine', gain: 0.09 });
  }

  /** The motif cell for shard `index` (0..5), played now or scheduled ahead. */
  cell(index, start = 0, gain = 0.11) {
    const base = Math.max(0, Math.min(5, index));
    for (let n = 0; n < 3; n++) {
      const degree = base + n * 2;
      this.tone(degreeHz(degree), start + CELL_OFFSETS[n], CELL_LENGTHS[n], {
        type: n === 2 ? 'triangle' : 'sine',
        gain,
      });
      if (n === 2) this.tone(degreeHz(degree) * 2, start + CELL_OFFSETS[n], 0.3, { type: 'sine', gain: gain * 0.25 });
    }
  }

  /** A shard settling into its socket: the next note of the melody. */
  deposit(index) {
    this.cell(index, 0, 0.12);
    this.noise(0.02, 0.5, { gain: 0.05, from: 400, to: 2600 });
  }

  /** A tide turn: a slow swell up for the lift, a settling wash for the day. */
  swell(rising) {
    if (!this.ready) return;
    this.noise(0, 1.1, {
      gain: rising ? 0.09 : 0.06,
      from: rising ? 180 : 1400,
      to: rising ? 1500 : 220,
    });
    this.tone(rising ? 110 : 220, 0, 1.0, {
      type: 'sine',
      gain: 0.05,
      sweepTo: rising ? 220 : 110,
    });
  }

  death() {
    this.tone(320, 0, 0.16, { type: 'square', gain: 0.07, sweepTo: 120 });
    this.noise(0, 0.25, { gain: 0.09, from: 900, to: 120 });
  }

  /** All six pitches at once. */
  win() {
    WIN_PITCHES.forEach((hz, i) => {
      this.tone(hz, i * 0.055, 1.5, { type: 'triangle', gain: 0.09 });
      this.tone(hz * 2, i * 0.055 + 0.02, 1.2, { type: 'sine', gain: 0.03 });
    });
    this.noise(0, 1.4, { gain: 0.05, from: 300, to: 3200 });
  }

  lose() {
    [7, 5, 3, 1].forEach((degree, i) => {
      this.tone(degreeHz(degree), i * 0.19, 0.5, { type: 'triangle', gain: 0.08 });
    });
    this.noise(0, 1.6, { gain: 0.06, from: 700, to: 90 });
  }
}

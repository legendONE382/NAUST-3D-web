import type { Beat } from "../world/story";
import { track } from "./store";

/**
 * NAUST — cinematic score, synthesised live. No audio files.
 *
 * Layers (all through one fjord reverb and a gentle bus compressor):
 *   pads    — slow detuned string ensemble playing a scene's chord
 *   bass    — sub sine on the root, stronger at night
 *   felt    — sparse piano-like motif, notes chosen from the scene scale
 *   air     — filtered noise: water at dawn, room tone inside, wind outside
 *   cinema  — swells, risers and impacts fired by takeover sections
 *
 * Everything is scheduled on the Web Audio clock, so it stays tight even
 * when the frame rate is poor. Opt-in at the preloader; always mutable.
 */

const SCALES: Record<string, number[]> = {
  dawn: [0, 2, 3, 7, 9, 12, 14, 15],
  day: [0, 2, 4, 7, 9, 11, 12, 14],
  dusk: [0, 3, 5, 7, 10, 12, 14, 15],
  night: [0, 3, 5, 7, 10, 12, 14, 17],
  after: [0, 2, 3, 7, 9, 12, 14, 15],
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class NaustAudio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private wetSend!: GainNode;
  private padsBus!: GainNode;
  private feltBus!: GainNode;
  private subBus!: GainNode;
  private noiseGain!: GainNode;
  private noiseFilter!: BiquadFilterNode;
  private noiseBuf!: AudioBuffer;
  private ready = false;
  private muted = true;

  // scene
  private root = 55; // Hz (A1)
  private chord: number[] = [0, 7, 14];
  private scale = SCALES.dawn;
  private cutoff = 440;
  private water = 1;
  private subOsc: OscillatorNode | null = null;
  private subGain: GainNode | null = null;

  // scheduler
  private nextPad = 0;
  private nextFelt = 0;
  private step = 0;
  private timer: number | null = null;
  private intensity = 0; // 0..1, raised by scroll velocity and takeovers

  get enabled() {
    return this.ready && !this.muted;
  }

  async enable() {
    if (this.ready) {
      await this.ctx?.resume();
      this.setMute(false);
      return;
    }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      this.ctx = ctx;
      await ctx.resume();
      const sr = ctx.sampleRate;

      this.noiseBuf = ctx.createBuffer(2, sr * 2, sr);
      for (let c = 0; c < 2; c++) {
        const d = this.noiseBuf.getChannelData(c);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }

      // --- reverb: a long, cold room. Two convolvers (hall + plate-ish tail) in parallel ---
      const mkIR = (seconds: number, decay: number, tone: number) => {
        const len = Math.floor(sr * seconds);
        const ir = ctx.createBuffer(2, len, sr);
        for (let c = 0; c < 2; c++) {
          const d = ir.getChannelData(c);
          let lp = 0;
          for (let i = 0; i < len; i++) {
            const t = i / len;
            const n = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
            lp += (n - lp) * tone; // darker tail
            d[i] = lp;
          }
        }
        return ir;
      };
      const convA = ctx.createConvolver();
      convA.buffer = mkIR(4.2, 2.4, 0.22);
      const convB = ctx.createConvolver();
      convB.buffer = mkIR(2.2, 3.0, 0.4);
      this.wetSend = ctx.createGain();
      this.wetSend.gain.value = 0.5;
      const wetA = ctx.createGain();
      wetA.gain.value = 0.7;
      const wetB = ctx.createGain();
      wetB.gain.value = 0.35;
      this.wetSend.connect(convA);
      convA.connect(wetA);
      this.wetSend.connect(convB);
      convB.connect(wetB);

      // --- bus ---
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 2.6;
      comp.attack.value = 0.02;
      comp.release.value = 0.4;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(comp);
      comp.connect(limiter);
      limiter.connect(ctx.destination);
      wetA.connect(this.master);
      wetB.connect(this.master);

      this.padsBus = ctx.createGain();
      this.padsBus.gain.value = 0.0;
      this.feltBus = ctx.createGain();
      this.feltBus.gain.value = 0.0;
      this.subBus = ctx.createGain();
      this.subBus.gain.value = 0.0;
      for (const b of [this.padsBus, this.feltBus, this.subBus]) {
        b.connect(this.master);
        const s = ctx.createGain();
        s.gain.value = b === this.subBus ? 0.05 : 0.55;
        b.connect(s);
        s.connect(this.wetSend);
      }

      // --- air / water bed ---
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuf;
      noise.loop = true;
      this.noiseFilter = ctx.createBiquadFilter();
      this.noiseFilter.type = "bandpass";
      this.noiseFilter.frequency.value = 520;
      this.noiseFilter.Q.value = 0.5;
      this.noiseGain = ctx.createGain();
      this.noiseGain.gain.value = 0;
      noise.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.master);
      const nSend = ctx.createGain();
      nSend.gain.value = 0.4;
      this.noiseGain.connect(nSend);
      nSend.connect(this.wetSend);
      noise.start();

      // slow LFO on the water band so it never sits still
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 180;
      lfo.connect(lfoG);
      lfoG.connect(this.noiseFilter.frequency);
      lfo.start();

      // --- continuous sub: tuned to the root, level follows the scene ---
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.value = this.root;
      const subG = ctx.createGain();
      subG.gain.value = 0;
      sub.connect(subG);
      subG.connect(this.subBus);
      sub.start();
      this.subOsc = sub;
      this.subGain = subG;

      this.ready = true;
      this.setMute(false);
      this.startScheduler();
      track("sound_enabled");
    } catch (err) {
      console.warn("[naust] audio unavailable", err);
    }
  }

  setMute(muted: boolean) {
    this.muted = muted;
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(muted ? 0 : 0.85, now, muted ? 0.25 : 1.2);
    if (!muted) this.ctx.resume();
  }

  suspend() {
    if (this.ctx && this.ctx.state === "running") this.ctx.suspend();
  }
  resume() {
    if (this.ctx && this.ctx.state === "suspended" && !this.muted) this.ctx.resume();
  }

  /** Re-tune the bed for a story beat. Ramps slowly; never a jump. */
  setBeat(beat: Beat) {
    this.root = beat.audio.root;
    this.chord = beat.audio.chord;
    this.cutoff = beat.audio.cutoff;
    this.water = beat.water;
    const id = beat.id;
    this.scale = id === "night" ? SCALES.night : id === "table" || id === "ceremony" ? SCALES.dusk : id === "after" || id === "arrival" ? SCALES.dawn : SCALES.day;

    if (this.ready && this.ctx) {
      const now = this.ctx.currentTime;
      if (this.subOsc) this.subOsc.frequency.setTargetAtTime(this.root, now, 1.5);
      if (this.subGain) this.subGain.gain.setTargetAtTime(0.1 + beat.crowd * 0.5, now, 2);
      this.noiseGain.gain.setTargetAtTime(0.012 + this.water * 0.03, now, 2);
      this.noiseFilter.frequency.setTargetAtTime(380 + this.water * 420, now, 2);
    }
  }

  /** Called every frame by the render loop. */
  update() {
    if (!this.ready || !this.ctx || this.muted) return;
    this.intensity *= 0.995;
  }

  /** Scroll velocity leans on the whole mix. */
  velocity(v: number) {
    if (!this.ready || !this.ctx || this.muted) return;
    this.intensity = Math.min(1, Math.max(this.intensity, Math.abs(v) * 2.2));
  }

  /* ------------------------------------------------------------------ */
  /* scheduling                                                          */
  /* ------------------------------------------------------------------ */

  private startScheduler() {
    if (!this.ctx || this.timer !== null) return;
    const now = this.ctx.currentTime;
    this.nextPad = now + 0.1;
    this.nextFelt = now + 2.4;
    this.step = 0;
    this.padsBus.gain.setTargetAtTime(0.5, now, 3);
    this.feltBus.gain.setTargetAtTime(0.42, now, 3);
    this.subBus.gain.setTargetAtTime(0.5, now, 3);
    this.noiseGain.gain.setTargetAtTime(0.012 + this.water * 0.03, now, 2);
    this.timer = window.setInterval(() => this.schedule(), 120);
  }

  private schedule() {
    if (!this.ctx || !this.ready || this.muted || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    // Resuming after mute/background must not schedule a backlog of old notes.
    this.nextPad = Math.max(this.nextPad, ctx.currentTime + 0.02);
    this.nextFelt = Math.max(this.nextFelt, ctx.currentTime + 0.02);
    const horizon = ctx.currentTime + 0.5;
    while (this.nextPad < horizon) {
      this.playPad(this.nextPad);
      this.nextPad += 7.5;
    }
    while (this.nextFelt < horizon) {
      // sparse: rests are part of the composition
      const pattern = [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0];
      if (pattern[this.step % pattern.length] || this.intensity > 0.6) this.playFelt(this.nextFelt, this.step);
      this.step++;
      this.nextFelt += this.intensity > 0.5 ? 0.6 : 0.95;
    }
  }

  /** One long chord: four detuned voices, slow attack, long release. */
  private playPad(t: number) {
    const ctx = this.ctx!;
    const notes = this.chord.slice(0, 5);
    const dur = 8.5;
    const lpf = ctx.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.value = this.cutoff;
    lpf.Q.value = 0.6;
    lpf.connect(this.padsBus);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.11, t + 2.6);
    env.gain.setValueAtTime(0.11, t + dur - 3.2);
    env.gain.linearRampToValueAtTime(0, t + dur);
    env.connect(lpf);

    notes.forEach((semi, i) => {
      const f = mtof(this.root + 24 + semi);
      for (const det of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = i % 2 === 0 ? "sawtooth" : "triangle";
        o.frequency.value = f;
        o.detune.value = det + (Math.random() - 0.5) * 4;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.3;
        o.connect(g);
        g.connect(env);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
    });
  }

  /** A felt-piano note: short sine/triangle blend with a soft thump. */
  private playFelt(t: number, step: number) {
    const ctx = this.ctx!;
    const pick = this.scale[(step * 5 + 3) % this.scale.length];
    const octave = step % 7 === 0 ? 36 : 48;
    const f = mtof(this.root + octave + pick + (this.chord[0] ?? 0));
    const dur = 2.8;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.16, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    env.connect(this.feltBus);
    const o1 = ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = f * 2;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.35, t);
    g2.gain.exponentialRampToValueAtTime(0.01, t + 0.9);
    o1.connect(env);
    o2.connect(g2);
    g2.connect(env);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur);
    o2.stop(t + dur);
  }

  /* ------------------------------------------------------------------ */
  /* one-shots                                                          */
  /* ------------------------------------------------------------------ */

  /** Plucked chord — the hall answering a click. */
  pluck(strength = 1, semis: number[] = [0, 7, 14, 19]) {
    if (!this.ready || !this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    semis.forEach((semi, i) => {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = this.root * 2 * Math.pow(2, semi / 12);
      o.detune.value = (Math.random() - 0.5) * 8;
      const g = ctx.createGain();
      const t0 = now + i * 0.055;
      const peak = 0.12 * strength * (1 - i * 0.16);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
      o.connect(g);
      g.connect(this.wetSend);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + 2.6);
    });
  }

  /** A single note of the current scale — used by the acoustic vault. */
  note(degree: number, strength = 1) {
    if (!this.ready || !this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pick = this.scale[((degree % this.scale.length) + this.scale.length) % this.scale.length];
    const f = this.root * 4 * Math.pow(2, pick / 12);
    const dur = 3.4;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.2 * strength, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0006, now + dur);
    env.connect(this.feltBus);
    for (const [type, mult, g0] of [["sine", 1, 1], ["triangle", 2, 0.3], ["sine", 3, 0.12]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(g0, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.7);
      o.connect(g);
      g.connect(env);
      o.start(now);
      o.stop(now + dur);
    }
  }

  /**
   * Cinema: a riser into a soft impact. Fired when a takeover opens.
   * length in seconds (riser), impact at the end.
   */
  swell(length = 2.2, strength = 1) {
    if (!this.ready || !this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // riser: filtered noise sweeping up
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(220, now);
    bp.frequency.exponentialRampToValueAtTime(3600, now + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.22 * strength, now + length);
    g.gain.exponentialRampToValueAtTime(0.0001, now + length + 0.35);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    g.connect(this.wetSend);
    src.start(now);
    src.stop(now + length + 0.5);

    // a rising string line under the riser
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    const f0 = this.root * 2;
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.5, now + length);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(300, now);
    lp.frequency.exponentialRampToValueAtTime(2400, now + length);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.exponentialRampToValueAtTime(0.07 * strength, now + length);
    og.gain.exponentialRampToValueAtTime(0.0001, now + length + 0.6);
    o.connect(lp);
    lp.connect(og);
    og.connect(this.master);
    og.connect(this.wetSend);
    o.start(now);
    o.stop(now + length + 0.8);

    // impact
    this.impact(now + length, strength);
  }

  /** Low impact: sub drop + a short reversed-ish tail. */
  impact(at?: number, strength = 1) {
    if (!this.ready || !this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = at ?? ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * strength, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 2.4);

    // bloom: a soft chord that blooms on the hit
    [0, 7, 12].forEach((semi, i) => {
      const c = ctx.createOscillator();
      c.type = "sine";
      c.frequency.value = this.root * 4 * Math.pow(2, semi / 12);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.exponentialRampToValueAtTime(0.09 * strength, t + 0.25 + i * 0.05);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      c.connect(cg);
      cg.connect(this.wetSend);
      cg.connect(this.master);
      c.start(t);
      c.stop(t + 4.7);
    });
  }

  /** Tiny UI tick. */
  ui(kind: "tick" | "open" | "close" = "tick") {
    if (!this.ready || !this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 1.6;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = kind === "tick" ? 1800 : kind === "open" ? 900 : 600;
    bp.Q.value = 3.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(kind === "tick" ? 0.05 : 0.09, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random());
    src.stop(now + 0.08);
  }

  caption() {
    return this.muted ? "Silent" : "";
  }
}

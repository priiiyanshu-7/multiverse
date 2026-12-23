/*
  The score, synthesised live. No files required.

  THE MOTIF: three notes, A · E · C#  — "you · and · me".
  It returns in every universe in a different voice:
    void → glass bell · gate → bowed metal · stars → sub & choir pad
    home → a plain, close piano.
  (Swap in recorded stems later: see PRODUCTION.md → Sound.)
*/

const A4 = 440;
const st = (n) => A4 * Math.pow(2, n / 12);
export const MOTIF = [st(0), st(7), st(4)]; // A4, E5, C#5

class Score {
  constructor() { this.ctx = null; this.muted = false; this.voices = {}; }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = (this.ctx = new C({ latencyHint: 'playback' }));
    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.4;
    this.master.connect(comp).connect(ctx.destination);
    this.dry = ctx.createGain(); this.dry.connect(this.master);
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.impulse(5.5, 2.6);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.9;
    this.verb.connect(this.wet).connect(this.master);
    this.master.gain.setTargetAtTime(0.9, ctx.currentTime, 1.5);
    this.noiseBuf = this.noise(4);
  }

  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  impulse(sec, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = last * 0.6 + w * 0.4; // a little darker
        d[i] = last * Math.pow(1 - i / len, decay);
      }
    }
    return b;
  }

  noise(sec) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  out(node, wet = 0.5, dry = 1) {
    const d = this.ctx.createGain(); d.gain.value = dry;
    const w = this.ctx.createGain(); w.gain.value = wet;
    node.connect(d).connect(this.dry);
    node.connect(w).connect(this.verb);
  }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.master.gain.cancelScheduledValues(this.t);
    this.master.gain.setTargetAtTime(m ? 0.0001 : 0.9, this.t, 0.4);
  }

  /* ── instruments ─────────────────────────────────────────────── */

  bell(f, when = 0, gain = 0.12, decay = 4.5, pan = 0) {
    if (!this.ctx) return;
    const t = this.t + when;
    const out = this.ctx.createGain(); out.gain.value = 0;
    const p = this.ctx.createStereoPanner(); p.pan.value = pan;
    out.connect(p); this.out(p, 1.1, 0.55);
    [[1, 1], [2.0, 0.35], [2.76, 0.22], [5.4, 0.08], [8.93, 0.03]].forEach(([m, a]) => {
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay / Math.sqrt(m));
      o.connect(g).connect(out); o.start(t); o.stop(t + decay + 0.1);
    });
    out.gain.setValueAtTime(gain, t);
  }

  musicBox(f, when = 0, gain = 0.08) {
    if (!this.ctx) return;
    const t = this.t + when;
    const out = this.ctx.createGain(); this.out(out, 0.7, 0.8);
    [[1, 1], [3.01, 0.32], [6.1, 0.12], [4.2, 0.05]].forEach(([m, a]) => {
      const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * 2 * m;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * gain, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8 / m);
      o.connect(g).connect(out); o.start(t); o.stop(t + 2);
    });
  }

  piano(f, when = 0, gain = 0.14, len = 4) {
    if (!this.ctx) return;
    const t = this.t + when;
    const out = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, f * 9), t); lp.frequency.exponentialRampToValueAtTime(f * 2.2, t + len);
    out.connect(lp); this.out(lp, 0.55, 0.9);
    [[1, 1, 'triangle'], [2, 0.42, 'sine'], [3, 0.16, 'sine'], [4.01, 0.08, 'sine'], [0.5, 0.06, 'sine']].forEach(([m, a, type]) => {
      const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f * m;
      o.detune.value = (Math.random() - 0.5) * 4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * gain, t + 0.006);
      g.gain.setTargetAtTime(a * gain * 0.35, t + 0.006, 0.25);
      g.gain.setTargetAtTime(0.0001, t + 0.6, len / 4);
      o.connect(g).connect(out); o.start(t); o.stop(t + len + 1);
    });
    // felt hammer
    const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 3; bp.Q.value = 1.2;
    const ng = this.ctx.createGain(); ng.gain.setValueAtTime(gain * 0.25, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(bp).connect(ng).connect(out); n.start(t, Math.random() * 3); n.stop(t + 0.1);
  }

  /* the motif, in any voice */
  motif(voice = 'bell', { octave = 0, gap = 0.9, gain, when = 0 } = {}) {
    const k = Math.pow(2, octave);
    MOTIF.forEach((f, i) => {
      const w = when + i * gap * (i === 2 ? 1.25 : 1);
      if (voice === 'bell') this.bell(f * k, w, gain ?? 0.1, 5, i === 1 ? 0.25 : -0.2);
      else if (voice === 'box') this.musicBox(f * k, w, gain ?? 0.08);
      else if (voice === 'piano') this.piano(f * k, w, gain ?? 0.13, 5);
    });
  }

  /* ── beds ─────────────────────────────────────────────────────── */

  pad(name, freqs, { gain = 0.05, cutoff = 900, attack = 4, type = 'sawtooth', detune = 7 } = {}) {
    if (!this.ctx || this.voices[name]) return;
    const t = this.t;
    const out = this.ctx.createGain(); out.gain.value = 0;
    out.gain.setTargetAtTime(gain, t, attack / 3);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 0.3;
    lp.connect(out); this.out(out, 0.8, 0.7);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.05;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = cutoff * 0.35;
    lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    const oscs = [lfo];
    freqs.forEach((f) => {
      [-1, 1].forEach((s) => {
        const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = s * detune;
        const g = this.ctx.createGain(); g.gain.value = 1 / (freqs.length * 2);
        o.connect(g).connect(lp); o.start(); oscs.push(o);
      });
    });
    this.voices[name] = { out, lp, oscs, gain };
  }

  padSet(name, { gain, cutoff, time = 2 } = {}) {
    const v = this.voices[name]; if (!v) return;
    if (gain !== undefined) v.out.gain.setTargetAtTime(gain, this.t, time / 3);
    if (cutoff !== undefined) v.lp.frequency.setTargetAtTime(cutoff, this.t, time / 3);
  }

  padStop(name, time = 3) {
    const v = this.voices[name]; if (!v) return;
    v.out.gain.cancelScheduledValues(this.t);
    v.out.gain.setTargetAtTime(0.0001, this.t, time / 4);
    v.oscs.forEach((o) => o.stop(this.t + time + 0.5));
    delete this.voices[name];
  }

  /* space wind: filtered noise that drifts */
  wind(name = 'wind', gain = 0.03, freq = 400) {
    if (!this.ctx || this.voices[name]) return;
    const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(gain, this.t, 2);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.03;
    const lg = this.ctx.createGain(); lg.gain.value = freq * 0.6;
    lfo.connect(lg).connect(bp.frequency); lfo.start();
    n.connect(bp).connect(g); this.out(g, 0.6, 0.6); n.start();
    this.voices[name] = { out: g, lp: bp, oscs: [n, lfo], gain };
  }

  /* ── the gate ─────────────────────────────────────────────────── */

  chargeStart() {
    if (!this.ctx || this.voices.charge) return;
    const t = this.t;
    const out = this.ctx.createGain(); out.gain.value = 0;
    this.out(out, 0.7, 0.9);
    const sub = this.ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 36;
    const subG = this.ctx.createGain(); subG.gain.value = 0.6;
    sub.connect(subG).connect(out);
    // bowed metal: a cluster of inharmonic partials
    const metal = this.ctx.createGain(); metal.gain.value = 0;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = 2;
    metal.connect(bp).connect(out);
    const parts = [110, 164.8, 220.4, 277.6, 331, 440.8].map((f) => {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 18;
      const g = this.ctx.createGain(); g.gain.value = 0.12; o.connect(g).connect(metal); o.start(t); return o;
    });
    const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const nf = this.ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 200; nf.Q.value = 1.4;
    const ng = this.ctx.createGain(); ng.gain.value = 0;
    n.connect(nf).connect(ng).connect(out);
    sub.start(t); n.start(t);
    this.voices.charge = { out, sub, metal, bp, nf, ng, oscs: [sub, n, ...parts] };
  }

  charge(x) {
    const v = this.voices.charge; if (!v) return;
    const t = this.t;
    v.out.gain.setTargetAtTime(0.05 + x * 0.25, t, 0.15);
    v.sub.frequency.setTargetAtTime(34 + x * 30, t, 0.2);
    v.metal.gain.setTargetAtTime(x * x * 0.5, t, 0.2);
    v.bp.frequency.setTargetAtTime(220 + x * 1600, t, 0.25);
    v.nf.frequency.setTargetAtTime(180 + x * 3800, t, 0.25);
    v.ng.gain.setTargetAtTime(x * 0.22, t, 0.2);
  }

  chargeStop(time = 0.6) {
    const v = this.voices.charge; if (!v) return;
    v.out.gain.cancelScheduledValues(this.t);
    v.out.gain.setTargetAtTime(0.0001, this.t, time / 4);
    v.oscs.forEach((o) => o.stop(this.t + time + 0.4));
    delete this.voices.charge;
  }

  /* the unforgettable one: a held breath, then the floor drops out */
  gateOpen() {
    if (!this.ctx) return;
    const t = this.t;
    const out = this.ctx.createGain(); this.out(out, 1.0, 0.9);
    const sub = this.ctx.createOscillator(); sub.type = 'sine';
    sub.frequency.setValueAtTime(70, t); sub.frequency.exponentialRampToValueAtTime(27.5, t + 6);
    const sg = this.ctx.createGain(); sg.gain.setValueAtTime(0, t); sg.gain.linearRampToValueAtTime(0.75, t + 0.05); sg.gain.exponentialRampToValueAtTime(0.0001, t + 8);
    sub.connect(sg).connect(out); sub.start(t); sub.stop(t + 8.2);
    const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(120, t + 3);
    const ng = this.ctx.createGain(); ng.gain.setValueAtTime(0.4, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    n.connect(lp).connect(ng).connect(out); n.start(t); n.stop(t + 3.6);
    // open fifth choir that blooms after
    [st(-24), st(-17), st(-12), st(-5), st(0), st(4)].forEach((f, i) => {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (i % 2 ? 6 : -6);
      const f2 = this.ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(300, t); f2.frequency.linearRampToValueAtTime(1800, t + 4);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 2.5); g.gain.setTargetAtTime(0.0001, t + 5, 2.5);
      o.connect(f2).connect(g).connect(out); o.start(t); o.stop(t + 16);
    });
    this.motif('bell', { octave: 1, gap: 0.7, when: 1.4, gain: 0.08 });
  }

  whoosh(dur = 2.4, up = true) {
    if (!this.ctx) return;
    const t = this.t;
    const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(up ? 180 : 3000, t); bp.frequency.exponentialRampToValueAtTime(up ? 3200 : 160, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp).connect(g); this.out(g, 0.6, 0.8); n.start(t, Math.random()); n.stop(t + dur + 0.1);
  }

  /* a soft space-time ripple */
  ripple() {
    if (!this.ctx) return;
    const t = this.t;
    const o = this.ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(41, t + 2.6);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    o.connect(g); this.out(g, 0.9, 0.8); o.start(t); o.stop(t + 3.3);
    this.bell(MOTIF[0] * 2, 0.02, 0.07, 7, -0.3);
    this.bell(MOTIF[2] * 2, 0.05, 0.06, 7, 0.3);
  }

  /* each world has a pitch when she looks at it */
  worldTone(i) {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    this.bell(st(scale[i % scale.length] - 12), 0, 0.05, 3.5, (i % 3 - 1) * 0.4);
  }

  /* a page of a photo album turning: paper, a soft flap */
  page() {
    if (!this.ctx) return;
    const t = this.t;
    const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
    bp.frequency.setValueAtTime(2600, t); bp.frequency.exponentialRampToValueAtTime(900, t + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    n.connect(bp).connect(g); this.out(g, 0.25, 1); n.start(t, Math.random() * 3); n.stop(t + 0.5);
  }

  /* silence that you can feel */
  hush(time = 2.5) {
    Object.keys(this.voices).forEach((k) => this.padStop(k, time));
  }
}

export const score = new Score();

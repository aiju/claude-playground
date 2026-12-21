'use strict';
/* No samples anywhere: every noise the system makes is synthesised here. */
const midi = n => 440 * 2 ** ((n - 69) / 12);
const Sound = {
  ctx: null,
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.analyser = c.createAnalyser(); this.analyser.fftSize = 512; this.analyser.smoothingTimeConstant = .75;
      const comp = c.createDynamicsCompressor(); this.master.connect(this.analyser).connect(comp).connect(c.destination);
      const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
      for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
      this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = .35; this.verb.connect(vg).connect(this.master);
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb; this.level();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  level() { if (this.ctx) this.master.gain.setTargetAtTime(Settings.mute ? 0 : (Settings.volume / 100) ** 1.6 * .8, this.ctx.currentTime, .02); },
  /* one enveloped oscillator */
  tone(out, f, t, dur, vol = .2, type = 'sine', o = {}) {
    const c = this.ctx, osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const a = o.attack ?? .005; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    if (o.flat) { g.gain.setValueAtTime(vol, t + Math.max(a, dur - .01)); g.gain.linearRampToValueAtTime(0, t + dur); } else g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let n = osc; if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; n = osc.connect(f2); }
    n.connect(g); g.connect(out); osc.start(t); osc.stop(t + dur + .05);
  },
  noise(out, t, dur, vol, type = 'bandpass', f = 1500, q = .7) {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .02);
  },
  /* returns a handle whose stop() silences it */
  play(name) {
    if ((!Settings.sounds && name !== 'modem') || Settings.mute) return { stop() {} };
    if (!this.ctx && !navigator.userActivation?.hasBeenActive) return { stop() {} };
    const c = this.init(); if (!c || !this.fx[name]) return { stop() {} };
    const out = c.createGain(); out.connect(this.master); if (/startup|shutdown|tada|chimes/.test(name)) out.connect(this.verb);
    this.fx[name].call(this, out, c.currentTime + .02);
    return { stop: () => { out.gain.setTargetAtTime(0, c.currentTime, .02); setTimeout(() => out.disconnect(), 200); } };
  },
  fx: {
    ding(o, t) { this.tone(o, 1046, t, .9, .22, 'triangle'); this.tone(o, 2093, t, .5, .08); this.tone(o, 3136, t, .25, .04); },
    chord(o, t) { [48, 60, 64, 67, 72].forEach(n => { this.tone(o, midi(n), t, 1.1, .1, 'sawtooth', { lp: 1600 }); this.tone(o, midi(n) * 1.004, t, 1, .06, 'triangle'); }); },
    question(o, t) { this.tone(o, 660, t, .5, .16, 'triangle'); this.tone(o, 880, t + .12, .8, .18, 'triangle'); },
    chimes(o, t) { [79, 76, 72, 84].forEach((n, i) => this.tone(o, midi(n), t + i * .13, 1.2, .14, 'triangle')); },
    tada(o, t) { [[60, 64, 67], [60, 64, 67, 72, 76, 79]].forEach((ch, i) => ch.forEach(n => this.tone(o, midi(n), t + i * .16, i ? 1.6 : .14, .09, 'sawtooth', { lp: 3000 }))); this.noise(o, t + .16, .5, .05, 'highpass', 5000); },
    click(o, t) { this.noise(o, t, .03, .25, 'bandpass', 2600, 1.2); },
    recycle(o, t) { for (let i = 0; i < 9; i++) this.noise(o, t + i * .035 + Math.random() * .02, .09, .3 - i * .022, 'bandpass', 1400 + Math.random() * 3200, .9); },
    blip(o, t) { this.tone(o, 880, t, .06, .1, 'square', { lp: 3000 }); },
    boom(o, t) { this.noise(o, t, .9, .7, 'lowpass', 420, .5); this.tone(o, 110, t, .6, .4, 'sine', { to: 30 }); },
    flip(o, t) { this.noise(o, t, .05, .12, 'highpass', 3000); },
    post(o, t) { this.tone(o, 1000, t, .18, .08, 'square', { flat: true }); },
    startup(o, t) {
      // slow-blooming pad under a scatter of glassy notes, in E flat
      [[39, 0, 5.5, .2], [46, .1, 5.2, .11], [55, .3, 5, .08], [58, .5, 4.8, .08], [62, .8, 4.6, .07], [65, 1.1, 4.4, .06]].forEach(([n, d, len, v]) => { for (const x of [.997, 1.003]) this.tone(o, midi(n) * x, t + d, len, v * .6, 'sawtooth', { attack: 1.1, lp: 900 }); });
      [70, 75, 79, 82, 77, 86, 91, 87, 94].forEach((n, i) => { const at = t + .15 + i * .24 + (i > 4 ? .2 : 0); this.tone(o, midi(n), at, 2.6, .1); this.tone(o, midi(n) * 2.76, at, .5, .02); });
      this.tone(o, midi(75), t + 2.7, 3, .09, 'triangle', { attack: .3 }); this.noise(o, t + .1, 2.4, .018, 'highpass', 6000);
    },
    shutdown(o, t) { [87, 82, 79, 75, 70].forEach((n, i) => { this.tone(o, midi(n), t + i * .22, 1.9, .12, 'triangle'); this.tone(o, midi(n - 12), t + i * .22, 1.6, .05); }); [39, 51, 58].forEach(n => this.tone(o, midi(n), t + .7, 2.4, .08, 'sawtooth', { attack: .5, lp: 700 })); },
    modem(o, t) {
      const two = (a, b, at, d, v = .07) => { this.tone(o, a, at, d, v, 'sine', { flat: true }); this.tone(o, b, at, d, v, 'sine', { flat: true }); };
      this.noise(o, t, .05, .4, 'lowpass', 900); two(350, 440, t + .1, 1); let at = t + 1.2;
      const D = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], 0: [941, 1336] };
      for (const d of '5551998') { two(...D[d], at, .08, .1); at += .13; }
      two(440, 480, at + .35, 1.1, .05); at += 2;
      this.tone(o, 2100, at, 1.1, .08, 'sine', { flat: true }); at += 1.2;
      two(1270, 2225, at, .35); this.tone(o, 1650, at + .4, .3, .07, 'square', { flat: true, lp: 2500 }); at += .8;
      for (let i = 0; i < 14; i++) this.tone(o, [1200, 2400, 1800, 600][i % 4], at + i * .055, .05, .08, 'square', { flat: true, lp: 3200 }); at += .85;
      for (const [d, f, v] of [[.5, 1700, .28], [.12, 900, .1], [.55, 2300, .3], [.1, 1200, .1], [1.6, 1900, .34]]) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8; g.gain.setValueAtTime(v, at); g.gain.setValueAtTime(0, at + d); s.connect(b).connect(g).connect(o); s.start(at); s.stop(at + d + .02); if (d > .4) this.tone(o, f * .9, at, d, .03, 'sawtooth', { flat: true }); at += d + .04; }
    },
  },
};

/* ---------- tunes for the media player ----------
   Track notes: "note:beats" separated by spaces, "." is a rest, chords joined by + */
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const noteNum = s => { const m = s.match(/^([A-G])([#b]?)(\d)$/); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
function parseTrack(str, inst, vol = .15) {
  let t = 0; const out = [];
  for (const tok of str.trim().split(/\s+/)) {
    const [n, d] = tok.split(':'), len = +(d || 1);
    if (n !== '.') for (const p of n.split('+')) out.push({ t, len, n: inst === 'drum' ? p : noteNum(p), inst, vol });
    t += len;
  }
  return out;
}
const times = (s, n) => Array(n).fill(s).join(' ');
const bassLine = (chords, pat) => chords.map(c => pat.map(([k, d]) => k < 0 ? '.:' + d : c[k] + ':' + d).join(' ')).join(' ');
const Tunes = {
  'ELISE': { name: 'Für Elise', by: 'L. van Beethoven', bpm: 132, tracks: () => {
    const a = 'E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 .:.5 C4:.5 E4:.5 A4:.5 B4:1 .:.5 E4:.5 G#4:.5 B4:.5 C5:1 .:.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 .:.5 C4:.5 E4:.5 A4:.5 B4:1 .:.5 E4:.5 C5:.5 B4:.5 A4:1';
    const l = '.:4 A2:.5 E3:.5 A3:.5 .:1.5 E2:.5 E3:.5 G#3:.5 .:1.5 A2:.5 E3:.5 A3:.5 .:4.5 A2:.5 E3:.5 A3:.5 .:1.5 E2:.5 E3:.5 G#3:.5 .:1.5 A2:.5 E3:.5';
    const b = '.:.5 B4:.5 C5:.5 D5:.5 E5:1.5 G4:.5 F5:.5 E5:.5 D5:1.5 F4:.5 E5:.5 D5:.5 C5:1.5 E4:.5 D5:.5 C5:.5 B4:1 .:.5 E4:.5 E5:.5 .:1 E5:.5 E6:.5 .:1 D#5:.5 E5:.5 .:1 D#5:.5';
    const bl = 'A3:.5 .:1.5 C3:.5 G3:.5 C4:.5 .:1.5 G2:.5 G3:.5 B3:.5 .:1.5 A2:.5 E3:.5 A3:.5 .:1.5 E2:.5 E3:.5 E4:.5 .:6.5';
    return [...parseTrack(`${a} . ${b} ${a} .:3`, 'piano', .2), ...parseTrack(`${l} ${bl} ${l} A3:3`, 'piano', .13)]; } },
  'PRELUDE': { name: 'Prelude in C, BWV 846', by: 'J. S. Bach', bpm: 138, tracks: () => {
    const bars = 'C4E4G4C5E5 C4D4A4D5F5 B3D4G4D5F5 C4E4G4C5E5 C4E4A4E5A5 C4D4F#4A4D5 B3D4G4D5G5 B3C4E4G4C5 A3C4E4G4C5 D3A3D4F#4C5 G3B3D4G4B4 G3Bb3E4G4C#5 F3A3D4A4D5 F3Ab3D4F4B4 E3G3C4G4C5 E3F3A3C4F4 D3F3A3C4F4 G2D3G3B3F4 C3E3G3C4E4 C3G3Bb3C4E4 F2F3A3C4E4 F#2C3A3C4Eb4 Ab2F3B3C4D4 G2F3G3B3D4 G2E3G3C4E4 G2D3G3C4F4 G2D3G3B3F4 G2Eb3A3C4F#4 G2E3G3C4G4 G2D3G3C4F4 G2D3G3B3F4 C2C3G3Bb3E4'.split(' ');
    let t = 0; const out = [];
    for (const b of bars) { const n = b.match(/[A-G][#b]?\d/g).map(noteNum); for (let r = 0; r < 2; r++) [0, 1, 2, 3, 4, 2, 3, 4].forEach((k, i) => out.push({ t: t + r * 4 + i * .5, len: k < 2 ? 4 - i * .5 : .8, n: n[k], inst: 'harp', vol: k ? .15 : .2 })); t += 8; }
    for (const n of [36, 48, 52, 55, 60]) out.push({ t, len: 8, n, inst: 'harp', vol: .15 }); return out; } },
  'GYMNO': { name: 'Gymnopédie No. 1', by: 'Erik Satie', bpm: 76, tracks: () => {
    const m = '.:12 .:1 F#5 A5 G5 F#5 C#5 B4 C#5 D5 A4:3 F#4:3 F#4:3 F#4:3 F#4:3 .:1 F#5 A5 G5 F#5 C#5 B4 C#5 D5 A4:3 C#5:3 F#5:3 E4:6';
    const l = Array.from({ length: 11 }, () => 'G2:1 B3+D4+F#4:2 D2:1 A3+C#4+F#4:2').join(' ');
    return [...parseTrack(m, 'piano', .2), ...parseTrack(l, 'piano', .1)]; } },
  'KOROB': { name: 'Korobeiniki', by: 'Trad., arr. PC speaker', bpm: 150, tracks: () => {
    const a = 'E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5 A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:2 .:.5 D5:1 F5:.5 A5:1 G5:.5 F5:.5 E5:1.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1 B4:.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:2';
    const b = 'E5:2 C5:2 D5:2 B4:2 C5:2 A4:2 G#4:2 B4:2 E5:2 C5:2 D5:2 B4:2 C5:1 E5:1 A5:2 G#5:4';
    const o = (n, k) => times(`${n}:.5 ${n.replace(/\d/, x => +x + 1)}:.5`, k), bass = [o('E2', 4), o('A2', 4), o('G#2', 2), o('E2', 2), o('A2', 4), o('D2', 4), o('C2', 4), o('B1', 2), o('E2', 2), o('A2', 4)].join(' '), bb = times([o('A2', 4), o('E2', 4)].join(' '), 4);
    return [...parseTrack(`${a} ${a} ${b} ${a}`, 'square', .1), ...parseTrack(`${bass} ${bass} ${bb} ${bass}`, 'tri', .22), ...parseTrack(times('K:.5 H:.5 S:.5 H:.5', 64), 'drum', .3)]; } },
  'LAGOON': { name: 'Terracotta Lagoon', by: 'The Clawdows 98 Band', bpm: 112, tracks: () => {
    const ch = { D: ['D2', 'A2', 'D3', 'F#3+A3+C#4+E4'], B: ['B1', 'F#2', 'B2', 'F#3+A3+B3+D4'], G: ['G1', 'D2', 'G2', 'G3+B3+D4+F#4'], A: ['A1', 'E2', 'A2', 'G3+A3+D4+E4'], E: ['E2', 'B2', 'E3', 'G3+B3+D4+F#4'], F: ['F#1', 'C#2', 'F#2', 'E3+A3+C#4'] };
    const A = [...'DBGADBGA'], B = [...'GFEAGFEA'], form = [...A.slice(0, 4), ...A, ...B, ...A, ...'DD'].map(k => ch[k]);
    const bass = bassLine(form, [[0, .75], [0, .25], [1, .5], [2, .5], [0, .5], [2, .5], [1, 1]]), keys = bassLine(form, [[-1, .5], [3, .5], [-1, .5], [3, 1], [-1, .5], [3, .5], [-1, .5]]);
    const mel = '.:16 .:.5 F#5:.5 E5:.5 F#5:1 A5:1.5 .:.5 B5:.5 A5:.5 F#5:1 D5:1.5 .:.5 E5:.5 D5:.5 E5:.5 F#5:.5 E5:.5 D5:1 E5:4 .:.5 F#5:.5 E5:.5 F#5:1 A5:1.5 .:.5 B5:.5 D6:.5 B5:1 A5:1.5 G5:1 F#5:.5 E5:1 D5:.5 B4:1 A4:4';
    const mb = 'B5:1.5 A5:.5 G5:1 D5:1 A5:1.5 G5:.5 F#5:1 C#5:1 G5:1.5 F#5:.5 E5:1 B4:1 E5:1 F#5:1 G5:1 A5:1 B5:1.5 A5:.5 B5:1 D6:1 C#6:1.5 B5:.5 A5:1 F#5:1 G5:.5 F#5:.5 E5:1 G5:.5 F#5:.5 E5:1 A5:4';
    const m1 = mel.slice(5);
    return [...parseTrack(`${mel} ${mb} ${m1} D5:8`, 'flute', .13), ...parseTrack(bass, 'bass', .26), ...parseTrack(keys, 'epiano', .055), ...parseTrack(times('K:.5 H:.25 H:.25 S:.5 H:.5 K:.25 K:.25 H:.5 S:.5 O:.5', 29) + ' C:4', 'drum', .26)]; } },
};
const Player = {
  tune: null, events: [], start: 0, pos: 0, dur: 0, playing: false, timer: 0, idx: 0, out: null,
  load(id) { this.stop(); const s = Tunes[id]; if (!s) return; const b = 60 / s.bpm; this.id = id; this.tune = s; this.events = s.tracks().map(e => ({ ...e, t: e.t * b, len: e.len * b })).sort((a, z) => a.t - z.t); this.dur = Math.max(...this.events.map(e => e.t + e.len)) + .6; this.pos = 0; Bus.emit('player'); },
  now() { return this.playing ? clamp(Sound.ctx.currentTime - this.start, 0, this.dur) : this.pos; },
  play() {
    if (!this.tune || this.playing) return; const c = Sound.init(); if (!c) return;
    if (this.pos >= this.dur - .1) this.pos = 0;
    this.out = c.createGain(); this.out.connect(Sound.master); const v = c.createGain(); v.gain.value = .4; this.out.connect(v).connect(Sound.verb);
    this.start = c.currentTime + .08 - this.pos; this.idx = this.events.findIndex(e => e.t >= this.pos); if (this.idx < 0) this.idx = this.events.length; this.playing = true; this.pump(); this.timer = setInterval(() => this.pump(), 100); Bus.emit('player');
  },
  pump() {
    const c = Sound.ctx, until = c.currentTime + .5;
    while (this.idx < this.events.length && this.events[this.idx].t + this.start < until) { const e = this.events[this.idx++]; this.voice(e, Math.max(c.currentTime, e.t + this.start)); }
    if (this.now() >= this.dur) { this.halt(); this.pos = 0; Bus.emit('player', 'end'); }
  },
  voice(e, t) {
    const S0 = Sound, o = this.out, f = typeof e.n === 'number' ? midi(e.n) : 0, L = e.len;
    switch (e.inst) {
      case 'piano': S0.tone(o, f, t, Math.max(1.1, L * 1.4), e.vol, 'triangle'); S0.tone(o, f * 2, t, .7, e.vol * .3); S0.tone(o, f * 3.01, t, .25, e.vol * .12); break;
      case 'harp': S0.tone(o, f, t, Math.max(1.2, L * 1.2), e.vol, 'triangle'); S0.tone(o, f * 2.002, t, .8, e.vol * .35); break;
      case 'square': S0.tone(o, f, t, L * .92, e.vol, 'square', { lp: 5000 }); break;
      case 'tri': S0.tone(o, f, t, L * .95, e.vol, 'triangle', { flat: true }); break;
      case 'bass': S0.tone(o, f, t, L * .95, e.vol, 'sawtooth', { lp: 620 }); S0.tone(o, f, t, L, e.vol * .6); break;
      case 'epiano': S0.tone(o, f, t, L * 1.8, e.vol); S0.tone(o, f * 4, t, .2, e.vol * .5); S0.tone(o, f * 1.003, t, L * 1.5, e.vol * .6, 'triangle'); break;
      case 'flute': S0.tone(o, f, t, L, e.vol, 'triangle', { attack: .04, flat: true }); S0.tone(o, f * 1.005, t, L, e.vol * .5, 'sawtooth', { attack: .06, flat: true, lp: 1800 }); break;
      case 'drum': if (e.n === 'K') S0.tone(o, 150, t, .16, e.vol * 1.6, 'sine', { to: 42 }); else if (e.n === 'S') { S0.noise(o, t, .13, e.vol * .8, 'bandpass', 2200, .5); S0.tone(o, 190, t, .08, e.vol * .5, 'triangle'); } else S0.noise(o, t, { H: .04, O: .2, C: 1.4 }[e.n], e.vol * .3, 'highpass', 7500);
    }
  },
  halt() { if (!this.playing) return; this.pos = this.now(); this.playing = false; clearInterval(this.timer); const o = this.out; o.gain.setTargetAtTime(0, Sound.ctx.currentTime, .03); setTimeout(() => o.disconnect(), 300); },
  pause() { this.halt(); Bus.emit('player'); },
  stop() { this.halt(); this.pos = 0; Bus.emit('player'); },
  seek(t) { const p = this.playing; this.halt(); this.pos = clamp(t, 0, this.dur); if (p) this.play(); else Bus.emit('player'); },
};

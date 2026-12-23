// shadow-puppet music bed + sound effects (from paint-tale / cel-story): original scores synthesized in an OfflineAudioContext
// (deterministic, no samples). moods: 'shadow' (the default: plucked kithara-like strings, a low frame drum, a soft flute
// drone), 'storybook' (music box), 'story', 'tense', 'hopeful'. renderSfx() makes the effects track (paper rustle on cuts,
// water splash and pour, metal clink, crowd murmur, drum, whoosh, goat, snake, chewing).
import { RNG, clamp } from './core.js';

// a plucked string (Karplus-Strong) rendered sample by sample from seeded noise: same seed = same pluck
function pluckBuffer(ac, freq, dur, seed, bright = 0.55, decay = 0.9965) {
  const sr = ac.sampleRate, n = Math.floor(sr * dur), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / freq)), line = new Float32Array(N), R = RNG('pluck', seed);
  let prev = 0; for (let i = 0; i < N; i++) { const v = R.f() * 2 - 1; prev += (v - prev) * bright; line[i] = prev; }
  let idx = 0; for (let i = 0; i < n; i++) { const a = line[idx], b = line[(idx + 1) % N]; d[i] = a * Math.min(1, i / 40); line[idx] = (a + b) * 0.5 * decay; idx = (idx + 1) % N; }
  return buf;
}
const noiseBuf = (ac, sec, seed) => { const b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0), R = RNG('noise', seed); for (let i = 0; i < d.length; i++) d[i] = R.f() * 2 - 1; return b; };

// 'shadow' mood: D dorian, ~76 bpm. Plucked strings play a seeded motif over a flute-like drone and a low frame drum.
// opts: { key (MIDI root, default 50 = D), bpm, seed, drum (true), flute (true) }
async function renderShadow(duration, opts = {}) {
  const sr = 48000, len = Math.ceil((duration + 0.5) * sr), ac = new OfflineAudioContext(2, len, sr), seed = opts.seed ?? 'shadow';
  const master = ac.createGain(); master.gain.value = 0.85;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; master.connect(comp); comp.connect(ac.destination);
  const irLen = Math.floor(sr * 2.4), ir = ac.createBuffer(2, irLen, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), RR = RNG('shir', c); for (let i = 0; i < irLen; i++) d[i] = (RR.f() * 2 - 1) * Math.pow(1 - i / irLen, 3.0); }
  const verb = ac.createConvolver(); verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.36; verb.connect(wet); wet.connect(master);
  const bus = ac.createGain(); bus.connect(master); bus.connect(verb);
  const root = opts.key ?? 50, bpm = opts.bpm ?? 76, beat = 60 / bpm, bar = beat * 4, nBars = Math.ceil(duration / bar) + 1;
  const SCALE = [0, 2, 3, 5, 7, 9, 10], deg = (i) => SCALE[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
  const fadeK = (t) => clamp(t / (opts.fadeIn ?? 1.0)) * clamp((duration - t) / (opts.fadeOut ?? 1.8));
  const cache = new Map(), pluck = (m, s) => { const k = m + ':' + s; if (!cache.has(k)) cache.set(k, pluckBuffer(ac, MIDI(m), 2.2, k)); return cache.get(k); };
  const centres = [0, 0, -2, 0, 3, 0, -3, 4];
  const motifs = [0, 1, 2, 3].map((m) => Array.from({ length: 8 }, (_, s) => (s === 0 ? 0 : RNG('shm', seed, m, s).f() < 0.38 ? null : RNG('shn', seed, m, s).i(-2, 5))));
  const noise = noiseBuf(ac, 1.5, 'drum');
  for (let b = 0; b < nBars; b++) {
    const t0 = b * bar; if (t0 > duration) break;
    const fk = Math.max(0.05, fadeK(t0 + bar / 2)), cen = centres[b % centres.length];
    // flute drone: a breathy sine with a slow vibrato, swelling every two bars
    if (opts.flute !== false && b % 2 === 0) {
      const note = root + 12 + (Math.floor(b / 4) % 2 ? 7 : 0), o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = MIDI(note);
      const lfo = ac.createOscillator(); lfo.frequency.value = 4.8; const lg = ac.createGain(); lg.gain.value = 7; lfo.connect(lg); lg.connect(o.detune);
      const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.03 * fk, t0 + bar * 0.6); g.gain.linearRampToValueAtTime(0.022 * fk, t0 + bar * 1.5); g.gain.linearRampToValueAtTime(0.0001, t0 + bar * 2.05);
      o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + bar * 2.1); lfo.start(t0); lfo.stop(t0 + bar * 2.1);
      const br = ac.createBufferSource(); br.buffer = noise; br.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = MIDI(note) * 2; bp.Q.value = 6; const bg = ac.createGain(); bg.gain.setValueAtTime(0, t0); bg.gain.linearRampToValueAtTime(0.012 * fk, t0 + bar * 0.6); bg.gain.linearRampToValueAtTime(0.0001, t0 + bar * 2.05); br.connect(bp); bp.connect(bg); bg.connect(bus); br.start(t0); br.stop(t0 + bar * 2.1);
    }
    // low drone string
    { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = MIDI(root - 12); const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.05 * fk, t0 + 0.4); g.gain.linearRampToValueAtTime(0.0001, t0 + bar * 1.02); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; o.connect(g); g.connect(lp); lp.connect(bus); o.start(t0); o.stop(t0 + bar * 1.05); }
    // plucked strings: the motif around this bar's centre degree, plus a low pluck on beat 1
    const mo = motifs[Math.floor(b / 2) % motifs.length];
    for (let s = 0; s < 8; s++) {
      const v = mo[s]; if (v == null) continue;
      const tt = t0 + s * (bar / 8) + (s % 2 ? beat * 0.05 : 0), m = root + 12 + deg(cen + v), src = ac.createBufferSource(); src.buffer = pluck(m, 'a'); const g = ac.createGain(); g.gain.value = (s === 0 ? 0.22 : 0.15) * fk; const pan = ac.createStereoPanner(); pan.pan.value = s % 2 ? 0.25 : -0.2; src.connect(g); g.connect(pan); pan.connect(bus); src.start(tt);
    }
    { const src = ac.createBufferSource(); src.buffer = pluck(root + deg(cen), 'b'); const g = ac.createGain(); g.gain.value = 0.2 * fk; src.connect(g); g.connect(bus); src.start(t0); }
    // frame drum: a deep 'dum' on 1 and 3.5, light 'tek' slaps on the off-beats
    if (opts.drum !== false) {
      const R = RNG('drum', seed, b);
      for (const [q, kind, amp] of [[0, 'dum', 1], [1.5, 'tek', 0.7], [2.5, 'dum', 0.6], [3, 'tek', 0.5], [3.5, 'tek', 0.35]]) {
        if (kind === 'tek' && R.f() < 0.25) continue;
        const tt = t0 + q * beat;
        if (kind === 'dum') { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(96, tt); o.frequency.exponentialRampToValueAtTime(52, tt + 0.25); const g = ac.createGain(); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.32 * amp * fk, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.45); o.connect(g); g.connect(master); o.start(tt); o.stop(tt + 0.5); }
        const n = ac.createBufferSource(); n.buffer = noise; const f = ac.createBiquadFilter(); f.type = kind === 'dum' ? 'lowpass' : 'bandpass'; f.frequency.value = kind === 'dum' ? 380 : 2100; f.Q.value = kind === 'dum' ? 0.7 : 1.4; const g = ac.createGain(); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime((kind === 'dum' ? 0.1 : 0.07) * amp * fk, tt + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, tt + (kind === 'dum' ? 0.18 : 0.07)); n.connect(f); f.connect(g); g.connect(bus); n.start(tt, R.r(0, 1.2)); n.stop(tt + 0.25);
      }
    }
  }
  const buf = await ac.startRendering();
  return encodeWav(buf.getChannelData(0), buf.getChannelData(1), sr, Math.ceil(duration * sr));
}

// the effects track: cues = [{ t, kind, dur, gain }]. kinds: rustle (paper, on cuts), splash, pour, clink, murmur, drum, whoosh, baa (a goat), hiss (a snake), munch
export async function renderSfx(duration, cues = [], opts = {}) {
  const sr = 48000, len = Math.ceil((duration + 0.5) * sr), ac = new OfflineAudioContext(2, len, sr);
  const master = ac.createGain(); master.gain.value = opts.gain ?? 1; master.connect(ac.destination);
  const noise = noiseBuf(ac, 3, 'sfx');
  const env = (g, t0, a, peak, rel) => { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + rel); };
  const nsrc = (t0, dur, off = 0) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.start(t0, off % 2.5); s.stop(t0 + dur + 0.05); return s; };
  cues.forEach((c, ci) => {
    const t0 = Math.max(0, c.t), g0 = c.gain ?? 1, R = RNG('sfx', ci, c.kind, Math.round(t0 * 100));
    if (t0 > duration) return;
    if (c.kind === 'rustle') { const s = nsrc(t0, 0.45, R.r(0, 2)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.8; const g = ac.createGain(); g.gain.setValueAtTime(0, t0); for (let i = 0; i < 14; i++) g.gain.linearRampToValueAtTime((R.f() < 0.4 ? 0.2 : 0.06) * g0 * (1 - i / 16), t0 + 0.02 + i * 0.026); g.gain.linearRampToValueAtTime(0.0001, t0 + 0.42); s.connect(f); f.connect(g); g.connect(master); }
    else if (c.kind === 'splash') { const s = nsrc(t0, 0.9, R.r(0, 2)), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t0); f.frequency.exponentialRampToValueAtTime(500, t0 + 0.7); const g = ac.createGain(); env(g, t0, 0.008, 0.5 * g0, 0.75); s.connect(f); f.connect(g); g.connect(master); for (let i = 0; i < 5; i++) { const tt = t0 + 0.08 + R.r(0, 0.5), o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(R.r(600, 900), tt); o.frequency.exponentialRampToValueAtTime(R.r(1400, 2200), tt + 0.05); const og = ac.createGain(); env(og, tt, 0.002, 0.08 * g0, 0.06); o.connect(og); og.connect(master); o.start(tt); o.stop(tt + 0.1); } }
    else if (c.kind === 'pour') { const d = c.dur ?? 1.5, s = nsrc(t0, d, R.r(0, 2)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; for (let i = 0; i * 0.05 < d; i++) f.frequency.setValueAtTime(R.r(500, 1500), t0 + i * 0.05); const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.22 * g0, t0 + 0.15); g.gain.setValueAtTime(0.22 * g0, t0 + d - 0.25); g.gain.linearRampToValueAtTime(0.0001, t0 + d); s.connect(f); f.connect(g); g.connect(master); }
    else if (c.kind === 'clink') { for (const [dt, a] of [[0, 1], [0.13, 0.45]]) for (const [fr, amp, rel] of [[2240, 0.06, 0.5], [3390, 0.045, 0.35], [5150, 0.03, 0.22], [7400, 0.015, 0.12]]) { const tt = t0 + dt, o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = fr * (1 + R.r(-0.01, 0.01)); const g = ac.createGain(); env(g, tt, 0.002, amp * a * g0, rel); o.connect(g); g.connect(master); o.start(tt); o.stop(tt + rel + 0.05); } }
    else if (c.kind === 'murmur') { const d = c.dur ?? 2; for (const fc of [380, 650, 1050]) { const s = nsrc(t0, d, R.r(0, 2)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fc; f.Q.value = 2.2; const g = ac.createGain(); g.gain.setValueAtTime(0, t0); for (let i = 0; i * 0.16 < d; i++) g.gain.linearRampToValueAtTime(R.r(0.02, 0.11) * g0 * clamp(i * 0.16 / 0.3) * clamp((d - i * 0.16) / 0.4), t0 + i * 0.16); g.gain.linearRampToValueAtTime(0.0001, t0 + d); s.connect(f); f.connect(g); g.connect(master); } }
    else if (c.kind === 'drum') { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(48, t0 + 0.3); const g = ac.createGain(); env(g, t0, 0.004, 0.5 * g0, 0.5); o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.6); }
    else if (c.kind === 'baa') { const n = 0.74, mix = ac.createGain(); mix.gain.setValueAtTime(0, t0); mix.connect(master); const o = ac.createOscillator(); o.type = 'sawtooth'; for (let i = 0; i <= 74; i++) { const q = i / 100, w = Math.sin((Math.PI * 2) * 10.5 * q + 1.5 * Math.sin(q * 9)); o.frequency.linearRampToValueAtTime((c.pitch ?? 1) * (395 + 45 * Math.sin(Math.min(1, q / 0.5) * Math.PI) - 60 * Math.max(0, q - 0.45) + 22 * w), t0 + q); mix.gain.linearRampToValueAtTime(0.5 * g0 * Math.min(1, q / 0.03) * Math.max(0, Math.min(1, (n - q) / 0.16)) * (0.62 + 0.38 * w), t0 + q); } for (const [fc, q, a] of [[1000, 3.2, 1], [1750, 5, 0.8], [2900, 5, 0.45]]) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fc; f.Q.value = q; const g = ac.createGain(); g.gain.value = a; o.connect(f); f.connect(g); g.connect(mix); } o.start(t0); o.stop(t0 + n + 0.02); }
    else if (c.kind === 'hiss') { const d = c.dur ?? 0.6, s = nsrc(t0, d, R.r(0, 2)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 6200; f.Q.value = 1.1; const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.34 * g0, t0 + 0.06); g.gain.linearRampToValueAtTime(0.2 * g0, t0 + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t0 + d); s.connect(f); f.connect(g); g.connect(master); }
    else if (c.kind === 'munch') { for (const [dt, a] of [[0, 1], [0.05, 0.6], [0.1, 0.8]]) { const tt = t0 + dt, s = nsrc(tt, 0.07, R.r(0, 2)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = R.r(900, 1700); f.Q.value = 0.9; const g = ac.createGain(); env(g, tt, 0.004, 0.34 * a * g0, 0.055); s.connect(f); f.connect(g); g.connect(master); } }
    else if (c.kind === 'whoosh') { const d = c.dur ?? 0.6, s = nsrc(t0, d, R.r(0, 2)), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(380, t0); f.frequency.exponentialRampToValueAtTime(2600, t0 + d); const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.25 * g0, t0 + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t0 + d); s.connect(f); f.connect(g); g.connect(master); }
  });
  const buf = await ac.startRendering();
  return encodeWav(buf.getChannelData(0), buf.getChannelData(1), sr, Math.ceil(duration * sr));
}

const MIDI = (m) => 440 * 2 ** ((m - 69) / 12);
const MOODS = {
  story: { bpm: 84, root: 50, prog: [[0, 3, 7], [-4, 0, 3], [-9, -5, 0], [-2, 2, 5]], arp: [0, 7, 12, 15, 12, 7], pulse: 0.0, bright: 1800 },
  tense: { bpm: 96, root: 45, prog: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 2, 5]], arp: [0, 12, 7, 12], pulse: 0.5, bright: 1200 },
  hopeful: { bpm: 88, root: 48, prog: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]], arp: [0, 7, 12, 16, 12, 7], pulse: 0.15, bright: 2400 },
};

// paint-tale 'storybook' mood: an original, sparse music-box melody over a soft pad and plucked bass (seeded, so the
// same piece always gets the same tune). opts: { mood: 'storybook', key (MIDI root, default 62 = D), bpm (96), bells
// (sleigh-bell shimmer on beats 2 and 4, for winter stories), seed }
async function renderStorybook(duration, opts = {}) {
  const sr = 48000, len = Math.ceil((duration + 0.5) * sr), ac = new OfflineAudioContext(2, len, sr), R = RNG('sbscore', opts.seed ?? 'tale');
  const master = ac.createGain(); master.gain.value = 0.8;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3; master.connect(comp); comp.connect(ac.destination);
  const irLen = Math.floor(sr * 2.2), ir = ac.createBuffer(2, irLen, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), RR = RNG('sbir', c); for (let i = 0; i < irLen; i++) d[i] = (RR.f() * 2 - 1) * Math.pow(1 - i / irLen, 3.4); }
  const verb = ac.createConvolver(); verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.42; verb.connect(wet); wet.connect(master);
  const bus = ac.createGain(); bus.connect(master); bus.connect(verb);
  const root = opts.key ?? 62, bpm = opts.bpm ?? 96, beat = 60 / bpm, bar = beat * 4, nBars = Math.ceil(duration / bar) + 1;
  const prog = opts.prog || [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [0, 4, 7], [-5, -1, 2], [5, 9, 12], [7, 11, 14]];
  const fadeK = (t) => clamp(t / (opts.fadeIn ?? 0.8)) * clamp((duration - t) / (opts.fadeOut ?? 1.6));
  const env = (g, t0, a, peak, rel) => { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + rel); };
  // a seeded motif per pair of bars: steps of eighth notes, each picks a chord tone (or rests)
  const motifs = [0, 1, 2, 3].map((m) => Array.from({ length: 8 }, (_, s) => (s === 0 ? 0 : RNG('motif', opts.seed ?? 'tale', m, s).f() < 0.42 ? null : RNG('motifn', opts.seed ?? 'tale', m, s).i(0, 4))));
  for (let b = 0; b < nBars; b++) {
    const t0 = b * bar; if (t0 > duration) break;
    const ch = prog[b % prog.length], fk = Math.max(0.05, fadeK(t0 + bar / 2));
    // pad: soft detuned triangles
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.connect(bus);
    for (const n of ch) for (const det of [-5, 5]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = MIDI(root - 12 + n); o.detune.value = det; const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.016 * fk, t0 + bar * 0.3); g.gain.linearRampToValueAtTime(0.0001, t0 + bar * 1.05); o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + bar * 1.1); }
    // plucked bass on beats 1 and 3
    for (const q of [0, 2]) { const tt = t0 + q * beat, o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = MIDI(root - 24 + ch[q === 0 ? 0 : 2] - (q === 2 ? 12 : 0)); const g = ac.createGain(); env(g, tt, 0.004, 0.11 * fk, 0.7); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; o.connect(g); g.connect(f); f.connect(bus); o.start(tt); o.stop(tt + 0.9); }
    // music box: chord tones up high, sine + octave + a soft inharmonic partial, fast attack, long ring
    const mo = motifs[Math.floor(b / 2) % motifs.length];
    for (let s = 0; s < 8; s++) {
      const idx = mo[s]; if (idx == null) continue;
      const tt = t0 + s * (bar / 8) + (s % 2 ? beat * 0.04 : 0), n = root + 12 + [ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12][idx];
      for (const [mult, amp] of [[1, 0.05], [2, 0.018], [5.4, 0.006]]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = MIDI(n) * mult; const g = ac.createGain(); env(g, tt, 0.003, amp * fk, mult > 2 ? 0.35 : 1.3); o.connect(g); g.connect(bus); o.start(tt); o.stop(tt + 1.5); }
    }
    // sleigh-bell shimmer (filtered noise) on beats 2 and 4
    if (opts.bells) for (const q of [1, 3]) {
      const tt = t0 + q * beat, nb = ac.createBuffer(1, Math.floor(sr * 0.25), sr), d = nb.getChannelData(0), RR = RNG('bell', b, q); for (let i = 0; i < d.length; i++) d[i] = (RR.f() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
      const src = ac.createBufferSource(); src.buffer = nb; const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; const g = ac.createGain(); g.gain.value = 0.05 * fk; src.connect(hp); hp.connect(g); g.connect(bus); src.start(tt);
    }
  }
  const buf = await ac.startRendering();
  return encodeWav(buf.getChannelData(0), buf.getChannelData(1), sr, Math.ceil(duration * sr));
}

export async function renderScore(duration, opts = {}) {
  if ((opts.mood || 'shadow') === 'shadow') return renderShadow(duration, opts);
  if (opts.mood === 'storybook') return renderStorybook(duration, opts);
  const mood = MOODS[opts.mood || 'story'] || MOODS.story, sr = 48000, len = Math.ceil((duration + 0.5) * sr);
  const ac = new OfflineAudioContext(2, len, sr), R = RNG('score', opts.seed ?? 'cel');
  const master = ac.createGain(); master.gain.value = 0.7;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; master.connect(comp); comp.connect(ac.destination);
  // reverb from a seeded noise impulse
  const irLen = Math.floor(sr * 2.6), ir = ac.createBuffer(2, irLen, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), RR = RNG('ir', c); for (let i = 0; i < irLen; i++) d[i] = (RR.f() * 2 - 1) * Math.pow(1 - i / irLen, 3.2); }
  const verb = ac.createConvolver(); verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.35; verb.connect(wet); wet.connect(master);
  const bus = ac.createGain(); bus.connect(master); bus.connect(verb);
  const beat = 60 / mood.bpm, bar = beat * 4, nBars = Math.ceil(duration / bar) + 1;
  const fadeIn = opts.fadeIn ?? 1.2, fadeOut = opts.fadeOut ?? 2.0;
  const env = (g, t0, a, peak, hold, rel) => { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.setValueAtTime(peak, t0 + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + hold + rel); };
  const fadeK = (t) => clamp(t / fadeIn) * clamp((duration - t) / fadeOut);
  for (let b = 0; b < nBars; b++) {
    const t0 = b * bar, chord = mood.prog[b % mood.prog.length];
    if (t0 > duration) break;
    const fk = Math.max(0.05, fadeK(t0 + bar / 2));
    // pad: two detuned triangles per chord tone through a lowpass
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mood.bright * 0.6; lp.connect(bus);
    for (const n of chord) for (const det of [-6, 6]) {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = MIDI(mood.root + 12 + n); o.detune.value = det;
      const g = ac.createGain(); env(g, t0, bar * 0.35, 0.028 * fk, bar * 0.45, bar * 0.6); o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + bar * 1.5);
    }
    // bass: root note, soft sine
    { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = MIDI(mood.root - 12 + chord[0]); const g = ac.createGain(); env(g, t0, 0.05, 0.12 * fk, bar * 0.6, bar * 0.35); o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + bar * 1.1); }
    // plucks: arpeggio on eighths, piano-ish (triangle + quick decay)
    const steps = 8;
    for (let s = 0; s < steps; s++) {
      if (R.f() < 0.18) continue;
      const tt = t0 + s * (bar / steps), iv = mood.arp[s % mood.arp.length], n = mood.root + 12 + chord[0] + iv;
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = MIDI(n);
      const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = MIDI(n + 12);
      const g = ac.createGain(); env(g, tt, 0.004, 0.05 * fk, 0.02, 0.9); const lp2 = ac.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = mood.bright;
      o.connect(g); o2.connect(g); g.connect(lp2); lp2.connect(bus); o.start(tt); o2.start(tt); o.stop(tt + 1.2); o2.stop(tt + 1.2);
    }
    // optional soft pulse (kick-like thump on beats)
    if (mood.pulse > 0) for (let q = 0; q < 4; q++) { const tt = t0 + q * beat, o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, tt); o.frequency.exponentialRampToValueAtTime(42, tt + 0.18); const g = ac.createGain(); env(g, tt, 0.003, 0.25 * mood.pulse * fk, 0.02, 0.22); o.connect(g); g.connect(master); o.start(tt); o.stop(tt + 0.35); }
  }
  const buf = await ac.startRendering();
  return encodeWav(buf.getChannelData(0), buf.getChannelData(1), sr, Math.ceil(duration * sr));
}

function encodeWav(L, Rr, sr, n) {
  n = Math.min(n, L.length);
  const buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 4, true);
  let o = 44; for (let i = 0; i < n; i++) { v.setInt16(o, Math.round(clamp(L[i], -1, 1) * 32767), true); v.setInt16(o + 2, Math.round(clamp(Rr[i], -1, 1) * 32767), true); o += 4; }
  // base64
  const bytes = new Uint8Array(buf); let s = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}

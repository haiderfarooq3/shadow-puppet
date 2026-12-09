// shadow-puppet overlay (from paint-tale): word-timed captions (cream with a dark warm outline), the place card on a dark
// torn-paper strip, callouts, grain + vignette.
// Drawn on the output canvas after the painted frame, so text stays sharp. Caption and title styles come from the
// piece's preset: 'storybook' (uppercase white chunks at 0.715 of the height, the whole chunk at once; yellow
// 'PLACE, YEAR' titles at the top) or 'anime' (smaller sentence-case captions at 0.70, words light up as spoken).
import { clamp, RNG, EASE, mix } from './core.js';

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
// group the voice's words into 1-4 word chunks that break after punctuation
export function buildChunks(voice, opts = {}) {
  const maxW = opts.maxWords ?? 4, maxC = opts.maxChars ?? 22, out = [];
  if (!voice) return out;
  for (const L of voice.lines) {
    let cur = [];
    const flush = () => { if (cur.length) out.push({ text: cur.map((w) => w.w).join(' '), words: cur.map((w) => ({ w: w.w, t0: w.t0, t1: w.t1 })), t0: cur[0].t0, t1: cur[cur.length - 1].t1, line: L.id }); cur = []; };
    for (const w of L.words) {
      const next = [...cur, w], chars = next.map((x) => x.w).join(' ').length;
      if (cur.length && (next.length > maxW || chars > maxC)) flush();
      cur.push(w);
      if (/[.,!?;:]$/.test(w.w)) flush();
    }
    flush();
  }
  // each chunk stays up until the next one starts (or 0.35 s after it ends at a pause)
  for (let i = 0; i < out.length; i++) { const nx = out[i + 1]; out[i].hide = nx ? Math.min(nx.t0, Math.max(out[i].t1 + 0.35, nx.t0 - 0.02)) : out[i].t1 + 0.6; }
  return out;
}

export const CAPTION_PRESETS = {
  shadow: { size: 0.056, sizeWide: 0.048, y: 0.715, yWide: 0.83, color: '#fff1d2', stroke: 0.17, strokeColor: '#2a1306', shadow: 0.4, uppercase: true, reveal: 'chunk', font: 'TaleCap', weight: 700, maxWords: 4, maxChars: 20 },
  storybook: { size: 0.058, sizeWide: 0.05, y: 0.715, yWide: 0.82, color: '#ffffff', stroke: 0.12, strokeColor: '#1a0f08', shadow: 0.32, uppercase: true, reveal: 'chunk', font: 'TaleCap', weight: 700, maxWords: 4, maxChars: 20 },
  anime: { size: 0.044, sizeWide: 0.04, y: 0.7, yWide: 0.84, color: '#ffffff', dim: '#c5c9cf', stroke: 0.14, strokeColor: '#141414', shadow: 0.3, uppercase: false, reveal: 'karaoke', font: 'TaleCap', weight: 700, maxWords: 3, maxChars: 22 },
};
export const TITLE_PRESETS = {
  shadow: { size: 0.068, sizeWide: 0.054, y: 0.125, yWide: 0.115, color: '#ffe2a2', stroke: 0, strokeColor: '#140803', shadow: 0, font: 'ShadowTitle', weight: 400, strip: true, spacing: 0.09 },
  storybook: { size: 0.088, sizeWide: 0.07, y: 0.135, yWide: 0.12, color: '#ffe11d', stroke: 0.16, strokeColor: '#1a0f08', shadow: 0.35, font: 'TaleTitle', weight: 800 },
  anime: { size: 0.06, sizeWide: 0.05, y: 0.12, yWide: 0.1, color: '#ffffff', stroke: 0.14, strokeColor: '#141414', shadow: 0.3, font: 'TaleTitle', weight: 800 },
};
export function makeOverlay(W, H, PIECE) {
  const wide = W > H, preset = PIECE.preset || 'shadow';
  const P0 = CAPTION_PRESETS[preset] || CAPTION_PRESETS.shadow, user = PIECE.captions || {};
  const C = { ...P0, ...user, size: user.size ?? (wide ? P0.sizeWide : P0.size), y: user.y ?? (wide ? P0.yWide : P0.y) };
  const T0 = TITLE_PRESETS[preset] || TITLE_PRESETS.shadow, TU = PIECE.title || {};
  const TT = { ...T0, ...TU, size: TU.size ?? (wide ? T0.sizeWide : T0.size), y: TU.y ?? (wide ? T0.yWide : T0.y) };
  // grain tile (seeded), drawn with low alpha every frame at a frame-dependent offset
  const grain = document.createElement('canvas'); grain.width = grain.height = 256;
  { const g = grain.getContext('2d'), id = g.createImageData(256, 256), R = RNG('grain'); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (R.f() - 0.5) * 120; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); }
  const vignette = (x) => { const gr = x.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.38, W / 2, H / 2, Math.hypot(W, H) * 0.62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(12,8,16,0.38)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); };
  const font = (s, f = C.font, w = C.weight) => `${w} ${s}px ${f}, ToonHead, "Arial Black", sans-serif`;
  function fit(x, str, size, maxW, f, w) { let s = size; x.font = font(s, f, w); while (x.measureText(str).width > maxW && s > 10) { s -= 2; x.font = font(s, f, w); } return s; }
  function textBlock(x, str, cx, cy, size, { color = '#fff', stroke = '#111', sw = 0.1, shadow = 0.3, scale = 1, alpha = 1, align = 'center', f, w, spacing = 0.01 } = {}) {
    x.save(); x.globalAlpha = alpha; x.translate(cx, cy); x.scale(scale, scale);
    x.font = font(size, f, w); x.textAlign = align; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = `${Math.round(size * spacing)}px`;
    if (shadow) { x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = size * shadow; x.shadowOffsetY = size * 0.06; }
    if (sw > 0) { x.lineJoin = 'round'; x.miterLimit = 2; x.lineWidth = size * sw; x.strokeStyle = stroke; x.strokeText(str, 0, 0); x.shadowColor = 'transparent'; }
    x.fillStyle = color; x.fillText(str, 0, 0);
    x.restore();
  }
  const capSize = (x, str) => fit(x, str, Math.round(Math.min(W, H) * C.size), W * (wide ? 0.72 : 0.69)); // 9:16: stay left of the Shorts buttons (0.86 W)
  const capY = (o) => H * (o && o.y != null ? o.y : C.y);
  const calloutGeom = (x, c) => { const size0 = Math.round(Math.min(W, H) * (c.size ?? 0.12) * (wide ? 1.15 : 1)); const size = fit(x, c.text, size0, W * 0.84, TT.font, TT.weight); const pos = c.pos || 'upper'; const cy = c.y != null ? H * c.y : pos === 'center' ? H * 0.47 : pos === 'lower' ? H * 0.62 : H * (wide ? 0.24 : 0.25); return { size, cx: c.x != null ? W * c.x : W / 2, cy }; };
  // place title: 'LONDON, 1843' in yellow at the top (S.title(text, { icon, y, color }))
  const titleGeom = (x, T) => { const size = fit(x, T.text, Math.round(W * (T.size ?? TT.size) * (wide ? H / W : 1)), W * (wide ? 0.62 : 0.84) - (T.icon ? W * 0.11 * (wide ? H / W : 1) : 0), TT.font, TT.weight); return { size, cx: W / 2 - (T.icon ? size * 0.36 : 0), cy: H * (T.y ?? TT.y) }; };
  // a small holly sprig drawn in code (title icon)
  function holly(x, cx, cy, s) {
    x.save(); x.translate(cx, cy); x.lineJoin = 'round';
    const leaf = (a) => { x.save(); x.rotate(a); x.beginPath(); x.moveTo(0, 0); for (let i = 0; i <= 6; i++) { const u = i / 6, r = (i % 2 ? 0.2 : 0.34) * s; x.lineTo(u * s * 1.05, -Math.sin(u * Math.PI) * r); } for (let i = 6; i >= 0; i--) { const u = i / 6, r = (i % 2 ? 0.2 : 0.34) * s; x.lineTo(u * s * 1.05, Math.sin(u * Math.PI) * r); } x.closePath(); x.fillStyle = '#2f7a3a'; x.strokeStyle = '#10200f'; x.lineWidth = s * 0.07; x.fill(); x.stroke(); x.strokeStyle = 'rgba(200,255,200,0.5)'; x.lineWidth = s * 0.03; x.beginPath(); x.moveTo(s * 0.1, 0); x.lineTo(s * 0.9, 0); x.stroke(); x.restore(); };
    leaf(-2.5); leaf(-0.65);
    for (const [dx, dy] of [[-0.06, 0.02], [0.14, 0.1], [0.02, 0.2]]) { x.beginPath(); x.arc(dx * s, dy * s, s * 0.13, 0, Math.PI * 2); x.fillStyle = '#d8202a'; x.fill(); x.strokeStyle = '#2a0808'; x.lineWidth = s * 0.05; x.stroke(); x.beginPath(); x.arc(dx * s - s * 0.04, dy * s - s * 0.04, s * 0.035, 0, Math.PI * 2); x.fillStyle = '#ffd0d0'; x.fill(); }
    x.restore();
  }

  // the place card: a dark torn-paper strip behind the serif lettering, with a thin warm rule inside
  function stripBox(x, T, g) { x.save(); x.font = font(g.size, TT.font, TT.weight); if ('letterSpacing' in x) x.letterSpacing = `${Math.round(g.size * (TT.spacing ?? 0))}px`; const tw = x.measureText(T.text).width; x.restore(); const w = tw + g.size * 1.6, h = g.size * 1.55; return { x: g.cx - w / 2, y: g.cy - h / 2, w, h }; }
  function strip(x, T, g, alpha, sc) {
    const b = stripBox(x, T, g), R = RNG('strip', T.text); x.save(); x.globalAlpha = alpha; x.translate(g.cx, g.cy); x.scale(sc, sc); x.translate(-g.cx, -g.cy);
    x.beginPath(); const n = 26; x.moveTo(b.x, b.y + R.r(0, 3)); for (let i = 1; i <= n; i++) x.lineTo(b.x + b.w * i / n, b.y + R.r(-2, 3)); for (let i = 1; i <= 6; i++) x.lineTo(b.x + b.w + R.r(-3, 2), b.y + b.h * i / 6); for (let i = n - 1; i >= 0; i--) x.lineTo(b.x + b.w * i / n, b.y + b.h + R.r(-3, 2)); for (let i = 5; i >= 1; i--) x.lineTo(b.x + R.r(-2, 3), b.y + b.h * i / 6); x.closePath();
    x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = g.size * 0.35; x.fillStyle = 'rgba(22,10,4,0.93)'; x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = 'rgba(255,196,120,0.38)'; x.lineWidth = Math.max(1.5, g.size * 0.03); x.strokeRect(b.x + g.size * 0.22, b.y + g.size * 0.2, b.w - g.size * 0.44, b.h - g.size * 0.4);
    x.restore();
  }
  return {
    C, TT,
    // captions. storybook: the whole chunk appears on its first word; karaoke (anime): the chunk shows in grey and each
    // word turns white as it is spoken; 'pop' (toon-pov): words appear one by one
    captions(x, t, chunks, o = {}) {
      if (PIECE.captions === false) return;
      const ch = chunks.find((c) => t >= c.t0 - 0.03 && t < c.hide);
      if (!ch) return;
      const up = (s) => (C.uppercase ? s.toUpperCase() : s);
      const str = up(ch.text), size = capSize(x, str), cy = capY(o);
      x.save(); x.font = font(size); if ('letterSpacing' in x) x.letterSpacing = `${Math.round(size * 0.01)}px`;
      const space = x.measureText(' ').width, widths = ch.words.map((w) => x.measureText(up(w.w)).width), total = widths.reduce((a, b) => a + b, 0) + space * (widths.length - 1);
      x.restore();
      let cx = W / 2 - total / 2;
      const mode = C.reveal === true ? 'pop' : C.reveal || 'chunk';
      ch.words.forEach((w, i) => {
        let k = 1, col = C.color;
        if (mode === 'pop') k = clamp((t - w.t0 + 0.04) / 0.09);
        else if (mode === 'karaoke') { const on = clamp((t - w.t0 + 0.03) / 0.08); col = mix(C.dim || '#c5c9cf', C.color, on); }
        if (k > 0) textBlock(x, up(w.w), cx + widths[i] / 2, cy + (mode === 'pop' ? (1 - EASE.out(k)) * size * 0.12 : 0), size, { color: col, stroke: C.strokeColor, sw: C.stroke, shadow: C.shadow, alpha: k });
        cx += widths[i] + space;
      });
    },
    title(x, t, T) {
      if (!T || !T.text) return;
      const g = titleGeom(x, T), k = clamp((t - T.t0) / 0.22), outK = T.t1 != null ? clamp((T.t1 - t) / 0.15) : 1;
      if (k <= 0 || outK <= 0) return;
      const sc = 0.92 + 0.08 * EASE.back(k);
      if (TT.strip) strip(x, T, g, Math.min(1, k * 2) * outK, sc);
      textBlock(x, T.text, g.cx, g.cy, g.size, { color: T.color || TT.color, stroke: TT.strokeColor, sw: TT.stroke, shadow: TT.shadow, scale: sc, alpha: Math.min(1, k * 2) * outK, f: TT.font, w: TT.weight, spacing: TT.spacing ?? 0.005 });
      if (T.icon === 'holly') { x.save(); x.font = font(g.size, TT.font, TT.weight); const tw = x.measureText(T.text).width; x.restore(); x.save(); x.globalAlpha = Math.min(1, k * 2) * outK; holly(x, g.cx + tw / 2 + g.size * 0.5, g.cy, g.size * 0.62 * sc); x.restore(); }
    },
    // callouts: [{ text, t0, t1, pos, y, x, size, color }] in global seconds (title font)
    callouts(x, t, list) {
      for (const c of list) {
        if (t < c.t0 || t >= c.t1) continue;
        const k = clamp((t - c.t0) / 0.28), outK = clamp((c.t1 - t) / 0.15), g = calloutGeom(x, c);
        textBlock(x, c.text, g.cx, g.cy, g.size, { color: c.color || TT.color, stroke: c.stroke || TT.strokeColor, sw: c.sw ?? TT.stroke, shadow: 0.45, scale: EASE.back(k), alpha: Math.min(1, k * 3) * outK, f: TT.font, w: TT.weight });
      }
    },
    // rectangles for the check step
    boxes(x, t, chunks, list, o = {}, T = null) {
      const out = [];
      const ch = chunks.find((c) => t >= c.t0 - 0.03 && t < c.hide);
      if (ch && PIECE.captions !== false && !o.hide) { const str = C.uppercase ? ch.text.toUpperCase() : ch.text, s = capSize(x, str); x.font = font(s); const w = x.measureText(str).width + s * 0.2; out.push({ kind: 'caption', text: str, x: W / 2 - w / 2, y: capY(o) - s * 0.62, w, h: s * 1.24 }); }
      for (const c of list) if (t >= c.t0 && t < c.t1) { const g = calloutGeom(x, c); x.font = font(g.size, TT.font, TT.weight); const w = x.measureText(c.text).width + g.size * 0.2; out.push({ kind: 'callout', text: c.text, x: g.cx - w / 2, y: g.cy - g.size * 0.62, w, h: g.size * 1.24 }); }
      if (T && T.text && t >= T.t0 && (T.t1 == null || t < T.t1)) { const g = titleGeom(x, T); if (TT.strip) { const b = stripBox(x, T, g); out.push({ kind: 'title', text: T.text, ...b }); } else { x.font = font(g.size, TT.font, TT.weight); const w = x.measureText(T.text).width + g.size * (T.icon ? 1.1 : 0.2); out.push({ kind: 'title', text: T.text, x: g.cx - x.measureText(T.text).width / 2 - g.size * 0.1, y: g.cy - g.size * 0.62, w, h: g.size * 1.24 }); } }
      return out;
    },
    finish(x, frame) {
      if (PIECE.grain !== false) {
        x.save(); x.globalAlpha = PIECE.grainAmount ?? 0.045; x.globalCompositeOperation = 'overlay';
        const R = RNG('gr', Math.floor(frame / 2)); const ox = -R.i(0, 255), oy = -R.i(0, 255);
        for (let yy = oy; yy < H; yy += 256) for (let xx = ox; xx < W; xx += 256) x.drawImage(grain, xx, yy);
        x.restore();
      }
      if (PIECE.vignette !== false) vignette(x);
    },
    textBlock, fit,
  };
}

// SRT cues from the voice words: phrases up to ~42 characters / 7 words, broken at punctuation
export function srtFromVoice(voice) {
  const cues = []; if (!voice) return '';
  for (const L of voice.lines) {
    let cur = [];
    const flush = () => { if (cur.length) cues.push({ t0: cur[0].t0, t1: cur[cur.length - 1].t1, text: cur.map((w) => w.w).join(' ') }); cur = []; };
    for (const w of L.words) { const next = [...cur, w].map((q) => q.w).join(' '); if (cur.length && (next.length > 42 || cur.length >= 7)) flush(); cur.push(w); if (/[.!?;:]$/.test(w.w) || (/,$/.test(w.w) && cur.length >= 4)) flush(); }
    flush();
  }
  const ts = (s) => { const ms = Math.max(0, Math.round(s * 1000)), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  for (let i = 0; i < cues.length; i++) { const nx = cues[i + 1]; cues[i].end = Math.max(cues[i].t1 + 0.15, cues[i].t0 + 0.6); if (nx) cues[i].end = Math.min(cues[i].end, nx.t0 - 0.02); }
  return cues.map((c, i) => `${i + 1}\n${ts(c.t0)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}
export { norm };
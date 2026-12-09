// shadow-puppet props: cut-paper silhouettes with coloured gel windows. Real-ish size in world cm, origin at the bottom
// centre unless noted. Every prop: PROPS.name(ctx, o, t, S). Layers are drawn in isolation, so holes are cut with
// destination-out and gels are painted into them.
import * as core from './core.js';
import { INK, gel, P, circ, ell, rectP, polyP, archP, flame, rivet } from './screen.js';
const { RNG, clamp, lerp, noise1, DEG } = core;

const cut = (ctx, p) => { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(p); ctx.restore(); };
const fillB = (ctx, p) => { ctx.fillStyle = INK; ctx.fill(p); };
const frac = (x) => x - Math.floor(x);
export const PROPS = {};

// a laurel-wreath crown of gold leaves (o.w = width, default 24). Origin: bottom of the ring.
PROPS.crown = (ctx, o) => {
  const w = o.w ?? 24, rx = w / 2, ry = w * 0.2, cy = -(ry + w * 0.075), N = 24, L = w * 0.15, Wd = w * 0.06;
  const leaves = [];
  for (let i = 0; i < N; i++) { const th = (i / N) * Math.PI * 2, x = rx * Math.cos(th), y = cy + ry * Math.sin(th), tx = -rx * Math.sin(th), ty = ry * Math.cos(th), ang = Math.atan2(ty, tx) + (i % 2 ? 0.55 : -0.55); leaves.push({ x: x + Math.cos(ang) * L * 0.35, y: y + Math.sin(ang) * L * 0.35, ang, back: Math.sin(th) < 0 }); }
  const band = P(); band.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2); ctx.save(); ctx.lineWidth = w * 0.035; ctx.strokeStyle = INK; ctx.stroke(band); ctx.restore();
  for (const pass of [true, false]) {
    const outer = P(), inner = P();
    for (const lf of leaves) { if (lf.back !== pass) continue; const k = pass ? 0.82 : 1; ell(outer, lf.x, lf.y, L * 0.55 * k, Wd * k, lf.ang); ell(inner, lf.x, lf.y, L * 0.36 * k, Wd * 0.42 * k, lf.ang); }
    fillB(ctx, outer); cut(ctx, inner); gel(ctx, inner, 'gold', { a: pass ? 0.75 : 0.95, glow: 0.25 });
  }
  // two ribbon ends at the back
  const rb = P(); polyP(rb, [[-rx * 0.15, cy + ry * 0.9], [-rx * 0.3, cy + ry * 2.4], [-rx * 0.2, cy + ry * 2.2], [-rx * 0.1, cy + ry * 2.5], [rx * 0.02, cy + ry * 0.9]]); fillB(ctx, rb);
};
// an ingot / lump of metal (o.w width, o.gel 'gold' | 'silver'); origin bottom centre
PROPS.gold = (ctx, o) => {
  const w = o.w ?? 11, h = w * 0.5, tw = w * 0.7, p = P();
  p.moveTo(-w / 2 + 1, 0); p.lineTo(w / 2 - 1, 0); p.quadraticCurveTo(w / 2, 0, w / 2 - 0.4, -1); p.lineTo(tw / 2 + 0.3, -h + 0.6); p.quadraticCurveTo(tw / 2, -h, tw / 2 - 1, -h); p.lineTo(-tw / 2 + 1, -h); p.quadraticCurveTo(-tw / 2, -h, -tw / 2 - 0.3, -h + 0.6); p.lineTo(-w / 2 + 0.4, -1); p.quadraticCurveTo(-w / 2, 0, -w / 2 + 1, 0); p.closePath();
  fillB(ctx, p);
  const e = w * 0.1, q = P(); polyP(q, [[-w / 2 + e * 1.4, -e], [w / 2 - e * 1.4, -e], [tw / 2 - e * 0.9, -h + e], [-tw / 2 + e * 0.9, -h + e]]); cut(ctx, q); gel(ctx, q, o.gel || 'gold', { a: 0.95, glow: 0.28 });
  const s = P(); polyP(s, [[-tw / 2 + e * 1.6, -h + e * 1.6], [-tw / 2 + e * 2.6, -h + e * 1.6], [-w / 2 + e * 3.2, -e * 1.6], [-w / 2 + e * 2.2, -e * 1.6]]); gel(ctx, s, '#fffbe0', { a: 0.75, glow: 0.3 });
};
PROPS.silver = (ctx, o) => PROPS.gold(ctx, { w: 9, ...o, gel: 'silver' });
// a small leather pouch with a drawstring (o.w), o.open 0..1 opens the mouth
PROPS.pouch = (ctx, o) => {
  const w = o.w ?? 9, h = w * 1.05, m = (o.open ?? 0) * w * 0.25, p = P();
  p.moveTo(-w * 0.18 - m, -h * 0.78); p.bezierCurveTo(-w * 0.7, -h * 0.55, -w * 0.62, 0, 0, 0); p.bezierCurveTo(w * 0.62, 0, w * 0.7, -h * 0.55, w * 0.18 + m, -h * 0.78);
  p.lineTo(w * 0.3 + m, -h); p.lineTo(w * 0.08, -h * 0.9); p.lineTo(-w * 0.08, -h * 0.9); p.lineTo(-w * 0.3 - m, -h); p.closePath(); fillB(ctx, p);
  const q = P(); for (let i = 0; i < 5; i++) circ(q, -w * 0.3 + i * w * 0.15, -h * 0.4, w * 0.035); cut(ctx, q);
  const st = P(); st.moveTo(w * 0.1, -h * 0.82); st.bezierCurveTo(w * 0.5, -h * 0.7, w * 0.55, -h * 0.4, w * 0.42, -h * 0.25); ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = w * 0.05; ctx.stroke(st); ctx.restore();
};
// a two-pan balance. o.tilt (deg, + = right pan down), o.w beam length, o.h post height, o.left / o.right = { item, w, gel }
PROPS.balance = (ctx, o, t, S) => {
  const W = o.w ?? 76, H = o.h ?? 70, tilt = (o.tilt ?? 0) * DEG, hang = o.hang ?? 30, pw = W * 0.4, p = P();
  // base and post
  rectP(p, -W * 0.24, -4, W * 0.48, 4); rectP(p, -W * 0.18, -8, W * 0.36, 4.4); p.moveTo(-3.2, -8); p.lineTo(-2.2, -H + 4); p.lineTo(2.2, -H + 4); p.lineTo(3.2, -8); p.closePath();
  circ(p, 0, -H, 3.6); polyP(p, [[-1.1, -H], [0, -H - 13], [1.1, -H]]);
  fillB(ctx, p);
  const ph = P(); for (let i = 0; i < 4; i++) circ(ph, 0, -18 - i * 11, 0.9); circ(ph, 0, -H, 1.3); cut(ctx, ph);
  // beam
  const c = Math.cos(tilt), s = Math.sin(tilt), end = (k) => [k * W / 2 * c, -H + k * W / 2 * s];
  const b = P(); const n = [-s, c]; const bw = 1.5; const e0 = end(-1), e1 = end(1);
  polyP(b, [[e0[0] + n[0] * bw, e0[1] + n[1] * bw], [e1[0] + n[0] * bw, e1[1] + n[1] * bw], [e1[0] - n[0] * bw, e1[1] - n[1] * bw], [e0[0] - n[0] * bw, e0[1] - n[1] * bw]]);
  circ(b, e0[0], e0[1], 2.4); circ(b, e1[0], e1[1], 2.4);
  // the needle on the beam points straight up when level
  const nd = [-s * 16, -H - c * 16]; polyP(b, [[-c * 1.4, -H - s * 1.4], [nd[0], nd[1]], [c * 1.4, -H + s * 1.4]]);
  fillB(ctx, b); rivet(ctx, 0, -H, 1.6);
  // pans hang straight down from the beam ends
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 0.55;
  for (const [k, item] of [[-1, o.left], [1, o.right]]) {
    const [ex, ey] = end(k), py = ey + hang;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - pw / 2, py - 1.5); ctx.moveTo(ex, ey); ctx.lineTo(ex + pw / 2, py - 1.5); ctx.moveTo(ex, ey); ctx.lineTo(ex, py - 1.5); ctx.stroke();
    const pan = P(); pan.moveTo(ex - pw / 2 - 1, py - 2); pan.lineTo(ex + pw / 2 + 1, py - 2); pan.bezierCurveTo(ex + pw * 0.4, py + 4, ex - pw * 0.4, py + 4, ex - pw / 2 - 1, py - 2); pan.closePath(); fillB(ctx, pan);
    const pr = P(); for (let i = 0; i < 5; i++) circ(pr, ex - pw * 0.3 + i * pw * 0.15, py + 0.4, 0.55); cut(ctx, pr);
    if (item) { ctx.save(); ctx.translate(ex + (item.dx ?? 0), py - 2 + (item.dy ?? 0)); const f = typeof item === 'function' ? item : PROPS[item.item || item]; if (f) f(ctx, typeof item === 'object' ? item : {}, t, S); ctx.restore(); }
  }
  ctx.restore();
};
// a wide basin on a foot, with a window showing the water. o.w, o.fill (0..1), o.bulge (0..1 dome above the brim),
// o.spill (0..1 overflow streams down both sides), o.side ('both' | 'left' | 'right'), o.drop (fall height of the spill)
PROPS.bowl = (ctx, o, t) => {
  const w = o.w ?? 44, h = o.h ?? 15, foot = o.foot ?? 9, rim = -foot - h, p = P();
  p.moveTo(-w / 2 - 2, rim - 1.5); p.lineTo(w / 2 + 2, rim - 1.5); p.lineTo(w / 2 + 2, rim + 1); p.bezierCurveTo(w / 2, rim + h * 0.8, w * 0.2, -foot, w * 0.1, -foot); p.lineTo(w * 0.07, -3); p.lineTo(w * 0.17, -3); p.lineTo(w * 0.18, 0); p.lineTo(-w * 0.18, 0); p.lineTo(-w * 0.17, -3); p.lineTo(-w * 0.07, -3); p.lineTo(-w * 0.1, -foot); p.bezierCurveTo(-w * 0.2, -foot, -w / 2, rim + h * 0.8, -w / 2 - 2, rim + 1); p.closePath();
  fillB(ctx, p);
  const win = P(); win.moveTo(-w / 2 + 2.2, rim + 1.4); win.lineTo(w / 2 - 2.2, rim + 1.4); win.bezierCurveTo(w / 2 - 4, rim + h * 0.72, w * 0.16, -foot - 2.4, 0, -foot - 2.4); win.bezierCurveTo(-w * 0.16, -foot - 2.4, -w / 2 + 4, rim + h * 0.72, -w / 2 + 2.2, rim + 1.4); win.closePath();
  cut(ctx, win);
  const fill = o.fill ?? 1, lvl = lerp(-foot - 2.4, rim + 1.4, fill), wob = (x) => Math.sin(x * 0.4 + t * 3) * 0.35 * (o.wave ?? 1);
  ctx.save(); ctx.clip(win); const wp = P(); wp.moveTo(-w, 10); for (let x = -w / 2; x <= w / 2; x += 1.5) wp.lineTo(x, lvl + wob(x)); wp.lineTo(w, 10); wp.closePath(); gel(ctx, wp, 'water', { a: 0.9 }); ctx.restore();
  const marks = P(); for (let i = 1; i < 4; i++) { const yy = lerp(-foot - 2.4, rim + 1.4, i / 4); rectP(marks, w / 2 - 7 - i * 0.3, yy - 0.25, 3.2, 0.5); } fillB(ctx, marks);
  const bu = o.bulge ?? (fill >= 0.99 ? 0.25 : 0);
  if (bu > 0.01) { const d = P(); d.moveTo(-w / 2 - 1.2, rim - 1.4); d.bezierCurveTo(-w * 0.3, rim - 1.6 - bu * 3.6, w * 0.3, rim - 1.6 - bu * 3.6, w / 2 + 1.2, rim - 1.4); d.closePath(); gel(ctx, d, 'water', { a: 0.9 }); }
  const sp = o.spill ?? 0, side = o.side || 'both', drop = o.drop ?? (foot + h);
  if (sp > 0.01) for (const k of side === 'both' ? [-1, 1] : side === 'left' ? [-1] : [1]) {
    const x0 = k * (w / 2 + 1.5), y0 = rim - 1, th = 0.6 + sp * 2.2, st = P();
    st.moveTo(x0 - k * 1, y0 - 0.5); st.bezierCurveTo(x0 + k * (3 + sp * 3), y0 - 0.5, x0 + k * (5 + sp * 4), y0 + drop * 0.3, x0 + k * (4 + sp * 5) + noise1(t * 4, 'st' + k) * 0.5, y0 + drop);
    st.lineTo(x0 + k * (4 + sp * 5) + k * th, y0 + drop); st.bezierCurveTo(x0 + k * (5 + sp * 4) + k * th, y0 + drop * 0.3, x0 + k * (3 + sp * 3) + k * th, y0 - 0.5 - th * 0.5, x0 - k * 1, y0 - 0.5 - th);
    st.closePath(); gel(ctx, st, 'water', { a: 0.95, glow: 0.2 });
    const dr = P(); const nD = Math.round(3 + sp * 7); for (let i = 0; i < nD; i++) { const ph = frac(t * 1.4 + i / nD + (k > 0 ? 0.37 : 0)), dx = x0 + k * (4 + sp * 5 + 1.5 + Math.sin(i * 2.3) * 2), dy = y0 + drop * (0.15 + ph * 0.85); circ(dr, dx, dy, 0.55 + sp * 0.5); } gel(ctx, dr, 'water', { a: 0.95 });
    const sb = P(); for (let i = 0; i < 4; i++) { const ph = frac(t * 2.2 + i * 0.25 + k * 0.1), r = 0.4 + 0.3 * sp; circ(sb, x0 + k * (4 + sp * 5) + k * ph * 4 * Math.cos(i), y0 + drop - Math.sin(ph * Math.PI) * 3 * sp, r); } gel(ctx, sb, 'water', { a: 0.9 });
  }
};
// a shallow dish that catches the spill: o.w, o.caught (0..1 water in it), o.ticks (measure marks)
PROPS.dish = (ctx, o, t) => {
  const w = o.w ?? 30, h = o.h ?? 8, p = P();
  p.moveTo(-w / 2 - 1.5, -h); p.lineTo(w / 2 + 1.5, -h); p.lineTo(w / 2 + 1.5, -h + 1.4); p.bezierCurveTo(w / 2, -h * 0.2, w * 0.3, 0, w * 0.2, 0); p.lineTo(-w * 0.2, 0); p.bezierCurveTo(-w * 0.3, 0, -w / 2, -h * 0.2, -w / 2 - 1.5, -h + 1.4); p.closePath(); fillB(ctx, p);
  const win = P(); win.moveTo(-w / 2 + 1.6, -h + 1.4); win.lineTo(w / 2 - 1.6, -h + 1.4); win.bezierCurveTo(w / 2 - 3, -h * 0.35, w * 0.26, -1.6, w * 0.16, -1.6); win.lineTo(-w * 0.16, -1.6); win.bezierCurveTo(-w * 0.26, -1.6, -w / 2 + 3, -h * 0.35, -w / 2 + 1.6, -h + 1.4); win.closePath(); cut(ctx, win);
  const c = clamp(o.caught ?? 0), lvl = lerp(-1.6, -h + 1.4, c);
  if (c > 0.005) { ctx.save(); ctx.clip(win); const wp = P(); wp.moveTo(-w, 5); for (let x = -w / 2; x <= w / 2; x += 1.5) wp.lineTo(x, lvl + Math.sin(x * 0.5 + t * 4) * 0.25); wp.lineTo(w, 5); wp.closePath(); gel(ctx, wp, 'water', { a: 0.92 }); ctx.restore(); }
  if (o.ticks !== false) { const m = P(); for (let i = 1; i <= 3; i++) { const yy = lerp(-1.6, -h + 1.4, i / 4); rectP(m, -w / 2 + 3.2, yy - 0.2, 2.6, 0.4); } fillB(ctx, m); }
};
// a bath tub on short feet with a window of water. o.w, o.h, o.level (0..1), o.spill (0..1 over both ends), o.slosh
PROPS.tub = (ctx, o, t) => {
  const w = o.w ?? 130, h = o.h ?? 58, p = P(), rimY = -h;
  p.moveTo(-w / 2 - 4, rimY - 2); p.lineTo(w / 2 + 4, rimY - 2); p.lineTo(w / 2 + 4, rimY + 2.5); p.bezierCurveTo(w / 2, rimY + h * 0.6, w * 0.42, -7, w * 0.3, -7); p.lineTo(-w * 0.3, -7); p.bezierCurveTo(-w * 0.42, -7, -w / 2, rimY + h * 0.6, -w / 2 - 4, rimY + 2.5); p.closePath();
  for (const k of [-1, 1]) { p.moveTo(k * w * 0.3, -8); p.lineTo(k * w * 0.36, 0); p.lineTo(k * w * 0.26, 0); p.lineTo(k * w * 0.24, -8); p.closePath(); }
  fillB(ctx, p);
  const win = P(); win.moveTo(-w / 2 + 2.5, rimY + 3); win.lineTo(w / 2 - 2.5, rimY + 3); win.bezierCurveTo(w / 2 - 5, rimY + h * 0.52, w * 0.36, rimY + h * 0.72, w * 0.25, rimY + h * 0.72); win.lineTo(-w * 0.25, rimY + h * 0.72); win.bezierCurveTo(-w * 0.36, rimY + h * 0.72, -w / 2 + 5, rimY + h * 0.52, -w / 2 + 2.5, rimY + 3); win.closePath();
  cut(ctx, win);
  const lv = clamp(o.level ?? 0.7), lvl = lerp(rimY + h * 0.72, rimY + 3, lv), sl = o.slosh ?? 1;
  ctx.save(); ctx.clip(win); const wp = P(); wp.moveTo(-w, 10); for (let x = -w / 2; x <= w / 2; x += 2) wp.lineTo(x, lvl + Math.sin(x * 0.12 + t * 2.4) * 1.1 * sl + Math.sin(x * 0.31 - t * 3.1) * 0.5 * sl); wp.lineTo(w, 10); wp.closePath(); gel(ctx, wp, 'water', { a: o.waterA ?? 0.72 }); ctx.restore();
  const band = P(); for (let i = 0; i < 13; i++) { const x = -w * 0.38 + i * w * 0.0633; circ(band, x, rimY + h * 0.82, 1.2); } cut(ctx, band);
  const sp = o.spill ?? 0;
  if (sp > 0.01) for (const k of o.side === 'left' ? [-1] : o.side === 'right' ? [1] : [-1, 1]) {
    const x0 = k * (w / 2 + 3), y0 = rimY - 1.5, drop = h + 1, th = 1 + sp * 3.5, st = P();
    st.moveTo(x0 - k * 3, y0 - 1); st.bezierCurveTo(x0 + k * (4 + sp * 6), y0 - 2 - sp * 3, x0 + k * (7 + sp * 8), y0 + drop * 0.35, x0 + k * (6 + sp * 10), y0 + drop);
    st.lineTo(x0 + k * (6 + sp * 10 + th), y0 + drop); st.bezierCurveTo(x0 + k * (7 + sp * 8 + th), y0 + drop * 0.35, x0 + k * (4 + sp * 6 + th), y0 - 2 - sp * 3 - th, x0 - k * 3, y0 - 1 - th); st.closePath(); gel(ctx, st, 'water', { a: 0.95, glow: 0.2 });
    const dr = P(); for (let i = 0; i < Math.round(4 + sp * 10); i++) { const ph = frac(t * 1.2 + i * 0.137 + (k > 0 ? 0.5 : 0)), ang = -0.4 - (i % 5) * 0.25, sp2 = 10 + (i % 3) * 6; circ(dr, x0 + k * (2 + Math.cos(ang) * sp2 * ph * 2), y0 - 2 + (-Math.sin(-ang) * 0 - 1) * 0 + (-sp2 * ph + 30 * ph * ph) * (0.6 + sp), 0.7 + sp * 0.7); } gel(ctx, dr, 'water', { a: 0.95 });
    const pool = P(); ell(pool, x0 + k * (8 + sp * 10), 0, 6 + sp * 16, 1.4 + sp * 1.2); gel(ctx, pool, 'water', { a: 0.9 });
  }
};
// a hammer (origin = the end of the handle, pointing up)
PROPS.hammer = (ctx, o) => { const L = o.len ?? 24, p = P(); rectP(p, -1, -L, 2, L); polyP(p, [[-6, -L - 4], [5.5, -L - 4], [7, -L - 2.5], [5.5, -L + 1], [-6, -L + 1]]); fillB(ctx, p); const q = P(); circ(q, -3, -L - 1.5, 0.7); cut(ctx, q); };
// a pile of coins (o.n)
PROPS.coins = (ctx, o) => { const n = o.n ?? 5, r = o.r ?? 2.4; for (let i = 0; i < n; i++) { const x = (i % 3 - 1) * r * 1.6 + (i >= 3 ? r * 0.8 : 0), y = -r * 0.5 - (i >= 3 ? r * 0.8 : 0), p = P(); ell(p, x, y, r, r * 0.45); fillB(ctx, p); const q = P(); ell(q, x, y - 0.1, r * 0.72, r * 0.26); cut(ctx, q); gel(ctx, q, 'gold'); } };
// a scroll that unrolls: o.open (0..1), o.w (open width), o.h; origin bottom centre. No writing: faint ruled marks only.
PROPS.scroll = (ctx, o) => {
  const W = (o.w ?? 40) * clamp(o.open ?? 1, 0.06, 1), H = o.h ?? 16, p = P();
  for (const k of [-1, 1]) { const x = k * W / 2; p.addPath(core.capsule(x, -H - 2.5, x, 2.5 - 2.5, 1.7, 1.7).p); circ(p, x, -H - 3.4, 1.2); circ(p, x, -1.6 + 2.5 - 2.5 + 0.9, 1.2); }
  rectP(p, -W / 2, -H, W, 1.2); rectP(p, -W / 2, -1.2, W, 1.2);
  fillB(ctx, p);
  if (W > 4) { const sh = P(); rectP(sh, -W / 2 + 1.7, -H + 1.2, W - 3.4, H - 2.4); cut(ctx, sh); gel(ctx, sh, '#fff0c8', { a: 0.55, glow: 0.12 }); const m = P(); for (let r = 0; r < 4; r++) for (let x = -W / 2 + 4; x < W / 2 - 4; x += 7) { const len = 3 + ((r * 7 + x * 3) % 3); rectP(m, x, -H + 3.6 + r * 2.9, Math.min(len, W / 2 - 4 - x), 0.28); } ctx.save(); ctx.globalAlpha = 0.35; fillB(ctx, m); ctx.restore(); }
};
// a table with a cut pattern under the top and turned legs. o.w, o.h; top surface at y = -h
PROPS.table = (ctx, o) => {
  const w = o.w ?? 90, h = o.h ?? 42, p = P();
  rectP(p, -w / 2 - 3, -h - 3, w + 6, 3.4); rectP(p, -w / 2, -h, w, 6);
  for (const k of [-1, 1]) { const x = k * (w / 2 - 6); p.moveTo(x - 2, -h + 6); p.lineTo(x - 3.4, -h * 0.55); p.lineTo(x - 1.6, -h * 0.5); p.lineTo(x - 2.6, -h * 0.12); p.lineTo(x - 4, 0); p.lineTo(x + 4, 0); p.lineTo(x + 2.6, -h * 0.12); p.lineTo(x + 1.6, -h * 0.5); p.lineTo(x + 3.4, -h * 0.55); p.lineTo(x + 2, -h + 6); p.closePath(); }
  rectP(p, -w / 2 + 6, -h * 0.3, w - 12, 1.6);
  fillB(ctx, p);
  const q = P(); for (let x = -w / 2 + 6; x < w / 2 - 6; x += 7) rectP(q, x, -h + 1.6, 3.5, 2.6); cut(ctx, q);
};
// a throne with a high back (at the left, facing right). o.h; seat at y = -o.seat (45)
PROPS.throne = (ctx, o) => {
  const H = o.h ?? 120, seat = o.seat ?? 46, w = o.w ?? 56, p = P(), bx = -w / 2;
  p.moveTo(bx, 0); p.lineTo(bx, -H + 14); p.quadraticCurveTo(bx - 4, -H - 4, bx + 10, -H - 6); p.quadraticCurveTo(bx + 18, -H - 6, bx + 16, -H + 6); p.lineTo(bx + 10, -seat); p.lineTo(w / 2, -seat); p.lineTo(w / 2, -seat + 6); p.lineTo(w / 2 - 4, -seat + 6); p.lineTo(w / 2 - 6, 0); p.lineTo(w / 2 - 12, 0); p.lineTo(w / 2 - 12, -seat + 8); p.lineTo(bx + 12, -seat + 8); p.lineTo(bx + 9, 0); p.closePath();
  // armrest with a scroll end
  rectP(p, bx + 8, -seat - 20, w - 14, 3); circ(p, w / 2 - 5, -seat - 18.5, 4); rectP(p, w / 2 - 8, -seat - 17, 3, 17);
  fillB(ctx, p);
  const q = P(); for (let i = 0; i < 5; i++) circ(q, bx + 4.8, -H + 22 + i * 12, 1.6); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 - 0.9 + i * 0.45; ell(q, bx + 7 + Math.cos(a) * 6, -H + 2 + Math.sin(a) * 6, 2.2, 0.6, a); } circ(q, w / 2 - 5, -seat - 18.5, 1.4); for (let x = bx + 14; x < w / 2 - 14; x += 6) rectP(q, x, -seat + 2, 3, 3);
  cut(ctx, q); const g = P(); circ(g, bx + 8, -H + 2, 2.6); gel(ctx, g, 'gold'); const g2 = P(); for (let i = 0; i < 5; i++) circ(g2, bx + 4.8, -H + 22 + i * 12, 1.6); gel(ctx, g2, 'red', { a: 0.85 });
};
// an altar block with a fire bowl (o.fire: true) and a carved band
PROPS.altar = (ctx, o, t) => {
  const w = o.w ?? 50, h = o.h ?? 42, p = P();
  rectP(p, -w / 2 - 3, -4, w + 6, 4); rectP(p, -w / 2, -h + 4, w, h - 8); rectP(p, -w / 2 - 3, -h, w + 6, 4.4);
  for (const k of [-1, 1]) { circ(p, k * (w / 2 - 3), -h - 2, 3.4); }
  fillB(ctx, p);
  const q = P(); for (let x = -w / 2 + 5; x < w / 2 - 5; x += 6.5) { polyP(q, [[x, -h * 0.55], [x + 2.4, -h * 0.55 - 3], [x + 4.8, -h * 0.55], [x + 2.4, -h * 0.55 + 3]]); } rectP(q, -w / 2 + 4, -h * 0.3, w - 8, 1); cut(ctx, q);
  for (const k of [-1, 1]) rivet(ctx, k * (w / 2 - 3), -h - 2, 1.3);
};
// a small furnace with a crucible of molten metal. o.mix 0..1 pales the melt (silver mixed in)
PROPS.furnace = (ctx, o, t) => {
  const w = o.w ?? 40, h = o.h ?? 34, p = P();
  p.moveTo(-w / 2, 0); p.bezierCurveTo(-w / 2, -h * 0.9, w / 2, -h * 0.9, w / 2, 0); p.closePath(); fillB(ctx, p);
  const m = P(); archP(m, 0, -2, w * 0.36, h * 0.42); cut(ctx, m); gel(ctx, m, 'fire', { a: 0.85, glow: 0.35 }); flame(ctx, -2, -3, 4, 8, t, 'fu1'); flame(ctx, 3, -3, 3, 6, t + 1, 'fu2');
  const cw = w * 0.42, ctop = -h * 0.7 - 15, c = P(); c.moveTo(-cw / 2 - 1.5, ctop); c.lineTo(cw / 2 + 1.5, ctop); c.lineTo(cw / 2, ctop + 2); c.bezierCurveTo(cw / 2 - 1, ctop + 14, -cw / 2 + 1, ctop + 14, -cw / 2, ctop + 2); c.closePath(); fillB(ctx, c);
  const melt = P(); melt.moveTo(-cw / 2 + 1.6, ctop + 2.2); melt.lineTo(cw / 2 - 1.6, ctop + 2.2); melt.bezierCurveTo(cw / 2 - 2.4, ctop + 11, -cw / 2 + 2.4, ctop + 11, -cw / 2 + 1.6, ctop + 2.2); melt.closePath(); cut(ctx, melt);
  gel(ctx, melt, core.mix('#ff9a10', '#f4f0e0', clamp(o.mix ?? 0) * 0.7), { a: 0.95, glow: 0.35 });
  core.glow(ctx, 0, ctop, cw * 1.4, '#ffb050', 0.25);
  for (let i = 0; i < 3; i++) { const ph = frac(t * 0.6 + i / 3); ctx.save(); ctx.globalAlpha = 0.25 * Math.sin(ph * Math.PI); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-3 + i * 3 + Math.sin(ph * 6 + i) * 2, ctop - 4 - ph * 22, 1.5 + ph * 3, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
};
// a spear (origin = the grip; shaft from 70 below to 95 above)
PROPS.spear = (ctx, o) => { const p = P(); rectP(p, -0.8, -95, 1.6, 165); p.moveTo(0, -113); p.bezierCurveTo(3.2, -105, 2.6, -99, 0, -94); p.bezierCurveTo(-2.6, -99, -3.2, -105, 0, -113); p.closePath(); rectP(p, -1.8, -95, 3.6, 2); fillB(ctx, p); const q = P(); ell(q, 0, -104, 0.7, 3.4); cut(ctx, q); gel(ctx, q, 'amber'); };
// a sceptre (origin = the grip)
PROPS.sceptre = (ctx, o) => { const p = P(); rectP(p, -0.8, -36, 1.6, 50); circ(p, 0, -39, 3); polyP(p, [[-3, -41], [0, -49], [3, -41]]); fillB(ctx, p); const q = P(); circ(q, 0, -39, 1.4); cut(ctx, q); gel(ctx, q, 'gold'); };
// a tall jar with two handles
PROPS.amphora = (ctx, o) => { const h = o.h ?? 40, p = P(); p.moveTo(-2, 0); p.bezierCurveTo(-10, -h * 0.2, -12, -h * 0.6, -5, -h * 0.78); p.lineTo(-4, -h); p.lineTo(4, -h); p.lineTo(5, -h * 0.78); p.bezierCurveTo(12, -h * 0.6, 10, -h * 0.2, 2, 0); p.closePath(); for (const k of [-1, 1]) { p.moveTo(k * 4, -h * 0.9); p.quadraticCurveTo(k * 11, -h * 0.9, k * 8, -h * 0.64); p.lineTo(k * 6.6, -h * 0.66); p.quadraticCurveTo(k * 9, -h * 0.84, k * 4, -h * 0.84); p.closePath(); } fillB(ctx, p); const q = P(); for (let i = 0; i < 6; i++) circ(q, -6 + i * 2.4, -h * 0.5, 0.8); rectP(q, -7, -h * 0.4, 14, 0.8); cut(ctx, q); };
// an oil lamp on a stand (for desks and tables)
PROPS.lamp = (ctx, o, t) => { const p = P(); p.moveTo(-6, -2); p.bezierCurveTo(-6, -6, 4, -6, 6, -4.5); p.lineTo(9, -6); p.lineTo(8.6, -3.6); p.bezierCurveTo(4, -1, -2, 0, -6, -2); p.closePath(); rectP(p, -2, -1.6, 4, 1.6); fillB(ctx, p); flame(ctx, 9, -6, 2.4, 7, t, 'lamp'); };
// a flying cloth (towel) that flaps: origin at the corner it is held by / attached to
PROPS.cloth = (ctx, o, t) => { const L = o.len ?? 34, W = o.w ?? 16, p = P(), wv = (k) => Math.sin(k * 5 - t * 14) * 2.6 * k; p.moveTo(0, 0); for (let i = 0; i <= 8; i++) { const k = i / 8; p.lineTo(-L * k, wv(k) - k * 2); } for (let i = 8; i >= 0; i--) { const k = i / 8; p.lineTo(-L * k + 1.5 * k, W * (0.35 + 0.65 * (1 - k * 0.4)) + wv(k) * 1.2); } p.closePath(); fillB(ctx, p); const q = P(); for (let i = 1; i < 6; i++) { const k = i / 6; rectP(q, -L * k, wv(k) + W * 0.4, 1.4, W * 0.3); } cut(ctx, q); };
// a low stand to show things on (o.w, o.h)
PROPS.plinth = (ctx, o) => { const w = o.w ?? 30, h = o.h ?? 20, p = P(); rectP(p, -w / 2 - 2, -h, w + 4, 2.4); rectP(p, -w / 2 + 2, -h + 2.4, w - 4, h - 4.8); rectP(p, -w / 2 - 2, -2.4, w + 4, 2.4); fillB(ctx, p); const q = P(); for (let x = -w / 2 + 5; x < w / 2 - 4; x += 5) rectP(q, x, -h * 0.6, 2, h * 0.25); cut(ctx, q); };
// a rolled-up scroll held in a hand (closed scroll)
PROPS.scrollRolled = (ctx, o) => { const L = o.len ?? 14, p = P(); p.addPath(core.capsule(-L / 2, -2, L / 2, -2, 2, 2).p); circ(p, -L / 2 - 1, -2, 1.3); circ(p, L / 2 + 1, -2, 1.3); fillB(ctx, p); const q = P(); rectP(q, -L / 2 + 2, -2.5, L - 4, 0.9); cut(ctx, q); gel(ctx, q, '#fff0c8', { a: 0.6 }); };

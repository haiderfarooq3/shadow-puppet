// shadow-puppet screen + scenery: the warm backlit paper screen that fills the frame, colour gels, and layered cut-paper
// scenery (skylines, temples, hills, trees, houses, interiors, water). Everything is a flat jet-black silhouette with cut
// holes; a gel is a cut hole filled with coloured light. Deterministic: seeded shapes, motion only from the time t.
// Units are the same world cm as the rest of the engine: y points down, the stage floor line is y = 0.
import * as core from './core.js';
const { RNG, clamp, lerp, noise1, rgba, mix } = core;

export const INK = '#0b0604';
export const GELS = { gold: '#ffb000', amber: '#ff8a10', red: '#d0261a', blue: '#2a8ce6', water: '#2b97e8', teal: '#12a698', green: '#4ea436', silver: '#d6e2ec', violet: '#7a48cc', rose: '#e84e78', cream: '#fff2cc', fire: '#ff6a10' };
// screen light per gel: hot centre -> edges
export const SCREENS = {
  amber: ['#fff6dc', '#ffdc94', '#f6a647', '#b5561a', '#3a1606'],
  dusk: ['#ffe2c4', '#ffa872', '#e2583a', '#8a2216', '#280806'],
  night: ['#e6e6ff', '#a8aaee', '#5e5cba', '#2a2668', '#0a0820'],
  sea: ['#eafff6', '#a6e8d4', '#4cb4a6', '#1c6668', '#062224'],
  dawn: ['#fff4e2', '#ffcca4', '#f29c7a', '#a04a48', '#341216'],
};
export const gelColor = (g) => GELS[g] || g || GELS.gold;

// ---------- silhouette helpers ----------
// fill a path (with hole sub-paths) in jet black; holes cut with the even-odd rule
export function sil(ctx, p, o = {}) { ctx.save(); if (o.alpha != null) ctx.globalAlpha *= o.alpha; ctx.fillStyle = o.color || INK; ctx.fill(p, 'evenodd'); ctx.restore(); }
// fill a cut hole with coloured gel light (glows a little with the backlight)
export function gel(ctx, p, color, o = {}) {
  const c = gelColor(color);
  ctx.save(); if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.fillStyle = rgba(c, o.a ?? 0.92); ctx.fill(p, o.rule || 'nonzero');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(mix(c, '#ffffff', 0.55), o.glow ?? 0.16); ctx.fill(p, o.rule || 'nonzero');
  ctx.restore();
}
// a rivet: a small pin with a thin ring of light around it
export function rivet(ctx, x, y, r = 1.2) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = r * 0.42; ctx.strokeStyle = 'rgba(255,196,120,0.62)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,214,150,0.5)'; ctx.fill(); ctx.restore();
}
const P = () => new Path2D();
const circ = (p, x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); };
const ell = (p, x, y, rx, ry, rot = 0) => { p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
const rectP = (p, x, y, w, h) => { p.rect(x, y, w, h); };
const polyP = (p, pts) => { pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); };
// an arch-topped hole (doors, windows)
const archP = (p, x, y, w, h) => { p.moveTo(x - w / 2, y); p.lineTo(x - w / 2, y - h + w / 2); p.arc(x, y - h + w / 2, w / 2, Math.PI, 0); p.lineTo(x + w / 2, y); p.closePath(); };
export { P, circ, ell, rectP, polyP, archP };

// ---------- the paper ----------
let TILE = null;
function paperTile() {
  if (TILE) return TILE;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), R = RNG('paper-fibres');
  x.fillStyle = '#808080'; x.fillRect(0, 0, N, N);
  const wrap = (fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) fn(ox, oy); };
  for (let i = 0; i < 60; i++) { const px = R.r(0, N), py = R.r(0, N), r = R.r(30, 120), v = R.f() < 0.5 ? 40 : 230, a = R.r(0.05, 0.12); wrap((ox, oy) => { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, `rgba(${v},${v},${v},${a})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, 2 * r, 2 * r); }); }
  x.lineCap = 'round';
  for (let i = 0; i < 1100; i++) {
    const px = R.r(0, N), py = R.r(0, N), len = R.r(5, i < 80 ? 90 : 34), a = R.r(0, Math.PI * 2), bend = R.r(-0.7, 0.7), dark = R.f() < 0.55, al = R.r(0.07, 0.24), lw = R.r(0.5, 1.7);
    wrap((ox, oy) => { if (px + ox < -100 || px + ox > N + 100 || py + oy < -100 || py + oy > N + 100) return; x.strokeStyle = dark ? `rgba(30,20,10,${al})` : `rgba(255,255,255,${al})`; x.lineWidth = lw; x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + Math.cos(a + bend) * len * 0.5, py + oy + Math.sin(a + bend) * len * 0.5, px + ox + Math.cos(a) * len, py + oy + Math.sin(a) * len); x.stroke(); });
  }
  TILE = c; return c;
}
// lamp flicker: a very slow breathing of the light (no strobing): 1 +- ~4%
export const flicker = (T, seed = 'lamp') => 1 + 0.032 * noise1(T * 0.55, seed) + 0.01 * noise1(T * 1.7, seed + 'b');

// drawScreen: the whole backlit paper. o: { gel: 'amber' | 'dusk' | 'night' | 'sea' | 'dawn' | [5 colours], hot: [dx, dy] (hotspot
// offset in view fractions), spread (1 = default falloff), frame (show the wooden frame edge), seams (true), fibres (0..1) }
export function drawScreen(ctx, S, o, t) {
  const c0 = S.cam0 || { x: 0, y: -100, h: 300 }, h = c0.h, w = h * S.aspect, T = S.t0 + t;
  const stops = Array.isArray(o.gel) ? o.gel : SCREENS[o.gel || 'amber'] || SCREENS.amber;
  const vx0 = c0.x - w / 2, vy0 = c0.y - h / 2, M = h * 0.8;
  let sx0 = vx0 - M, sy0 = vy0 - M, sx1 = vx0 + w + M, sy1 = vy0 + h + M;
  if (o.frame) { const fi = h * (o.frameInset ?? 0.03); sx0 = vx0 + fi; sx1 = vx0 + w - fi; sy0 = vy0 + fi; }
  ctx.fillStyle = '#0d0603'; ctx.fillRect(vx0 - 2 * M, vy0 - 2 * M, w + 4 * M, h + 4 * M);
  ctx.save(); ctx.beginPath(); ctx.rect(sx0, sy0, sx1 - sx0, sy1 - sy0); ctx.clip();
  // the lamp sits behind the screen and follows the camera, so the hot centre stays in frame on pans and pushes
  const cc = S.cam.get(t), ch = cc.h, cw = ch * S.aspect;
  const f = flicker(T, 'lamp' + (o.seed ?? '')), hot = o.hot || [0, -0.05], sp = (o.spread ?? 1) * f;
  const hx = cc.x + hot[0] * cw + noise1(T * 0.3, 'hx') * cw * 0.01, hy = cc.y + hot[1] * ch;
  ctx.save(); ctx.translate(hx, hy); ctx.scale(cw * 0.5 * 1.42 * sp, ch * 0.5 * 1.36 * sp);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); [0, 0.3, 0.58, 0.84, 1].forEach((k, i) => g.addColorStop(k, stops[i]));
  ctx.fillStyle = g; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
  // paper fibres (soft-light, world-fixed within the shot)
  const tile = paperTile(), pat = ctx.createPattern(tile, 'repeat'), u = h * 0.5 / 512;
  pat.setTransform(new DOMMatrix([u, 0, 0, u, vx0, vy0]));
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = o.fibres ?? 0.85; ctx.fillStyle = pat; ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0); ctx.restore();
  // seams where the paper sheets overlap: a slightly darker band and a fine edge line
  if (o.seams !== false) {
    const gap = h * 0.42, start = Math.floor((sx0 - c0.x) / gap) * gap + c0.x + gap * 0.37;
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    for (let x = start; x < sx1; x += gap) { ctx.fillStyle = 'rgba(150,90,40,0.16)'; ctx.fillRect(x, sy0, h * 0.012, sy1 - sy0); ctx.fillStyle = 'rgba(110,60,20,0.22)'; ctx.fillRect(x, sy0, h * 0.0016, sy1 - sy0); }
    ctx.fillStyle = 'rgba(150,90,40,0.12)'; ctx.fillRect(sx0, c0.y - h * 0.18, sx1 - sx0, h * 0.01);
    ctx.restore();
  }
  ctx.restore();
  if (o.frame) { // the dark wooden frame (left, top, right; the stage covers the bottom)
    const fw = h * 0.028;
    ctx.save(); ctx.lineJoin = 'miter';
    const wood = ctx.createLinearGradient(sx0 - fw, 0, sx0, 0); wood.addColorStop(0, '#1a0c05'); wood.addColorStop(0.6, '#3b200f'); wood.addColorStop(1, '#22110a');
    ctx.fillStyle = '#2c160a';
    ctx.fillRect(sx0 - fw, sy0 - fw, fw, sy1 - sy0 + fw); ctx.fillRect(sx1, sy0 - fw, fw, sy1 - sy0 + fw); ctx.fillRect(sx0 - fw, sy0 - fw, sx1 - sx0 + 2 * fw, fw);
    ctx.strokeStyle = 'rgba(255,170,90,0.18)'; ctx.lineWidth = fw * 0.08; ctx.strokeRect(sx0 - fw * 0.15, sy0 - fw * 0.15, sx1 - sx0 + fw * 0.3, sy1 - sy0 + fw * 0.3);
    const R = RNG('grain'); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = fw * 0.05;
    for (let i = 0; i < 10; i++) { const yy = sy0 - fw + R.r(0.15, 0.85) * fw; ctx.beginPath(); ctx.moveTo(sx0 - fw, yy); ctx.lineTo(sx1 + fw, yy + R.r(-1, 1) * fw * 0.2); ctx.stroke(); }
    ctx.restore();
  }
}

// ---------- scenery (all draw functions: (ctx, o, t, S)) ----------
export const SCENERY = {};
// the stage floor: a black strip from y down out of frame. kind: 'grass' (tufts and stones), 'street' (paving), 'floor'
// (interior floor with a mosaic band of cut squares), 'plain'
// o.band = thickness of the strip (default 34); its lower edge is scalloped and the lit screen shows below it (the rods
// keep going down to the puppeteers' hands)
SCENERY.ground = (ctx, o, t) => {
  const x0 = o.x0 ?? -2000, x1 = o.x1 ?? 2000, y = o.y ?? 0, kind = o.kind || 'grass', R = RNG('ground', o.seed ?? 0), p = P(), band = o.band ?? 34;
  p.moveTo(x0, y + band); p.lineTo(x0, y);
  if (kind === 'grass') for (let x = x0; x <= x1; x += 6) { const b = noise1(x * 0.015, 'g' + (o.seed ?? 0)) * 2.4; p.lineTo(x, y + b); if (R.f() < 0.2) { const hh = R.r(3, 10); p.lineTo(x + 1.2, y + b - hh); p.lineTo(x + 2.2, y + b - 0.5); p.lineTo(x + 3.4, y + b - hh * 0.65); p.lineTo(x + 4.4, y + b); } else if (R.f() < 0.05) { p.quadraticCurveTo(x + 3, y + b - 5, x + 6, y + b); } }
  else p.lineTo(x1, y);
  p.lineTo(x1, y + band); for (let x = x1; x > x0; x -= 16) p.quadraticCurveTo(x - 8, y + band + 8, x - 16, y + band); p.closePath();
  for (let x = Math.ceil(x0 / 16) * 16; x < x1; x += 16) circ(p, x - 8, y + band - 4, 1.6);
  if (kind === 'floor') { for (let x = Math.ceil(x0 / 12) * 12; x < x1; x += 12) { rectP(p, x + 2, y + 5, 6, 6); } for (let x = Math.ceil(x0 / 12) * 12; x < x1; x += 12) { p.moveTo(x + 8, y + 18); p.lineTo(x + 11, y + 15); p.lineTo(x + 14, y + 18); p.lineTo(x + 11, y + 21); p.closePath(); } }
  if (kind === 'street') for (let x = Math.ceil(x0 / 26) * 26; x < x1; x += 26) { rectP(p, x + 1, y + 4, 24, 1.4); }
  sil(ctx, p);
};
// rolling hills: top edge near y - h
SCENERY.hills = (ctx, o) => {
  const x0 = o.x0 ?? -2000, x1 = o.x1 ?? 2000, y = o.y ?? 0, hh = o.h ?? 60, s = 'h' + (o.seed ?? 0), p = P();
  p.moveTo(x0, y + 1500); for (let x = x0; x <= x1; x += 8) p.lineTo(x, y - hh * (0.55 + 0.45 * noise1(x / (o.wave ?? 220), s)) - hh * 0.15 * noise1(x / 60, s + 'b')); p.lineTo(x1, y + 1500); p.closePath();
  sil(ctx, p);
  if (o.trees) { const R = RNG('htrees', o.seed ?? 0); for (let x = x0; x < x1; x += R.r(40, 110)) { const ty = y - hh * (0.55 + 0.45 * noise1(x / (o.wave ?? 220), s)) - hh * 0.15 * noise1(x / 60, s + 'b'); SCENERY[R.f() < 0.5 ? 'cypress' : 'olive'](ctx, { x, y: ty + 2, h: R.r(0.4, 0.8) * (o.treeH ?? 70), seed: x }); } }
};
// a cypress: a tall flame shape
SCENERY.cypress = (ctx, o) => {
  const x = o.x ?? 0, y = o.y ?? 0, h = o.h ?? 120, w = h * 0.17, R = RNG('cyp', o.seed ?? x), p = P();
  p.moveTo(x - w * 0.12, y); p.lineTo(x - w * 0.12, y - h * 0.08);
  for (let i = 0; i <= 10; i++) { const k = i / 10, yy = y - h * 0.08 - k * h * 0.92, ww = w * Math.sin(Math.min(1, (1 - k) * 1.25) * Math.PI * 0.62) * (1 + R.r(-0.12, 0.12)); p.lineTo(x - ww, yy); }
  p.lineTo(x, y - h * 1.0);
  for (let i = 10; i >= 0; i--) { const k = i / 10, yy = y - h * 0.08 - k * h * 0.92, ww = w * Math.sin(Math.min(1, (1 - k) * 1.25) * Math.PI * 0.62) * (1 + R.r(-0.12, 0.12)); p.lineTo(x + ww, yy); }
  p.lineTo(x + w * 0.12, y - h * 0.08); p.lineTo(x + w * 0.12, y); p.closePath(); sil(ctx, p);
};
// an olive tree: twisted trunk, round crown with light through the leaves
SCENERY.olive = (ctx, o) => {
  const x = o.x ?? 0, y = o.y ?? 0, h = o.h ?? 90, R = RNG('olive', o.seed ?? x), p = P();
  p.moveTo(x - h * 0.07, y); p.bezierCurveTo(x - h * 0.02, y - h * 0.2, x - h * 0.1, y - h * 0.35, x - h * 0.02, y - h * 0.55); p.lineTo(x + h * 0.04, y - h * 0.55); p.bezierCurveTo(x + h * 0.0, y - h * 0.35, x + h * 0.08, y - h * 0.2, x + h * 0.06, y); p.closePath(); sil(ctx, p);
  const c = P(); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; circ(c, x + Math.cos(a) * h * 0.24 + R.r(-3, 3), y - h * 0.68 + Math.sin(a) * h * 0.15, h * R.r(0.13, 0.18)); } circ(c, x, y - h * 0.68, h * 0.22);
  ctx.save(); ctx.fillStyle = INK; ctx.fill(c, 'nonzero'); ctx.restore();
  const holes = P(); for (let i = 0; i < 9; i++) circ(holes, x + R.r(-0.25, 0.25) * h, y - h * 0.68 + R.r(-0.12, 0.12) * h, h * 0.018); gel(ctx, holes, '#ffe9b8', { a: 0.85, glow: 0.1 });
};
// a palm: curved trunk with rings, jagged fronds
SCENERY.palm = (ctx, o, t) => {
  const x = o.x ?? 0, y = o.y ?? 0, h = o.h ?? 160, lean = o.lean ?? 0.18, R = RNG('palm', o.seed ?? x), sway = noise1((t ?? 0) * 0.4, 'palm' + x) * 0.03;
  const tx = x + h * lean, ty = y - h, p = P(), seg = 14;
  const pt = (k) => [x + (tx - x) * (k * k * 0.6 + k * 0.4), y - h * k];
  for (let i = 0; i <= seg; i++) { const [px, py] = pt(i / seg), r = h * lerp(0.05, 0.03, i / seg); i ? p.lineTo(px - r, py) : p.moveTo(px - r, py); }
  for (let i = seg; i >= 0; i--) { const [px, py] = pt(i / seg), r = h * lerp(0.05, 0.03, i / seg) * (i % 2 ? 1.18 : 1); p.lineTo(px + r, py); }
  p.closePath(); sil(ctx, p);
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.42 + R.r(-0.08, 0.08) + sway * (i - 3.5), L = h * R.r(0.38, 0.5), droop = 0.55, f = P();
    const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 + L * droop * Math.abs(Math.cos(a));
    const mx = tx + Math.cos(a) * L * 0.5, my = ty + Math.sin(a) * L * 0.5 - L * 0.12;
    f.moveTo(tx, ty); f.quadraticCurveTo(mx, my - L * 0.06, ex, ey);
    for (let k = 10; k >= 0; k--) { const u = k / 10, bx = (1 - u) * (1 - u) * tx + 2 * (1 - u) * u * mx + u * u * ex, by = (1 - u) * (1 - u) * ty + 2 * (1 - u) * u * my + u * u * ey, d = L * 0.11 * Math.sin(u * Math.PI) * (k % 2 ? 1.6 : 0.5); f.lineTo(bx + Math.sin(a) * d * 0.2, by + d); }
    f.closePath(); sil(ctx, f);
  }
};
// a flat-roofed house: door and windows cut out (optional lit windows with gel)
SCENERY.house = (ctx, o) => {
  const x = o.x ?? 0, y = o.y ?? 0, w = o.w ?? 70, h = o.h ?? 60, p = P();
  rectP(p, x - w / 2, y - h, w, h); rectP(p, x - w / 2 - 3, y - h - 4, w + 6, 4);
  if (o.parapet !== false) for (let i = 0; i < Math.floor(w / 14); i++) rectP(p, x - w / 2 + 3 + i * 14, y - h - 9, 7, 5);
  const holes = P(); if (o.door !== false) archP(holes, x + (o.doorX ?? -w * 0.18), y, w * 0.2, h * 0.55);
  const nw = Math.max(1, Math.floor(w / 30)); for (let i = 0; i < nw; i++) rectP(holes, x - w / 2 + w * (0.55 + i * 0.25) - 5, y - h * 0.78, 8, 10);
  p.addPath(holes); sil(ctx, p);
  if (o.lit) gel(ctx, holes, o.lit === true ? 'amber' : o.lit, { a: 0.55 });
};
// a temple facade: steps, columns with light between them, a frieze of cut squares, a pediment with a round cut
SCENERY.temple = (ctx, o) => {
  const x = o.x ?? 0, y = o.y ?? 0, w = o.w ?? 180, h = o.h ?? 130, n = o.columns ?? 6, p = P();
  const stepH = h * 0.045; for (let i = 0; i < 3; i++) rectP(p, x - w / 2 - (3 - i) * w * 0.02, y - (i + 1) * stepH, w + (3 - i) * w * 0.04, stepH + 0.3);
  const cy0 = y - 3 * stepH, colH = h * 0.58, cw = w / (n * 1.9), gapW = (w - n * cw) / (n - 1);
  for (let i = 0; i < n; i++) { const cx = x - w / 2 + i * (cw + gapW); rectP(p, cx, cy0 - colH, cw, colH); rectP(p, cx - cw * 0.18, cy0 - colH - cw * 0.3, cw * 1.36, cw * 0.32); rectP(p, cx - cw * 0.1, cy0 - cw * 0.25, cw * 1.2, cw * 0.25); }
  const eTop = cy0 - colH - cw * 0.3 - h * 0.15; rectP(p, x - w / 2 - w * 0.02, eTop, w * 1.04, h * 0.15);
  polyP(p, [[x - w / 2 - w * 0.04, eTop], [x, eTop - h * 0.2], [x + w / 2 + w * 0.04, eTop]]);
  sil(ctx, p);
  const holes = P(); const nm = Math.floor(w / 12); for (let i = 0; i < nm; i++) rectP(holes, x - w / 2 + 3 + i * (w - 6) / nm, eTop + h * 0.07, (w - 6) / nm * 0.45, h * 0.05);
  circ(holes, x, eTop - h * 0.075, h * 0.035); polyP(holes, [[x - w * 0.3, eTop - h * 0.02], [x - w * 0.12, eTop - h * 0.02], [x - w * 0.12, eTop - h * 0.05]]); polyP(holes, [[x + w * 0.3, eTop - h * 0.02], [x + w * 0.12, eTop - h * 0.02], [x + w * 0.12, eTop - h * 0.05]]);
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fill(holes); ctx.restore();
  if (o.gel) gel(ctx, holes, o.gel, { a: 0.7 }); else { ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.restore(); }
};
// a skyline: a seeded row of houses, temples, towers, cypresses and palms between x0 and x1 on the line y
SCENERY.skyline = (ctx, o, t) => {
  const x0 = o.x0 ?? -700, x1 = o.x1 ?? 700, y = o.y ?? 0, s = o.scale ?? 1, R = RNG('sky', o.seed ?? 0);
  let x = x0;
  while (x < x1) {
    const r = R.f();
    if (r < 0.14 && o.temples !== false) { const w = R.r(130, 170) * s; SCENERY.temple(ctx, { x: x + w / 2, y, w, h: w * 0.75, columns: R.i(5, 7) }); x += w + R.r(8, 20) * s; }
    else if (r < 0.26) { SCENERY.cypress(ctx, { x: x + 8 * s, y, h: R.r(90, 140) * s, seed: x }); x += R.r(12, 24) * s; }
    else if (r < 0.34 && o.palms !== false) { SCENERY.palm(ctx, { x: x + 10 * s, y, h: R.r(120, 160) * s, lean: R.r(-0.2, 0.25), seed: x }, t); x += R.r(20, 40) * s; }
    else if (r < 0.4) { const w = R.r(24, 32) * s, hh = R.r(110, 150) * s, p = P(); rectP(p, x, y - hh, w, hh); for (let i = 0; i < 3; i++) rectP(p, x + i * w / 2.5, y - hh - 6 * s, w / 5, 6 * s); archP(p, x + w / 2, y - hh * 0.6, w * 0.3, hh * 0.12); sil(ctx, p); x += w + R.r(4, 12) * s; }
    else { const w = R.r(50, 90) * s, hh = R.r(45, 85) * s; SCENERY.house(ctx, { x: x + w / 2, y, w, h: hh, lit: o.lit }); x += w + R.r(-6, 6) * s; }
  }
};
// interior columns with round arches between them; o.top = the y of the beam (default -260)
SCENERY.colonnade = (ctx, o) => {
  const x0 = o.x0 ?? -700, x1 = o.x1 ?? 700, y = o.y ?? 0, top = o.top ?? -270, gap = o.gap ?? 150, cw = o.cw ?? 18, p = P();
  rectP(p, x0 - 50, top - 400, x1 - x0 + 100, 400);
  for (let cx = Math.floor(x0 / gap) * gap + (o.offset ?? 0); cx <= x1 + gap; cx += gap) {
    rectP(p, cx - cw / 2, top, cw, y - top); rectP(p, cx - cw * 0.75, y - 8, cw * 1.5, 8); rectP(p, cx - cw * 0.72, top + 14, cw * 1.44, 6);
    const ap = P(); ap.moveTo(cx + cw / 2, top); ap.lineTo(cx + gap - cw / 2, top); ap.lineTo(cx + gap - cw / 2, top + 40); ap.arc(cx + gap / 2, top + 40 + (gap - cw) / 2, (gap - cw) / 2, 0, Math.PI, true); ap.closePath(); p.addPath(ap);
  }
  const holes = P(); for (let cx = Math.floor(x0 / 40) * 40; cx < x1; cx += 40) circ(holes, cx + 20, top - 12, 4);
  p.addPath(holes); sil(ctx, p);
};
// a big arch in a wall (a bath house): o.x, o.w (opening), o.h (opening height), o.wall (wall width each side)
SCENERY.arch = (ctx, o) => {
  const x = o.x ?? 0, y = o.y ?? 0, w = o.w ?? 200, h = o.h ?? 230, p = P(), W2 = o.wall ?? 600;
  p.moveTo(x - w / 2 - W2, y); p.lineTo(x - w / 2 - W2, y - h - 500); p.lineTo(x + w / 2 + W2, y - h - 500); p.lineTo(x + w / 2 + W2, y); p.closePath();
  archP(p, x, y, w, h);
  const holes = P(); for (let i = 0; i < 15; i++) { const a = Math.PI + (i / 14) * Math.PI, r = w / 2 + 14; circ(holes, x + Math.cos(a) * r, y - h + w / 2 + Math.sin(a) * r, 3.2); }
  for (let i = 0; i < 6; i++) { rectP(holes, x - w / 2 - 70, y - h * 0.15 - i * 30, 26, 14); rectP(holes, x + w / 2 + 44, y - h * 0.15 - i * 30, 26, 14); }
  p.addPath(holes); sil(ctx, p);
  if (o.gel) gel(ctx, holes, o.gel, { a: 0.55 });
};
// a theatre valance along the top: scalloped cloth with a row of holes and tassels. o.y = bottom of the valance
SCENERY.curtain = (ctx, o, t) => {
  const x0 = o.x0 ?? -900, x1 = o.x1 ?? 900, y = o.y ?? -300, sc = o.scallop ?? 46, p = P();
  p.moveTo(x0, y - 600); p.lineTo(x1, y - 600); p.lineTo(x1, y - sc * 0.6);
  for (let x = x1; x > x0; x -= sc) { p.quadraticCurveTo(x - sc / 2, y + sc * 0.25, x - sc, y - sc * 0.6); }
  p.closePath();
  for (let x = Math.ceil(x0 / sc) * sc; x < x1; x += sc) { circ(p, x - sc / 2, y - sc * 0.5, 3.2); polyP(p, [[x - 4, y - sc * 0.85], [x, y - sc * 0.95], [x + 4, y - sc * 0.85], [x, y - sc * 0.75]]); }
  sil(ctx, p);
  for (let x = Math.ceil(x0 / sc) * sc; x < x1; x += sc) { const sw = noise1((t ?? 0) * 0.5, 'tas' + x) * 1.2, q = P(); q.moveTo(x - 0.5, y - sc * 0.62); q.lineTo(x + sw - 3, y + 8); q.lineTo(x + sw + 3, y + 8); q.lineTo(x + 0.5, y - sc * 0.62); q.closePath(); circ(q, x + sw, y - sc * 0.2, 2.5); sil(ctx, q); }
};
// layered water: n bands of blue gel with black crests; o.y = water line, o.amp, o.speed
SCENERY.waves = (ctx, o, t) => {
  const x0 = o.x0 ?? -1200, x1 = o.x1 ?? 1200, y = o.y ?? 0, amp = o.amp ?? 6, n = o.layers ?? 3;
  for (let L = 0; L < n; L++) {
    const yy = y + L * amp * 3.2, ph = (t ?? 0) * (o.speed ?? 0.6) * (L % 2 ? -1 : 1) + L * 1.7, wl = 70 + L * 18, top = P(), crest = P();
    top.moveTo(x0, yy + 600); for (let x = x0; x <= x1; x += 5) top.lineTo(x, yy + Math.sin(x / wl * Math.PI * 2 + ph) * amp); top.lineTo(x1, yy + 600); top.closePath();
    gel(ctx, top, o.gel || 'water', { a: 0.5 + L * 0.15, glow: 0.08 });
    crest.moveTo(x0, yy + 600);
    for (let x = x0; x <= x1; x += 5) crest.lineTo(x, yy + Math.sin(x / wl * Math.PI * 2 + ph) * amp + amp * 0.55);
    for (let x = x1; x >= x0; x -= 5) crest.lineTo(x, yy + Math.sin(x / wl * Math.PI * 2 + ph) * amp + amp * 0.95);
    crest.closePath(); sil(ctx, crest, { alpha: 0.85 });
  }
};
// the sun: a cut disc of hot light with a ring of black rays (o.x, o.y, o.r, o.gel); the moon: a pale crescent (o.phase)
SCENERY.sun = (ctx, o, t) => {
  const x = o.x ?? 0, y = o.y ?? -250, r = o.r ?? 26, rot = (t ?? 0) * 0.03;
  core.glow(ctx, x, y, r * 3.2, '#fff2c0', 0.35);
  const d = P(); circ(d, x, y, r); gel(ctx, d, o.gel || '#fff0b8', { a: 0.95, glow: 0.3 });
  const ring = P(); ring.arc(x, y, r * 1.12, 0, Math.PI * 2); ring.arc(x, y, r, 0, Math.PI * 2, true);
  for (let i = 0; i < 14; i++) { const a = rot + (i / 14) * Math.PI * 2, a1 = a - 0.09, a2 = a + 0.09, L = r * (i % 2 ? 1.55 : 1.8); ring.moveTo(x + Math.cos(a1) * r * 1.18, y + Math.sin(a1) * r * 1.18); ring.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ring.lineTo(x + Math.cos(a2) * r * 1.18, y + Math.sin(a2) * r * 1.18); ring.closePath(); }
  ctx.save(); ctx.fillStyle = INK; ctx.fill(ring, 'nonzero'); ctx.restore();
};
SCENERY.moon = (ctx, o) => {
  const x = o.x ?? 0, y = o.y ?? -250, r = o.r ?? 22;
  core.glow(ctx, x, y, r * 3, '#dfe6ff', 0.3);
  const m = P(); m.arc(x, y, r, 0, Math.PI * 2); m.arc(x + r * (o.phase ?? 0.45), y - r * 0.15, r * 0.92, 0, Math.PI * 2, true);
  gel(ctx, m, '#f6f4ff', { a: 0.95, rule: 'evenodd', glow: 0.25 });
  if (o.stars !== false) { const R = RNG('stars', o.seed ?? 0), s = P(); for (let i = 0; i < (o.stars ?? 12); i++) { const sx = x + R.r(-1, 1) * (o.spread ?? 300), sy = y + R.r(-0.8, 1.2) * 90, k = R.r(1.2, 2.4); s.moveTo(sx - k * 2, sy); s.lineTo(sx, sy - k * 0.35); s.lineTo(sx + k * 2, sy); s.lineTo(sx, sy + k * 0.35); s.closePath(); s.moveTo(sx, sy - k * 2); s.lineTo(sx + k * 0.35, sy); s.lineTo(sx, sy + k * 2); s.lineTo(sx - k * 0.35, sy); s.closePath(); } gel(ctx, s, '#fffbe8', { a: 0.9, glow: 0.4 }); }
};
// soft cut-paper clouds (draw them in a far layer)
SCENERY.clouds = (ctx, o, t) => {
  const R = RNG('clouds', o.seed ?? 0), n = o.n ?? 4, x0 = o.x0 ?? -600, x1 = o.x1 ?? 600, y = o.y ?? -260;
  for (let i = 0; i < n; i++) { const cx = lerp(x0, x1, (i + 0.5) / n) + R.r(-40, 40) + (t ?? 0) * (o.drift ?? 2), cy = y + R.r(-30, 30), w = R.r(60, 110), p = P(); p.moveTo(cx - w / 2, cy); for (let k = 0; k < 5; k++) { const bx = cx - w / 2 + (k + 0.5) * w / 5; p.arc(bx, cy - 2, w * R.r(0.1, 0.17), Math.PI, 0); } p.lineTo(cx + w / 2, cy); p.closePath(); sil(ctx, p); }
};
// a wall shelf of a workshop: a plank on brackets with jars, a jug, tongs and a hammer
SCENERY.shelf = (ctx, o) => {
  const x = o.x ?? 0, y = o.y ?? -150, w = o.w ?? 120, p = P();
  rectP(p, x - w / 2, y, w, 4); polyP(p, [[x - w * 0.4, y + 4], [x - w * 0.4 + 3, y + 4], [x - w * 0.4 + 3, y + 16]]); polyP(p, [[x + w * 0.4, y + 4], [x + w * 0.4 - 3, y + 4], [x + w * 0.4 - 3, y + 16]]);
  // jars
  for (const [dx, hh] of [[-0.38, 22], [-0.24, 16], [0.3, 26]]) { const jx = x + dx * w; p.moveTo(jx - 3, y); p.bezierCurveTo(jx - 10, y - hh * 0.3, jx - 8, y - hh * 0.8, jx - 3, y - hh * 0.85); p.lineTo(jx - 3.5, y - hh); p.lineTo(jx + 3.5, y - hh); p.lineTo(jx + 3, y - hh * 0.85); p.bezierCurveTo(jx + 8, y - hh * 0.8, jx + 10, y - hh * 0.3, jx + 3, y); p.closePath(); circ(p, jx, y - hh * 0.45, 2); }
  // tongs and a hammer hanging under the shelf
  p.moveTo(x - 6, y + 4); p.lineTo(x - 10, y + 34); p.lineTo(x - 8, y + 34); p.lineTo(x - 4, y + 6); p.closePath(); p.moveTo(x - 2, y + 4); p.lineTo(x + 2, y + 34); p.lineTo(x + 4, y + 34); p.lineTo(x, y + 4); p.closePath();
  rectP(p, x + 14, y + 4, 2, 26); rectP(p, x + 9, y + 26, 12, 6);
  sil(ctx, p);
};
// a hanging oil lamp with a gel flame (flickers gently)
SCENERY.lamp = (ctx, o, t) => {
  const x = o.x ?? 0, y = o.y ?? -200, s = o.s ?? 1, T = (t ?? 0) + (o.seed ?? 0), p = P();
  rectP(p, x - 0.4 * s, y - 400, 0.8 * s, 400 - 8 * s);
  p.moveTo(x - 14 * s, y); p.bezierCurveTo(x - 12 * s, y + 7 * s, x + 8 * s, y + 7 * s, x + 12 * s, y - 1 * s); p.lineTo(x + 18 * s, y - 4 * s); p.lineTo(x + 16 * s, y - 1 * s); p.bezierCurveTo(x + 10 * s, y - 6 * s, x - 6 * s, y - 6 * s, x - 14 * s, y); p.closePath();
  sil(ctx, p); flame(ctx, x + 17 * s, y - 4 * s, 3.2 * s, 9 * s, T, 'lamp' + x);
};
// a gel flame (fire on an altar, a lamp, a forge), (x, y) = base
export function flame(ctx, x, y, w, h, t, seed = 0) {
  const f = 1 + 0.12 * noise1(t * 5, seed) + 0.05 * noise1(t * 13, seed + 'b'), sway = noise1(t * 2.6, seed + 'w') * w * 0.35, H = h * f;
  core.glow(ctx, x, y - H * 0.4, H * 2.6, '#ffb050', 0.32);
  const p = P(); p.moveTo(x + sway, y - H); p.bezierCurveTo(x + w * 0.7, y - H * 0.45, x + w * 0.65, y, x, y); p.bezierCurveTo(x - w * 0.65, y, x - w * 0.7, y - H * 0.45, x + sway, y - H); p.closePath();
  gel(ctx, p, '#ff7a14', { a: 0.95, glow: 0.3 });
  const q = P(); q.moveTo(x + sway * 0.5, y - H * 0.62); q.bezierCurveTo(x + w * 0.35, y - H * 0.3, x + w * 0.3, y, x, y); q.bezierCurveTo(x - w * 0.3, y, x - w * 0.35, y - H * 0.3, x + sway * 0.5, y - H * 0.62); q.closePath();
  gel(ctx, q, '#fff0b0', { a: 0.9, glow: 0.3 });
}
// a brazier on a tripod with flames
SCENERY.brazier = (ctx, o, t) => {
  const x = o.x ?? 0, y = o.y ?? 0, s = o.s ?? 1, p = P();
  p.moveTo(x - 4 * s, y - 40 * s); p.lineTo(x - 14 * s, y); p.lineTo(x - 11 * s, y); p.lineTo(x - 1 * s, y - 38 * s); p.closePath();
  p.moveTo(x + 4 * s, y - 40 * s); p.lineTo(x + 14 * s, y); p.lineTo(x + 11 * s, y); p.lineTo(x + 1 * s, y - 38 * s); p.closePath();
  p.moveTo(x - 16 * s, y - 50 * s); p.lineTo(x + 16 * s, y - 50 * s); p.bezierCurveTo(x + 14 * s, y - 38 * s, x - 14 * s, y - 38 * s, x - 16 * s, y - 50 * s); p.closePath();
  sil(ctx, p); for (const dx of [-7, 0, 7]) flame(ctx, x + dx * s, y - 50 * s, 6 * s, (dx ? 14 : 20) * s, (t ?? 0) + dx, 'br' + x + dx);
};
// hanging vines along the top edge
SCENERY.vines = (ctx, o, t) => {
  const x0 = o.x0 ?? -600, x1 = o.x1 ?? 600, y = o.y ?? -300, R = RNG('vine', o.seed ?? 0), p = P();
  p.moveTo(x0, y - 300); p.lineTo(x1, y - 300); p.lineTo(x1, y); for (let x = x1; x > x0; x -= 8) p.lineTo(x, y + noise1(x / 40, 'v') * 4); p.closePath();
  for (let x = x0; x < x1; x += R.r(20, 50)) { const L = R.r(20, 70), sw = noise1((t ?? 0) * 0.5, 'vs' + x) * 2; p.moveTo(x, y); p.lineTo(x + sw, y + L); p.lineTo(x + sw + 1, y + L); p.lineTo(x + 1, y); p.closePath(); for (let k = 8; k < L; k += 9) { const lx = x + sw * k / L, side = (k / 9) % 2 ? 1 : -1; ell(p, lx + side * 4, y + k, 4, 2, side * 0.5); } }
  sil(ctx, p);
};

// ---------- ready-made stages: S.set(name, o) ----------
// Each lays the screen (o.gel, o.frame) and a few scenery layers; add puppets and props on top. Returns nothing.
export const SETS = {
  // outdoors: far hills, a soft skyline with temples and palms, a street floor. o.sun / o.moon: { x, y, r }
  city(S, o = {}) {
    S.screen({ gel: o.gel || 'amber', frame: o.frame, hot: o.hot });
    if (o.sun) S.scenery('sun', { ...o.sun, far: 0.25 }); if (o.moon) S.scenery('moon', { ...o.moon, far: 0.2 });
    if (o.clouds !== false) S.scenery('clouds', { y: o.cloudY ?? -330, n: 5, x0: -700, x1: 700, far: 0.85, seed: o.seed });
    S.scenery('hills', { y: -18, h: 80, far: 0.9, seed: o.seed, trees: true, treeH: 60 });
    S.scenery('skyline', { y: 0, scale: o.scale ?? 0.85, far: o.far ?? 0.55, seed: o.seed ?? 1, x0: -800, x1: 800, lit: o.lit });
    S.scenery('ground', { kind: o.ground || 'street', seed: o.seed });
  },
  // a goldsmith's workshop: shelf of jars and tools, a hanging lamp, a floor with a mosaic band
  workshop(S, o = {}) {
    S.screen({ gel: o.gel || 'amber', frame: o.frame, hot: o.hot });
    S.scenery('colonnade', { top: -300, gap: 260, cw: 22, far: 0.8, x0: -900, x1: 900, offset: 60 });
    S.scenery('shelf', { x: o.shelfX ?? -95, y: -170, w: 130, far: 0.35 });
    if (o.lamp !== false) S.scenery('lamp', { x: o.lampX ?? 40, y: -235, s: 1.3, far: 0.15 });
    S.scenery('ground', { kind: 'floor' });
  },
  // a palace hall: columns with arches far back, a valance at the top
  palace(S, o = {}) {
    S.screen({ gel: o.gel || 'amber', frame: o.frame, hot: o.hot });
    S.scenery('colonnade', { top: o.top ?? -285, gap: 170, cw: 20, far: 0.55, x0: -900, x1: 900, offset: o.offset ?? 0 });
    if (o.curtain !== false) S.scenery('curtain', { y: o.curtainY ?? -255, x0: -900, x1: 900, z: 60 });
    S.scenery('ground', { kind: 'floor' });
  },
  // a temple front with an altar fire
  temple(S, o = {}) {
    S.screen({ gel: o.gel || 'dusk', frame: o.frame, hot: o.hot });
    S.scenery('hills', { y: -10, h: 60, far: 0.9, seed: 3 });
    S.scenery('temple', { x: o.templeX ?? 0, y: 0, w: o.w ?? 300, h: o.h ?? 230, columns: 6, far: o.far ?? 0.4 });
    S.scenery('ground', { kind: 'street' });
  },
  // a bath house: a big arch, vines, a sea-teal gel
  bath(S, o = {}) {
    S.screen({ gel: o.gel || 'sea', frame: o.frame, hot: o.hot });
    S.scenery('arch', { x: o.archX ?? 0, w: o.archW ?? 260, h: o.archH ?? 300, far: 0.45, gel: 'teal' });
    if (o.vines !== false) S.scenery('vines', { y: o.vineY ?? -300, x0: -900, x1: 900, far: 0.1, z: 60 });
    S.scenery('ground', { kind: 'floor' });
  },
  // a writer's study: a lamp, a shelf, a curtain
  study(S, o = {}) {
    S.screen({ gel: o.gel || 'amber', frame: o.frame, hot: o.hot });
    S.scenery('shelf', { x: o.shelfX ?? 90, y: -175, w: 120, far: 0.4 });
    S.scenery('curtain', { y: -270, x0: -900, x1: 900, z: 60 });
    S.scenery('ground', { kind: 'floor' });
  },
  // a street of houses near the camera
  street(S, o = {}) {
    S.screen({ gel: o.gel || 'dusk', frame: o.frame, hot: o.hot });
    S.scenery('hills', { y: -20, h: 70, far: 0.92, seed: 5 });
    S.scenery('skyline', { y: 0, scale: 1.0, far: 0.35, seed: o.seed ?? 7, x0: -1600, x1: 1600, temples: o.temples, lit: o.lit ?? 'amber' });
    S.scenery('ground', { kind: 'street' });
  },
};

// shadow-puppet puppets: flat jet-black jointed silhouettes on rods. Profile heads (nose, lips, chin, beard) with a cut
// eye, pinned joints (neck, shoulders, elbows, hips, knees) shown as small rivets, cut-out patterns in the clothes, coloured
// gel inserts (a gold crown, a red cloak band), and thin control rods from the hands and the back that run down out of
// frame and wobble a little. A puppet pulled away from the screen (away: 0..1) is bigger, softer and greyer.
// Local space: feet at (0, 0), facing right (+x), about 170 units tall. Angles in degrees: 0 = hanging straight down,
// +90 = pointing forward, 180 = straight up, -90 = backward. Every motion is a pure function of the shot time t.
import * as core from './core.js';
import { INK, gel, rivet, P, circ, ell, polyP } from './screen.js';
import { PROPS } from './props.js';
const { RNG, clamp, lerp, noise1, EASE, DEG } = core;

const cut = (ctx, p) => { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(p); ctx.restore(); };
const fillB = (ctx, p) => { ctx.fillStyle = INK; ctx.fill(p); };
const dirOf = (a) => [Math.sin(a * DEG), Math.cos(a * DEG)];
const rot = (pt, a) => { const c = Math.cos(a * DEG), s = Math.sin(a * DEG); return [pt[0] * c - pt[1] * s, pt[0] * s + pt[1] * c]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

// ---------- poses (sF/eF front shoulder + elbow, sB/eB back arm, hF/kF front hip + knee, hB/kB back leg, lean, nod,
// hipY = height of the hip pin, plant = keep the lowest foot on the floor, hand kinds: open | point | fist) ----------
export const POSES = {
  idle: { sF: 8, eF: 16, sB: -7, eB: 12, hF: 4, kF: -2, hB: -4, kB: -1, lean: 0, nod: 0, handF: 'open', handB: 'open' },
  stand: { sF: 3, eF: 6, sB: -3, eB: 6, hF: 2, kF: 0, hB: -2, kB: 0, lean: 0, nod: 0, handF: 'open', handB: 'open' },
  point: { sF: 84, eF: 4, sB: -8, eB: 14, hF: 5, kF: -2, hB: -5, kB: -1, lean: -2, nod: -3, handF: 'point', handB: 'open' },
  raise: { sF: 152, eF: 12, sB: 142, eB: 18, hF: 4, kF: 0, hB: -4, kB: 0, lean: -6, nod: -10, handF: 'open', handB: 'open', mouth: 1 },
  hold: { sF: 26, eF: 80, sB: 16, eB: 84, hF: 4, kF: 0, hB: -4, kB: 0, lean: 2, nod: 5, handF: 'fist', handB: 'fist' },
  holdup: { sF: 108, eF: 42, sB: 10, eB: 30, hF: 4, kF: 0, hB: -4, kB: 0, lean: -4, nod: -10, handF: 'fist', handB: 'open' },
  offer: { sF: 58, eF: 26, sB: 44, eB: 30, hF: 4, kF: 0, hB: -4, kB: 0, lean: 4, nod: 4, handF: 'open', handB: 'open' },
  lower: { sF: 54, eF: 6, sB: 8, eB: 24, hF: 4, kF: 0, hB: -6, kB: -2, lean: 16, nod: 18, handF: 'fist', handB: 'open' },
  bow: { sF: 36, eF: 18, sB: 26, eB: 20, hF: 2, kF: 0, hB: -2, kB: 0, lean: 30, nod: 18, handF: 'open', handB: 'open' },
  sit: { sF: 34, eF: 46, sB: 14, eB: 40, hF: 86, kF: -86, hB: 82, kB: -84, lean: -4, nod: 0, hipY: -50, plant: false, handF: 'open', handB: 'open' },
  sitpoint: { sF: 80, eF: 6, sB: 14, eB: 40, hF: 86, kF: -86, hB: 82, kB: -84, lean: -6, nod: -4, hipY: -50, plant: false, handF: 'point', handB: 'open' },
  step: { sF: 60, eF: 12, sB: -42, eB: 24, hF: 64, kF: -78, hB: -6, kB: 2, lean: 6, nod: 10, handF: 'open', handB: 'open' },
  whisper: { sF: 64, eF: 112, sB: -4, eB: 12, hF: 4, kF: 0, hB: -4, kB: 0, lean: 12, nod: 6, handF: 'open', handB: 'open' },
  listen: { sF: 6, eF: 14, sB: 4, eB: 12, hF: 3, kF: 0, hB: -3, kB: 0, lean: -4, nod: -5, handF: 'open', handB: 'open' },
  think: { sF: 30, eF: 128, sB: 26, eB: 78, hF: 3, kF: 0, hB: -3, kB: 0, lean: 2, nod: 4, handF: 'fist', handB: 'fist' },
  shrug: { sF: 40, eF: 70, sB: 40, eB: 70, hF: 3, kF: 0, hB: -3, kB: 0, lean: -3, nod: -2, handF: 'open', handB: 'open' },
  peer: { sF: 30, eF: 60, sB: -10, eB: 30, hF: 4, kF: -4, hB: -8, kB: -6, lean: 22, nod: 22, handF: 'open', handB: 'open' },
  bathe: { sF: 70, eF: 30, sB: 60, eB: 40, hF: 20, kF: -10, hB: 10, kB: -10, lean: -6, nod: -4, plant: false, handF: 'open', handB: 'open' },
};
// a walk / run cycle (phase ph in radians) laid over the pose
function gait(ph, run) {
  const s = Math.sin(ph), A = run ? 40 : 24;
  return { hF: A * s, hB: -A * s, kF: -(run ? 78 : 36) * clamp(-Math.sin(ph + 1.0)) - 3, kB: -(run ? 78 : 36) * clamp(Math.sin(ph + 1.0)) - 3,
    sF: (run ? 34 : 4) - (run ? 52 : 22) * s, eF: run ? 88 : 20, sB: (run ? 34 : 4) + (run ? 52 : 22) * s, eB: run ? 88 : 20, lean: run ? 16 : 3, plant: true };
}
const NUM = ['sF', 'eF', 'sB', 'eB', 'hF', 'kF', 'hB', 'kB', 'lean', 'nod', 'hipY', 'mouth'];
const DEF = { hipY: -86, mouth: 0, plant: true };
const lerpPose = (a, b, k) => { const o = { ...a }; for (const n of NUM) o[n] = lerp(a[n] ?? DEF[n], b[n] ?? DEF[n], k); if (k > 0.5) { o.handF = b.handF; o.handB = b.handB; o.plant = b.plant ?? true; } return o; };

// ---------- costumes ----------
export const ROLES = {
  king: { garment: 'robe', sleeves: 'long', head: 'crown', beard: 'curly', hair: 'long', cloak: true, pattern: 'royal', height: 1.05, sceptre: true },
  scholar: { garment: 'himation', sleeves: 'short', head: 'curls', beard: 'pointed', pattern: 'drape' },
  goldsmith: { garment: 'tunic', sleeves: 'short', head: 'cap', beard: 'none', apron: true, pattern: 'hem' },
  servant: { garment: 'tunic', sleeves: 'short', head: 'band', beard: 'none', pattern: 'stripe', height: 0.95 },
  guard: { garment: 'tunic', sleeves: 'short', head: 'helmet', beard: 'short', pattern: 'armour', spear: true },
  writer: { garment: 'toga', sleeves: 'long', head: 'short', beard: 'none', pattern: 'toga' },
  woman: { garment: 'robe', sleeves: 'short', head: 'bun', beard: 'none', pattern: 'hem', fem: true, height: 0.94 },
  citizen: { garment: 'tunic', sleeves: 'short', head: 'short', beard: 'short', pattern: 'hem' },
  bather: { garment: 'none', sleeves: 'none', head: 'curls', beard: 'pointed' },
};

// ---------- body part paths (U frame: origin at the hip pin, facing right) ----------
function torsoPath(fem) {
  const p = P(), cf = fem ? 1.05 : 1;
  p.moveTo(3, -53); p.bezierCurveTo(9, -51, 13 * cf, -46, 13.5 * cf, -38); p.bezierCurveTo(14 * cf, -30, 11, -20, 10.5, -12); p.bezierCurveTo(11, -6, 10, 0, 8, 4);
  p.lineTo(-8, 4); p.bezierCurveTo(-11, -4, -10, -12, -11, -20); p.bezierCurveTo(-12.5, -30, -12.5, -41, -9.5, -47); p.bezierCurveTo(-7.5, -51, -4, -53.5, -1, -54); p.closePath();
  return p;
}
// head relative to the neck pin. m = mouth open 0..1
function headPath(m = 0, fem = false) {
  const p = P(), d = m * 2.6, n = fem ? 0.75 : 1;
  p.moveTo(-6, 1); p.bezierCurveTo(-9, -4, -12, -11, -11.5, -17); p.bezierCurveTo(-11, -25, -4, -30, 2, -29.5); p.bezierCurveTo(7.5, -29, 10.5, -25, 10.8, -20.5);
  p.lineTo(11.4, -18.4); p.lineTo(10.6, -17.2); p.lineTo(10.6 + 4.8 * n, -12.6 + (1 - n) * 0.8); p.lineTo(11.6, -11.4); p.lineTo(12.3, -10.2);
  p.lineTo(11.1 - m * 2.2, -9.4 + d * 0.3); p.lineTo(11.9 - m * 0.6, -8.4 + d); p.bezierCurveTo(11.7 - m * 0.6, -6.6 + d, 11.4 - m * 0.5, -4.8 + d, 9.6 - m * 0.4, -4.2 + d * 0.8);
  p.bezierCurveTo(7.6, -3.6 + d * 0.5, 5.6, -2.8, 4.6, 1); p.closePath();
  return p;
}
const eyeHole = (p, fem) => ell(p, 6.3, -17.3, fem ? 2.0 : 1.9, fem ? 1.05 : 0.95, -0.12);
function hairPaths(kind, fem) { // -> { solid: Path2D, holes: Path2D, gels: [[Path2D, colour]], top }
  const s = P(), h = P(), g = []; let top = -30;
  const curlsArc = (r0, a0, a1, step, rr) => { for (let a = a0; a >= a1; a -= step) circ(s, 0.5 + Math.cos(a * DEG) * r0, -16.5 + Math.sin(a * DEG) * r0, rr); };
  if (kind === 'curls') { curlsArc(11.6, -56, -224, 16, 2.5); curlsArc(9.2, -80, -200, 24, 2.2); top = -31.5; }
  else if (kind === 'short') { s.moveTo(10.6, -22); s.bezierCurveTo(10, -30, 2, -33, -4, -31.5); s.bezierCurveTo(-11, -30, -14, -22, -12.6, -12); s.lineTo(-9.5, -10); s.bezierCurveTo(-10, -17, -7, -22, -2, -24); s.bezierCurveTo(3, -25, 7, -22, 10.6, -22); s.closePath(); top = -32; }
  else if (kind === 'band') { s.moveTo(10.6, -21.5); s.bezierCurveTo(9.5, -31, 1, -33.5, -5, -32); s.bezierCurveTo(-12, -30, -14.5, -21, -13, -11); s.lineTo(-9.5, -9); s.bezierCurveTo(-10, -18, -6, -22.5, -1, -23.5); s.bezierCurveTo(4, -24, 8, -22.5, 10.6, -21.5); s.closePath(); polyP(h, [[-11, -24], [9, -26.4], [9.2, -24.8], [-10.8, -22.2]]); top = -33; }
  else if (kind === 'cap') { s.moveTo(-12.5, -17); s.bezierCurveTo(-12, -28, -7, -38, 0, -44); s.bezierCurveTo(5, -38, 10, -30, 12, -21.5); s.lineTo(12.2, -19.6); s.lineTo(-12.8, -15.2); s.closePath(); for (let i = 0; i < 6; i++) circ(h, -9.5 + i * 3.9, -18.6 - i * 0.55, 0.85); polyP(h, [[-6, -26], [5, -28], [5.3, -27], [-5.8, -25]]); top = -44; }
  else if (kind === 'crown') {
    s.moveTo(-12, -11); s.bezierCurveTo(-14.5, -6, -14, 2, -10, 6); s.lineTo(-6.5, 4); s.bezierCurveTo(-9, -2, -9, -8, -7, -13); s.closePath(); // long hair at the back
    curlsArc(12.2, -70, -170, 25, 2.8);
    const band = [[-11.5, -21.5], [10.4, -25], [11, -30.5], [-11.5, -27.5]]; polyP(s, band);
    const pts = [-10, -5, 0, 5, 9.6]; pts.forEach((px, i) => { const by = -27.6 - (px + 11) * 0.12, ph = i === 2 ? 13 : 10; polyP(s, [[px - 2.6, by + 0.6], [px, by - ph], [px + 2.6, by - 0.2]]); });
    const gl = P(); polyP(gl, [[-10, -23], [9, -26.2], [9.4, -28.6], [-10, -25.6]]); pts.forEach((px, i) => { const by = -27.6 - (px + 11) * 0.12, ph = i === 2 ? 13 : 10; polyP(gl, [[px - 1.3, by - 0.8], [px, by - ph * 0.68], [px + 1.3, by - 1.0]]); });
    g.push([gl, 'gold']); top = -42;
  }
  else if (kind === 'helmet') {
    s.moveTo(11.6, -19.5); s.bezierCurveTo(12, -27, 6, -32.5, -1, -32.5); s.bezierCurveTo(-9, -32.5, -14, -26, -14, -17); s.lineTo(-14.5, -6); s.lineTo(-9.5, -7); s.lineTo(-8.5, -13); s.lineTo(1.5, -13); s.lineTo(2.5, -6.5); s.lineTo(6.5, -6); s.lineTo(7, -15); s.lineTo(11.6, -19.5); s.closePath();
    s.moveTo(7, -31); s.bezierCurveTo(5, -45, -14, -47, -21, -33); s.lineTo(-19, -31); s.bezierCurveTo(-13, -40, 0, -40, 3.5, -30.5); s.closePath();
    for (let i = 0; i < 7; i++) { const a = (-40 - i * 20) * DEG, cx = -6 + Math.cos(a) * 11.5, cy = -32 + Math.sin(a) * 9.5; ell(h, cx, cy, 0.55, 2.4, a + Math.PI / 2); }
    circ(h, -3, -24, 1.4); g.push([(() => { const q = P(); circ(q, -3, -24, 1.4); return q; })(), 'amber']); top = -47;
  }
  else if (kind === 'bun') { s.moveTo(10.4, -22); s.bezierCurveTo(9, -31, 1, -33, -5, -31.6); s.bezierCurveTo(-11, -30, -13.5, -23, -12.5, -14); s.lineTo(-9, -12); s.bezierCurveTo(-9, -19, -5, -23, 0, -24); s.bezierCurveTo(4, -24.5, 8, -23, 10.4, -22); s.closePath(); circ(s, -13.5, -25, 5.4); polyP(h, [[-16, -26], [-11, -24.5], [-11.2, -23.5], [-16.2, -25]]); top = -33; }
  return { solid: s, holes: h, gels: g, top };
}
function beardPath(kind, m = 0) {
  const p = P(), h = P(), d = m * 2.6;
  if (kind === 'pointed') { p.moveTo(11.2, -11.4); p.lineTo(13.6, -10.2); p.lineTo(13.2, -8.6); p.lineTo(12.6, -7.4 + d); p.bezierCurveTo(13, -3 + d, 12, 1 + d, 9.4, 6.2 + d); p.lineTo(8.6, 4.2 + d); p.bezierCurveTo(6.5, 3.5 + d, 3, 1, 0.5, -2); p.bezierCurveTo(-1.5, -5, -2.5, -8, -2, -11.5); p.lineTo(3, -9); p.closePath(); h.moveTo(9, -4 + d); h.bezierCurveTo(10, -1 + d, 9.4, 1 + d, 8.6, 3 + d); h.lineTo(8.1, 2.8 + d); h.bezierCurveTo(8.8, 1 + d, 9.3, -1 + d, 8.4, -3.8 + d); h.closePath(); h.moveTo(5, -4 + d * 0.6); h.bezierCurveTo(5.5, -1, 5, 0.5, 4.2, 1.8); h.lineTo(3.8, 1.5); h.bezierCurveTo(4.4, 0.3, 4.8, -1, 4.4, -3.8 + d * 0.6); h.closePath(); }
  else if (kind === 'curly') { p.moveTo(11.4, -11.2); p.lineTo(13.4, -10); p.lineTo(12.8, -7.6 + d); for (const [x, y] of [[12.6, -5], [11.6, -1.5], [9, 1.5], [5.6, 2.6], [2, 1], [-0.8, -2.5], [-2, -6.5]]) circ(p, x, y + d * 0.7, 2.9); p.moveTo(-2, -11); p.lineTo(4, -9); p.lineTo(12, -7); p.lineTo(10, 0); p.lineTo(1, -1); p.closePath(); }
  else if (kind === 'short') { p.moveTo(11.6, -11); p.lineTo(13, -10); p.lineTo(12.6, -8 + d); p.bezierCurveTo(12.6, -5 + d, 11.6, -2 + d, 8.6, 0.6 + d); p.bezierCurveTo(5, 1.6, 1, 0, -1.5, -4); p.bezierCurveTo(-2.4, -7, -2.2, -9, -2, -11); p.lineTo(4, -9.5); p.closePath(); }
  return { solid: p, holes: h };
}
// a hand in its wrist frame (x along the forearm)
function handPath(kind) {
  const p = P();
  if (kind === 'point') { ell(p, 3.8, 0.4, 3.7, 2.9); p.addPath(core.capsule(5.5, -0.3, 12.6, -0.5, 1.15, 0.95).p); ell(p, 3.4, -2.6, 2.7, 1.15, -0.7); }
  else if (kind === 'fist') { circ(p, 4.1, 0.4, 3.5); ell(p, 3.4, -2.9, 2.5, 1.1, -0.4); }
  else { ell(p, 4.6, 0.3, 4.8, 2.8); ell(p, 8.6, 0.5, 2.9, 2.2); ell(p, 3.4, -2.6, 2.8, 1.15, -0.7); }
  return p;
}

// ---------- the puppet ----------
export function makePuppet(S, o = {}) {
  const role = ROLES[o.role || 'citizen'] || ROLES.citizen, C = { ...role, ...(o.costume || {}) };
  const seed = o.seed ?? o.name ?? o.role ?? 'p';
  const a = { isActor: true, pov: false, o, seed, name: o.name || o.role || 'puppet', x: o.x ?? 0, y: o.y ?? 0, scale: (o.scale ?? 1) * (C.height ?? 1), depth: o.depth ?? 1, hidden: false, alpha: 1, items: [] };
  const face0 = o.facing === 'left' || o.facing === -1 ? -1 : 1;
  const keys = [], moves = [], acts = [], turns = [], aways = [];
  const tt = (v, d = 0) => S.tt(v, d);
  a.pose = (name, at = 0, blend = 0.35, opts = {}) => { keys.push({ t: tt(at), name, blend, opts }); keys.sort((p, q) => p.t - q.t); return a; };
  a.move = (m) => { moves.push({ from: m.from, to: m.to, t0: tt(m.t0, 0), t1: tt(m.t1, S.dur), ease: m.ease || 'inOut', gait: m.gait ?? 'walk', stride: m.stride }); return a; };
  a.walk = (to, t0 = 0, t1, o2 = {}) => a.move({ to: Array.isArray(to) ? to : [to, null], t0, t1, gait: 'walk', ...o2 });
  a.run = (to, t0 = 0, t1, o2 = {}) => a.move({ to: Array.isArray(to) ? to : [to, null], t0, t1, gait: 'run', ...o2 });
  a.act = (name, t0 = 0, t1, o2 = {}) => { acts.push({ name, t0: tt(t0), t1: tt(t1, S.dur), speed: o2.speed ?? 1 }); return a; }; // 'walk' | 'run' in place
  a.turn = (at, dur = 0.32) => { turns.push({ t: tt(at), dur }); turns.sort((p, q) => p.t - q.t); return a; };
  a.away = (v, at = 0, dur = 0.6) => { aways.push({ t: tt(at), v, dur }); return a; };
  a.hold = (item, h = {}) => { const it = { name: h.name || (typeof item === 'string' ? item : 'item'), item, hand: h.hand === 'both' ? 'both' : h.hand === 'B' || h.hand === 'L' ? 'L' : 'R', grip: 'wrap', t0: tt(h.at, 0), t1: tt(h.until, S.dur + 1), dx: h.dx ?? 0, dy: h.dy ?? 0, rot: h.rot ?? 0, scale: h.scale ?? 1, opts: h.opts || h, crop: !!h.crop, hidden: false, behind: !!h.behind }; a.items.push(it); return it; };
  if (o.pose) keys.unshift({ t: -1, name: o.pose, blend: 0.001, opts: {} });
  if (C.spear && o.spear !== false) a.hold('spear', { hand: 'B', name: 'spear', dy: 0 });
  // state at time t: position, facing (with the edge-on squash of a turn), pose angles
  function stateAt(t) {
    let base = { ...POSES.idle, ...DEF };
    for (const k of keys) { if (t < k.t) break; const tgt = { ...DEF, ...(POSES[k.name] || POSES.idle), ...k.opts }; base = lerpPose(base, tgt, k.blend <= 0.002 ? 1 : EASE.inOut((t - k.t) / k.blend)); }
    let x = a.x, y = a.y, g = null, gw = 0;
    let px = a.x, py = a.y;
    for (const m of moves) {
      const fx = m.from ? m.from[0] : px, fy = m.from && m.from[1] != null ? m.from[1] : py, tx = m.to[0] ?? fx, ty = m.to[1] ?? fy;
      if (t >= m.t0) { const k = (EASE[m.ease] || EASE.inOut)((t - m.t0) / Math.max(1e-3, m.t1 - m.t0)); x = lerp(fx, tx, k); y = lerp(fy, ty, k); }
      else { x = fx; y = fy; }
      if (m.gait && m.gait !== 'glide' && t > m.t0 - 0.2 && t < m.t1 + 0.2) { const run = m.gait === 'run', dist = Math.abs(x - fx) + Math.abs(y - fy); g = gait(dist / (m.stride ?? (run ? 120 : 78)) * Math.PI * 2, run); gw = clamp(Math.min((t - m.t0 + 0.2) / 0.25, (m.t1 + 0.2 - t) / 0.25)); }
      px = tx; py = ty; if (t < m.t1) break;
    }
    for (const ac of acts) if (t > ac.t0 - 0.15 && t < ac.t1 + 0.15) { const run = ac.name === 'run'; g = gait((t - ac.t0) * (run ? 2.6 : 1.7) * Math.PI * 2 * ac.speed, run); gw = clamp(Math.min((t - ac.t0 + 0.15) / 0.25, (ac.t1 + 0.15 - t) / 0.25)); }
    let pose = base;
    if (g && gw > 0) { pose = { ...base }; for (const n of ['hF', 'kF', 'hB', 'kB', 'lean']) pose[n] = lerp(base[n], g[n], gw); if (!base.lockArms) for (const n of ['sF', 'eF', 'sB', 'eB']) pose[n] = lerp(base[n], g[n], gw * (a.items.some((it) => !it.hidden && t >= it.t0 && t < it.t1 && it.name !== 'spear') ? 0 : 1)); pose.plant = true; }
    let face = face0, sq = 1;
    for (const tr of turns) { if (t >= tr.t + tr.dur) face = -face; else if (t > tr.t) { const k = (t - tr.t) / tr.dur; sq = Math.cos(k * Math.PI); if (k >= 0.5) { face = -face; sq = -sq; } break; } }
    let aw = o.away ?? 0; for (const w of aways) if (t >= w.t) aw = lerp(aw, w.v, EASE.inOut((t - w.t) / w.dur));
    const T = S.t0 + t, sway = noise1(T * 0.45, 'sw' + seed) * (o.sway ?? 0.9);
    return { x, y, face, sq, pose, away: aw, sway, T };
  }
  // forward kinematics in the local frame (facing right, feet at 0): joints + the plant offset
  function rig(st) {
    const q = st.pose, hipY = q.hipY ?? -86;
    const legs = {};
    for (const side of ['F', 'B']) { const h = q['h' + side], k = q['k' + side], knee = add([0, 0], dirOf(h).map((v) => v * 43)), ankle = add(knee, dirOf(h + k).map((v) => v * 39)); legs[side] = { h, k, knee, ankle }; }
    let dy = 0; if (q.plant !== false && st.plant !== false && o.plant !== false) dy = -(Math.max(legs.F.ankle[1], legs.B.ankle[1]) + 4) - hipY; // lowest sole on the floor
    const hip = [0, hipY + dy], lean = q.lean + st.sway;
    const U = (pt) => add(hip, rot(pt, lean));
    const arms = {};
    for (const side of ['F', 'B']) { const sh = side === 'F' ? [1, -43] : [-2, -42], sa = q['s' + side], ea = q['e' + side]; const elbow = add(sh, dirOf(sa).map((v) => v * 27)), wrist = add(elbow, dirOf(sa + ea).map((v) => v * 24)); arms[side] = { sh, elbow, wrist, sa, fa: sa + ea, grip: add(wrist, dirOf(sa + ea).map((v) => v * 4.6)) }; }
    return { hip, lean, U, legs, arms, neck: [2, -51], nod: q.nod, mouth: q.mouth ?? 0 };
  }
  const SC = () => a.scale;
  // local point (U frame or hip frame) -> world
  function toWorld(st, R, pt, frame = 'U') { const l = frame === 'U' ? R.U(pt) : add(R.hip, pt); const s = SC() * (1 + st.away * 0.22); return [st.x + l[0] * s * st.face * st.sq, st.y + l[1] * s - (st.away * 0.22) * 90 * SC() * 0]; }
  a.headBox = (t) => {
    const st = stateAt(t), R = rig(st), hp = hairPaths(C.head, C.fem), s = SC() * (1 + st.away * 0.22);
    const nk = toWorld(st, R, R.neck), top = hp.top;
    const xs = [-13.5, 16].map((v) => nk[0] + v * s * st.face * Math.abs(st.sq)), y0 = nk[1] + (top - 1) * s, y1 = nk[1] + 3 * s;
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    return { x0, y0, x1, y1, cx: (x0 + x1) / 2, eyeY: nk[1] - 17.3 * s, h: y1 - y0, hf: y1 - y0 };
  };
  a.frame = (t) => { const st = stateAt(t), q = st.pose; return { my: 0, B: { shY: (q.hipY ?? -86) - 43, hipY: q.hipY ?? -86 } }; };
  a.gripAt = (t, side = 'F') => { const st = stateAt(t), R = rig(st); return toWorld(st, R, R.arms[side].grip); };
  a.handAt = a.gripAt;
  a.state = stateAt;
  // control rods: thin dark rods from the back and the hands down out of frame (drawn behind the puppet)
  a.drawRods = (ctx, t) => {
    if (a.hidden || o.rods === false) return;
    const st = stateAt(t), R = rig(st), s = SC(), f = st.face;
    const list = [['body', toWorld(st, R, [-7, -38]), -8], ['F', toWorld(st, R, R.arms.F.wrist), 34], ['B', toWorld(st, R, R.arms.B.wrist), -30]];
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    for (const [nm, p0, off] of list) {
      if (Array.isArray(o.rods) && !o.rods.includes(nm)) continue;
      const bx = st.x + (off * f + noise1(st.T * 0.7, 'rod' + nm + seed) * 6) * s, by = st.y + 520 * s;
      ctx.lineWidth = 0.95 * s; ctx.globalAlpha = 0.94; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(bx, by); ctx.stroke();
      ctx.beginPath(); ctx.arc(p0[0], p0[1], 1.3 * s, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    }
    ctx.restore();
  };
  function drawItem(ctx, it, st, R, t) {
    const g = it.hand === 'both' ? (() => { const a1 = R.arms.F.grip, b1 = R.arms.B.grip; return [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2]; })() : R.arms[it.hand === 'L' ? 'B' : 'F'].grip;
    ctx.save(); const l = R.U(g); ctx.translate(l[0] + it.dx, l[1] + it.dy); if (it.rot) ctx.rotate(it.rot * DEG); ctx.scale(it.scale, it.scale);
    // keep props upright when the puppet faces left (its local frame is mirrored)
    if (typeof it.item === 'function') it.item(ctx, t); else if (PROPS[it.item]) PROPS[it.item](ctx, { ...it.opts }, t, S);
    ctx.restore();
  }
  function drawArm(ctx, side, R, st, kind, only) {
    const A = R.arms[side], sl = C.sleeves, p = P();
    const uS = R.U(A.sh), uE = R.U(A.elbow), uW = R.U(A.wrist);
    if (!only) {
      const ur = sl === 'long' ? [5.2, 4.4] : [4.3, 3.5], fr = sl === 'long' ? [4.3, 3.6] : [3.4, 2.5];
      p.addPath(core.capsule(uS[0], uS[1], uE[0], uE[1], ur[0], ur[1]).p); p.addPath(core.capsule(uE[0], uE[1], uW[0], uW[1], fr[0], fr[1]).p);
      if (sl === 'short') { const m = [lerp(uS[0], uE[0], 0.42), lerp(uS[1], uE[1], 0.42)]; p.addPath(core.capsule(uS[0], uS[1], m[0], m[1], 6.2, 5.4).p); }
      if (sl === 'long') { const m = [lerp(uE[0], uW[0], 0.55), lerp(uE[1], uW[1], 0.55)], hang = [m[0] - 2, m[1] + 9]; polyP(p, [[lerp(uE[0], uW[0], 0.2), lerp(uE[1], uW[1], 0.2) + 2], [lerp(uE[0], uW[0], 0.92), lerp(uE[1], uW[1], 0.92) + 2], hang]); }
    }
    const hp = handPath(kind); const hm = new DOMMatrix().translate(uW[0], uW[1]).rotate(90 - A.fa + R.lean);
    const hand = P(); hand.addPath(hp, hm);
    if (only === 'hand') { fillB(ctx, hand); return; }
    p.addPath(hand); fillB(ctx, p);
    if (sl === 'long' && C.pattern === 'royal') { const q = P(); const m1 = [lerp(uE[0], uW[0], 0.62), lerp(uE[1], uW[1], 0.62)]; circ(q, m1[0], m1[1] + 3.5, 1.1); cut(ctx, q); }
    rivet(ctx, uS[0], uS[1], 1.25); rivet(ctx, uE[0], uE[1], 1.1);
  }
  function drawLeg(ctx, side, R, st) {
    const L = R.legs[side], hip = R.hip, kn = add(hip, L.knee), an = add(hip, L.ankle), p = P();
    p.addPath(core.capsule(hip[0], hip[1], kn[0], kn[1], 6.6, 4.6).p); p.addPath(core.capsule(kn[0], kn[1], an[0], an[1], 4.6, 2.8).p);
    const fa = (L.h + L.k) * 0.35, foot = [[-3.2, -2.5], [-3.4, 3.6], [11.5, 4], [12, 2.4], [5, -0.8], [2.4, -3.2]].map((pt) => add(an, rot(pt, -fa * 0.0 + Math.min(0, L.h + L.k) * -0.15)));
    polyP(p, foot); fillB(ctx, p);
    if (C.garment !== 'robe' && C.garment !== 'himation' && C.garment !== 'toga') { rivet(ctx, kn[0], kn[1], 1.05); }
    // sandal straps: two thin cuts
    const q = P(); const s1 = add(an, [1.2, 1.8]); ell(q, s1[0], s1[1], 2.2, 0.35, -0.2); cut(ctx, q);
  }
  // the garment (torso + skirt) as one shape: a smoothed convex hull around the waist and the legs
  function garmentPath(R, st) {
    const g = C.garment, U = R.U, hip = R.hip, pts = [];
    const long = g === 'robe' || g === 'toga' || g === 'himation';
    pts.push(U([13.5, -14]), U([-12.5, -14]), U([12, -2]), U([-11.5, -2]));
    for (const side of ['F', 'B']) { const L = R.legs[side], kn = add(hip, L.knee), an = add(hip, L.ankle); const perp = rot(dirOf(L.h), 90); const th = [lerp(hip[0], kn[0], long ? 1 : 0.62), lerp(hip[1], kn[1], long ? 1 : 0.62)], w = long ? 8 : 8.5;
      pts.push([th[0] + perp[0] * w, th[1] + perp[1] * w], [th[0] - perp[0] * w, th[1] - perp[1] * w]);
      if (long) { const sh = [lerp(kn[0], an[0], g === 'himation' ? 0.62 : 0.86), lerp(kn[1], an[1], g === 'himation' ? 0.62 : 0.86)], fl = g === 'toga' ? 9 : 10.5; pts.push([sh[0] + fl, sh[1]], [sh[0] - fl, sh[1]]); } }
    const hull = convexHull(pts), p = P(), n = hull.length;
    const mid = (i) => [(hull[i % n][0] + hull[(i + 1) % n][0]) / 2, (hull[i % n][1] + hull[(i + 1) % n][1]) / 2];
    p.moveTo(...mid(0)); for (let i = 1; i <= n; i++) p.quadraticCurveTo(hull[i % n][0], hull[i % n][1], ...mid(i));
    p.closePath();
    // the two lowest hull points = the hem
    const low = [...hull].sort((u, v) => v[1] - u[1]).slice(0, 2).sort((u, v) => u[0] - v[0]);
    return { p, hem: low };
  }
  a.draw = (ctx, t, only) => {
    if (a.hidden) return;
    const st = stateAt(t), R = rig(st), q = st.pose, s = SC() * (1 + st.away * 0.22);
    const itemOnly = only && typeof only === 'object' && only.item, handOnly = only && typeof only === 'object' && only.hand;
    ctx.save(); ctx.translate(st.x, st.y); ctx.scale(s * st.face * st.sq, s);
    if (itemOnly) { drawItem(ctx, only.item, st, R, t); ctx.restore(); return; }
    if (handOnly) { const side = only.hand === 'L' ? 'B' : 'F'; drawArm(ctx, side, R, st, q['hand' + side] || 'open', 'hand'); ctx.restore(); return; }
    const live = a.items.filter((it) => !it.hidden && t >= it.t0 && t < it.t1);
    // cloak behind everything
    if (C.cloak) { const U = R.U, hy = R.hip[1], sw = noise1(st.T * 0.6, 'cl' + seed) * 3 + (R.legs.F.h - R.legs.B.h) * -0.12, p = P();
      const top1 = U([-4, -50]), top2 = U([-12, -45]); p.moveTo(top1[0], top1[1]); p.lineTo(top2[0], top2[1]); p.bezierCurveTo(-24, hy + 46, -30 + sw, hy + 76, -38 + sw, -1); p.lineTo(-4, -1); p.bezierCurveTo(-8, hy + 56, -6, hy + 36, top1[0], top1[1]); p.closePath(); fillB(ctx, p);
      const gl = P(); for (let i = 0; i < 4; i++) { const yy = hy + 24 + i * 16, xx = -15 - i * 4 + sw * (i / 4); if (yy + 5 > -4) continue; polyP(gl, [[xx, yy - 5.5], [xx + 3.6, yy], [xx, yy + 5.5], [xx - 3.6, yy]]); } cut(ctx, gl); gel(ctx, gl, C.cloakGel || 'red'); }
    for (const it of live) if (it.hand === 'L' && it.behind !== false) drawItem(ctx, it, st, R, t);
    drawArm(ctx, 'B', R, st, q.handB || 'open');
    drawLeg(ctx, 'B', R, st); drawLeg(ctx, 'F', R, st);
    // torso + garment
    const body = P(); body.addPath(torsoPath(C.fem), new DOMMatrix().translate(R.hip[0], R.hip[1]).rotate(R.lean));
    let G = null; if (C.garment !== 'none') { G = garmentPath(R, st); body.addPath(G.p); }
    if (C.apron) { const ap = P(); const pts = [R.U([7, -40]), R.U([14.5, -34]), R.U([16, -10]), add(R.hip, [19, 30]), add(R.hip, [6, 32]), R.U([6, -20])]; polyP(ap, pts); body.addPath(ap); }
    fillB(ctx, body);
    // cut-out patterns in the clothes
    const holes = P(); const U = R.U;
    if (G) {
      const [h0, h1] = G.hem, n = 7;
      for (let i = 1; i < n; i++) { const k = i / n, hx = lerp(h0[0], h1[0], k), hy = lerp(h0[1], h1[1], k) - 6.5; if (C.pattern === 'royal') polyP(holes, [[hx, hy - 2.6], [hx + 1.7, hy], [hx, hy + 2.6], [hx - 1.7, hy]]); else circ(holes, hx, hy, 1.25); }
      if (C.pattern !== 'drape') { const yb = -6, a1 = U([-9, yb - 3.2]), a2 = U([10, yb - 3.2]); for (let i = 0; i < 9; i++) { const k = (i + 0.5) / 9; circ(holes, lerp(a1[0], a2[0], k), lerp(a1[1], a2[1], k) + 0.4, 0.7); } }
    }
    if (C.pattern === 'royal') { for (let i = 0; i < 4; i++) { const c = U([4, -42 + i * 8.5]); polyP(holes, [[c[0], c[1] - 2.6], [c[0] + 2, c[1]], [c[0], c[1] + 2.6], [c[0] - 2, c[1]]]); } const sl = [U([0, -10]), add(R.hip, [2, 40])]; holes.moveTo(sl[0][0] - 0.6, sl[0][1]); holes.lineTo(sl[1][0] - 0.6, sl[1][1]); holes.lineTo(sl[1][0] + 0.6, sl[1][1]); holes.lineTo(sl[0][0] + 0.6, sl[0][1]); holes.closePath(); }
    if (C.pattern === 'drape' || C.pattern === 'toga') { for (let i = 0; i < 3; i++) { const p0 = U([-8 + i * 4.5, -48 + i * 2]), p1 = U([9 + i * 2.6, -16 + i * 5]), m = U([4 + i * 3, -30 + i * 2]); holes.moveTo(p0[0], p0[1]); holes.quadraticCurveTo(m[0] - 1.6, m[1], p1[0], p1[1]); holes.quadraticCurveTo(m[0] - 0.4, m[1] + 0.6, p0[0] + 0.9, p0[1]); holes.closePath(); } }
    if (C.pattern === 'stripe') { for (let i = 0; i < 2; i++) { const p0 = U([-11, -30 + i * 6]), p1 = U([12, -30 + i * 6]); polyP(holes, [[p0[0], p0[1]], [p1[0], p1[1]], [p1[0], p1[1] + 1.1], [p0[0], p0[1] + 1.1]]); } }
    if (C.pattern === 'armour') { for (const [px, py] of [[2, -40], [7, -34], [-3, -34], [2, -28], [7, -22], [-3, -22]]) { const c = U([px, py]); circ(holes, c[0], c[1], 1.35); } }
    if (C.apron) { for (let i = 0; i < 8; i++) { const k = i / 7, c = [lerp(U([12.5, -32])[0], R.hip[0] + 15.5, k), lerp(U([12.5, -32])[1], R.hip[1] + 26, k)]; circ(holes, c[0], c[1], 0.9); } }
    cut(ctx, holes);
    // head
    const nk = U(R.neck), hm = new DOMMatrix().translate(nk[0], nk[1]).rotate(R.lean + R.nod);
    const hd = P(); hd.addPath(headPath(R.mouth, C.fem), hm);
    const hair = hairPaths(C.head, C.fem), bd = C.beard && C.beard !== 'none' ? beardPath(C.beard, R.mouth) : null;
    hd.addPath(hair.solid, hm); if (bd) hd.addPath(bd.solid, hm);
    fillB(ctx, hd);
    const hh = P(); eyeHole(hh, C.fem); hh.addPath(hair.holes); if (bd) hh.addPath(bd.holes);
    const hh2 = P(); hh2.addPath(hh, hm); cut(ctx, hh2);
    for (const [gp, col] of hair.gels) { const gp2 = P(); gp2.addPath(gp, hm); cut(ctx, gp2); gel(ctx, gp2, col); }
    rivet(ctx, nk[0], nk[1] - 1, 1.1);
    // front arm (with held items in front of the body)
    for (const it of live) if (it.hand !== 'L') drawItem(ctx, it, st, R, t);
    drawArm(ctx, 'F', R, st, q.handF || 'open');
    if (C.garment === 'none' || C.garment === 'tunic') rivet(ctx, R.hip[0] + 1, R.hip[1] + 2, 1.15);
    ctx.restore();
  };
  // layer settings from the away amount at the start (blur + grey), updated every frame by the runtime
  a.look = (t) => { const st = stateAt(t); return { blur: st.away > 0.01 ? st.away * 11 : 0, alpha: 1 - st.away * 0.5 }; };
  return a;
}
function convexHull(pts) {
  const P2 = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (P2.length < 3) return P2;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = []; for (const p of P2) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  const up = []; for (const p of [...P2].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// a crowd of simple puppets (not checked as actors): o = { n, x0, x1, y, roles, facing, seed, act, turnAt, scale }
export function makeCrowd(S, o = {}) {
  const R = RNG('crowd', o.seed ?? 0), list = [];
  for (let i = 0; i < (o.n ?? 4); i++) {
    const role = R.pick(o.roles || ['citizen', 'woman', 'servant', 'citizen']), x = lerp(o.x0 ?? -200, o.x1 ?? 200, o.n > 1 ? i / (o.n - 1) : 0.5) + R.r(-8, 8);
    const p = makePuppet(S, { role, x, y: o.y ?? 0, scale: (o.scale ?? 1) * R.r(0.92, 1.04), facing: typeof o.facing === 'function' ? o.facing(i) : o.facing ?? (R.f() < 0.5 ? 'left' : 'right'), seed: `crowd${o.seed ?? 0}-${i}`, pose: o.pose || 'idle', rods: o.rods ?? ['body'] });
    if (o.turnAt != null) p.turn(o.turnAt + R.r(0, 0.5));
    if (o.poseAt) p.pose(o.poseAt[1], o.poseAt[0] + R.r(0, 0.4));
    list.push(p);
  }
  return list;
}

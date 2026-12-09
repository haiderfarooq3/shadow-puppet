// The goldsmith's crown (Archimedes and the crown of Hiero), told as a shadow-puppet show. 16 voice lines, 24 shots.
// Units are cm, y points down, the stage floor line is y = 0. 'You' in the script is the goldsmith.
const { scenes, split, core, PROPS } = SHADOW;
const { lerp, span, clamp } = core;

const SMITH = { role: 'goldsmith', seed: 'smith', name: 'goldsmith' };
const KING = { role: 'king', seed: 'king', name: 'Hiero' };
const ARCH = { role: 'scholar', seed: 'arch', name: 'Archimedes' };
const BARE = { role: 'bather', seed: 'arch', name: 'Archimedes' };

split('hook', 'And', 1, 'kept');
split('told', 'nearly', 1, 'later');
split('bath', 'and', 1, 'spills');
split('eureka', 'shouting', 1, 'shout');
split('gold', 'that', 1, 'same');
split('bowl', 'He', 1, 'measure');
split('silver', 'so', 1, 'bigger');
split('pair', 'To', 2, 'water');

// a prop lowered on a thread from above (an object puppet on a string): returns a handle with y
function lowered(S, item, o) {
  const h = { y: o.y0 };
  S.every((t) => { h.y = lerp(o.y0, o.y1, span(t, o.t0 ?? 0, o.t1 ?? S.dur * 0.7, 'inOut')); });
  S.draw((c, t) => {
    c.save(); c.strokeStyle = '#0b0604'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(o.x, h.y - 500); c.lineTo(o.x, h.y - (o.top ?? 5)); c.stroke();
    c.translate(o.x, h.y); PROPS[item](c, { w: o.w }, t, S); c.restore();
  }, { depth: 1, iso: true, z: o.z ?? 1.003 });
  return h;
}
// the bowl rig on a table: a dish that catches the spill and a brim-full basin standing in it
function bowlRig(S, o = {}) {
  S.prop('table', { x: 0, y: 0, w: 84, h: 40 });
  const dish = S.prop('dish', { x: 0, y: -43, w: 66, h: 8, caught: o.caught ?? 0 });
  const bowl = S.prop('bowl', { x: 0, y: -44.6, w: 40, h: 14, foot: 8, fill: 1, spill: o.spill ?? 0, drop: 21, z: 1.004 });
  return { dish, bowl };
}
// a balance on a table: left / right items, tilt function of t
function balanceRig(S, left, right, tilt) {
  S.prop('table', { x: 0, y: 0, w: 86, h: 40 });
  const b = S.prop('balance', { x: 0, y: -43, w: 74, h: 62, hang: 30, left, right });
  S.every((t) => { b.tilt = tilt(t); });
  return b;
}
const settle = (t, a0, t0, t1) => a0 * Math.exp(-3 * Math.max(0, t - t0) / Math.max(0.3, t1 - t0)) * Math.cos(Math.max(0, t - t0) * 7);

// 1. the goldsmith at his bench holds up the finished crown; a lump of the king's gold on the table
scenes.hook = (S) => {
  S.set('city', { gel: 'amber', frame: true, sun: { x: -150, y: -270, r: 24 }, seed: 2 });
  S.prop('table', { x: 62, y: 0, w: 76, h: 40 });
  S.prop('gold', { x: 50, y: -43, w: 15 });
  S.prop('coins', { x: 78, y: -43, n: 5 });
  S.prop('lamp', { x: 90, y: -43 });
  const g = S.puppet({ ...SMITH, x: -6, pose: 'hold' });
  g.pose('holdup', 0.35, 0.6);
  g.hold('crown', { w: 26 });
  S.title('SYRACUSE, SICILY');
  S.sfx('clink', 0.5, { gain: 0.6 });
  S.cam.frame(g, { shot: 'fs', fill: S.wide ? 0.62 : 0.56, at: S.wide ? 0.43 : 0.5, move: 'in', amt: 0.08, dx: S.wide ? 0.12 : 0.02 });
};
// 2. ... and he slips a small lump of the gold into the pouch at his belt
scenes.kept = (S) => {
  S.set('workshop', { gel: 'amber', lampX: 70 });
  const g = S.puppet({ ...SMITH, x: 0, pose: 'hold' });
  g.pose('stand', S.dur * 0.35, 0.55, { sF: 14, eF: 34, handF: 'fist', nod: 14, lean: 4 });
  g.hold('gold', { w: 10, dy: -2.5, until: S.dur * 0.86 });
  S.prop('pouch', { x: 21, y: -78, w: 13, open: 0.6, z: 1.01 });
  S.sfx('clink', S.dur * 0.86, { gain: 0.5 });
  S.cam.frame(g, { shot: 'ms', fill: 0.16, move: 'in', amt: 0.1 });
};
// 3. in its place he melts a pale lump of silver into the gold
scenes.swap = (S) => {
  S.set('workshop', { gel: 'dusk', lamp: false });
  const f = S.prop('furnace', { x: 18, y: 0, w: 46, h: 36, mix: 0 });
  const g = S.puppet({ ...SMITH, x: -30, pose: 'lower' });
  g.hold('silver', { w: 7, until: S.dur * 0.3, dy: 4 });
  const drop = S.prop('silver', { x: 18, y: -88, w: 7, hidden: true });
  S.every((t) => { const k = span(t, S.dur * 0.3, S.dur * 0.55, 'in'); drop.hidden = t < S.dur * 0.3 || t > S.dur * 0.56; drop.y = lerp(-84, -40, k); f.mix = span(t, S.dur * 0.52, S.dur * 0.95, 'inOut'); });
  S.sfx('splash', S.dur * 0.55, { gain: 0.35 });
  S.cam.frame([g, f], { shot: 'fs', move: 'in', amt: 0.09 });
};
// 4. careful: the crown on one pan, the king's gold weight on the other, the beam settles level
scenes.weight = (S) => {
  S.set('workshop', { gel: 'amber', shelfX: -150 });
  const b = balanceRig(S, { item: 'crown', w: 20 }, { item: 'gold', w: 12 }, (t) => settle(t, 9, 0.2, S.dur * 0.75));
  const g = S.puppet({ ...SMITH, x: -54, pose: 'peer' });
  S.sfx('clink', 0.3, { gain: 0.6 });
  S.cam.frame([g, b], { shot: 'fs', move: 'in', amt: 0.12, dx: -0.05 });
};
// 5. the story as a Roman writer told it: a writer at his table, a scroll unrolling under a lamp
scenes.told = (S) => {
  S.set('study', { gel: 'night', shelfX: -120 });
  S.prop('table', { x: 28, y: 0, w: 74, h: 40 });
  const sc = S.prop('scroll', { x: 22, y: -43, w: 40, h: 15, open: 0.2 });
  S.prop('lamp', { x: 54, y: -43 });
  const w = S.puppet({ role: 'writer', seed: 'writer', name: 'writer', x: -28, pose: 'offer' });
  w.pose('point', S.dur * 0.6, 0.5);
  S.every((t) => { sc.open = lerp(0.2, 0.75, span(t, 0.2, S.dur * 0.9)); });
  S.sfx('rustle', 0.4, { gain: 0.7 });
  S.cam.frame([w, [-10, -70, 60, 0]], { shot: 'fs', move: 'in', amt: 0.08, dx: -0.1 });
};
// 6. nearly two hundred years later: the scroll opens wide (no writing, only faint ruled marks)
scenes.later = (S) => {
  S.set('study', { gel: 'night', shelfX: 140 });
  S.prop('table', { x: 0, y: 0, w: 90, h: 40 });
  const sc = S.prop('scroll', { x: 0, y: -43, w: 38, h: 15, open: 0.55 });
  S.prop('lamp', { x: 28, y: -43 });
  S.every((t) => { sc.open = lerp(0.55, 1, span(t, 0, S.dur * 0.8)); });
  S.subject([-20, -60, 20, -42], { name: 'scroll' });
  S.cam.push({ x: 2, y: S.wide ? -50 : -45, from: S.wide ? 84 : 96, to: S.wide ? 72 : 84 });
};
// 7. a rumour: two servants whisper, the king turns toward them
scenes.rumour = (S) => {
  S.set('palace', { gel: 'amber' });
  S.prop('throne', { x: 92, y: 0 });
  const s1 = S.puppet({ role: 'servant', seed: 'serv1', name: 'servant', x: -92, pose: 'whisper' });
  const s2 = S.puppet({ role: 'servant', seed: 'serv2', name: 'servant 2', x: -58, facing: 'left', pose: 'listen', costume: { head: 'short' } });
  const k = S.puppet({ ...KING, x: 70, pose: 'idle' });
  k.turn(S.dur * 0.42, 0.34); k.pose('listen', S.dur * 0.5, 0.4);
  S.sfx('murmur', 0, { dur: 1.4, gain: 0.3 }); S.sfx('whoosh', S.dur * 0.42, { dur: 0.35, gain: 0.3 });
  S.cam.frame([s1, s2, k], { shot: 'fs', move: 'right', amt: 0.06 });
};
// 8. the crown is for the gods: it waits on the temple altar between two fires
scenes.gods = (S) => {
  S.set('temple', { gel: 'dusk', w: 320, h: 240 });
  S.scenery('brazier', { x: -48, y: 0, s: 1.1, z: 0.95 }); S.scenery('brazier', { x: 48, y: 0, s: 1.1, z: 0.95 });
  S.prop('altar', { x: 0, y: 0, w: 52, h: 44 });
  S.prop('crown', { x: 0, y: -46, w: 26 });
  S.subject([-26, -62, 26, 0], { name: 'altar' });
  S.cam.push({ x: 0, y: -58, from: 165, to: 128 });
};
// 9. the king asks a mathematician, Archimedes
scenes.asks = (S) => {
  S.set('palace', { gel: 'amber', offset: 60 });
  S.prop('plinth', { x: 0, y: 0, w: 26, h: 52 });
  S.prop('crown', { x: 0, y: -52, w: 20 });
  const k = S.puppet({ ...KING, x: -50, pose: 'offer' });
  const a = S.puppet({ ...ARCH, x: 52, facing: 'left', pose: 'listen' });
  k.pose('point', S.dur * 0.25, 0.5); a.pose('think', S.dur * 0.55, 0.5);
  S.cam.frame([k, a], { shot: 'fs', move: 'in', amt: 0.08 });
};
// 10. Archimedes steps into a bath
scenes.bath = (S) => {
  S.set('bath', { gel: 'sea', archX: 20 });
  const b = S.puppet({ ...BARE, x: -92, pose: 'idle', z: 0.98 });
  b.walk(-60, 0, S.dur * 0.55); b.pose('step', S.dur * 0.55, 0.5);
  const tub = S.prop('tub', { x: 20, y: 0, w: 108, h: 52, level: 0.82, z: 1.01 });
  S.cam.frame([b, tub], { shot: 'fs', move: 'in', amt: 0.07, dx: -0.08 });
};
// 11. ... and water spills over the side
scenes.spills = (S) => {
  S.set('bath', { gel: 'sea', archX: 0, vineY: -260 });
  const b = S.puppet({ ...BARE, x: 2, y: 0, pose: 'bathe', plant: false, z: 0.98 });
  b.move({ to: [2, 30], t0: 0, t1: S.dur * 0.8, gait: 'glide' });
  const tub = S.prop('tub', { x: 10, y: 0, w: 108, h: 52, level: 0.85, spill: 0, z: 1.01 });
  S.every((t) => { tub.level = lerp(0.85, 1, span(t, 0, S.dur * 0.5)); tub.spill = lerp(0, 0.6, span(t, S.dur * 0.25, S.dur * 0.9)); });
  S.sfx('splash', S.dur * 0.3, { gain: 0.45 }); S.sfx('pour', S.dur * 0.4, { dur: S.dur * 0.6, gain: 0.3 });
  S.subject([-30, -150, 50, -10], { name: 'bath' });
  S.cam.push({ x: 8, y: -78, from: 205, to: 178 });
};
// 12. the deeper he sinks, the more spills out
scenes.more = (S) => {
  S.set('bath', { gel: 'sea', archX: -40, vineY: -230 });
  const b = S.puppet({ ...BARE, x: -2, y: 30, pose: 'bathe', plant: false, z: 0.98 });
  b.move({ to: [-2, 62], t0: 0, t1: S.dur * 0.85, gait: 'glide' }); b.pose('bathe', S.dur * 0.6, 0.5, { mouth: 0.5, nod: -8, sF: 30, eF: 40, sB: 24, eB: 44 });
  const tub = S.prop('tub', { x: 10, y: 0, w: 108, h: 52, level: 1, spill: 0.6, z: 1.01 });
  S.every((t) => { tub.spill = lerp(0.6, 1, span(t, 0, S.dur * 0.8)); });
  S.sfx('splash', 0.2, { gain: 0.5 }); S.sfx('pour', 0.3, { dur: S.dur - 0.3, gain: 0.4 });
  S.subject([-40, -120, 60, -5], { name: 'bath' });
  S.cam.push({ x: 6, y: -66, from: S.wide ? 165 : 182, to: S.wide ? 140 : 160 });
};
// 13. he runs home through the city, a towel flying behind him; people turn to look
scenes.eureka = (S) => {
  S.set('street', { gel: 'dusk', seed: 4 });
  S.crowd({ n: 4, x0: -260, x1: 260, y: 0, away: 0.35, seed: 3, facing: (i) => (i % 2 ? 'left' : 'right'), turnAt: S.dur * 0.35, scale: 0.95 });
  const b = S.puppet({ ...BARE, x: -120, pose: 'idle' });
  b.run(120, 0, S.dur, { ease: 'linear' });
  b.hold('cloth', { hand: 'B', behind: true, len: 30, w: 14 });
  S.sfx('murmur', 0.9, { dur: 1.4, gain: 0.3 }); S.sfx('whoosh', 0.05, { dur: 0.5, gain: 0.22 });
  S.cam.fn((t) => ({ x: lerp(-120, 120, clamp(t / S.dur)) + 18, y: -104, h: lerp(310, 290, t / S.dur) }));
};
// 14. shouting 'Eureka', arms up, running past the houses
scenes.shout = (S) => {
  S.set('street', { gel: 'dusk', seed: 9 });
  const b = S.puppet({ ...BARE, x: -30, pose: 'raise' });
  b.pose('raise', 0, 0.01, { lockArms: true, mouth: 1 });
  b.run(40, 0, S.dur, { ease: 'linear' });
  S.crowd({ n: 2, x0: 130, x1: 190, y: 0, away: 0.3, seed: 8, facing: 'left', poseAt: [S.dur * 0.3, 'point'], scale: 0.95 });
  S.sfx('murmur', 0.6, { dur: 1.8, gain: 0.28 });
  S.cam.fn((t) => ({ x: lerp(-30, 40, t / S.dur) + 6, y: -112, h: lerp(250, 228, t / S.dur) }));
};
// 15. at home, dressed again, he takes a lump of pure gold
scenes.gold = (S) => {
  S.set('workshop', { gel: 'amber', shelfX: 110, lampX: -60 });
  const a = S.puppet({ ...ARCH, x: 0, pose: 'hold' });
  a.pose('holdup', 0.2, 0.6);
  a.hold('gold', { w: 12, dy: -2 });
  S.cam.frame(a, { shot: 'ms', move: 'in', amt: 0.1 });
};
// 16. ... that weighs the same as your crown: the balance stays level
scenes.same = (S) => {
  S.set('workshop', { gel: 'amber', shelfX: -130, lampX: 80 });
  balanceRig(S, { item: 'crown', w: 20 }, { item: 'gold', w: 12 }, (t) => settle(t, 4, 0.1, S.dur * 0.7));
  S.sfx('clink', 0.15, { gain: 0.6 });
  S.subject([-52, -120, 52, -42], { name: 'balance' });
  S.cam.push({ x: 0, y: S.wide ? -70 : -64, from: S.wide ? 150 : 215, to: S.wide ? 130 : 196 });
};
// 17. into a bowl filled to the brim (the lump goes in on a thread)
scenes.bowl = (S) => {
  S.set('workshop', { gel: 'amber', shelfX: -140, lampX: 90 });
  const { bowl, dish } = bowlRig(S, { spill: 0 });
  lowered(S, 'gold', { x: 0, y0: -110, y1: -55.5, t0: 0, t1: S.dur * 0.6, w: 10, top: 5.5 });
  S.every((t) => { bowl.spill = lerp(0, 0.28, span(t, S.dur * 0.55, S.dur * 0.85)); dish.caught = lerp(0, 0.12, span(t, S.dur * 0.6, S.dur)); });
  S.sfx('pour', S.dur * 0.55, { dur: S.dur * 0.45, gain: 0.5 });
  S.subject([-34, -80, 34, -40], { name: 'bowl' });
  S.cam.push({ x: 0, y: S.wide ? -58 : -52, from: S.wide ? 130 : 172, to: S.wide ? 112 : 152 });
};
// 18. he measures the spill caught in the dish
scenes.measure = (S) => {
  S.set('workshop', { gel: 'amber', shelfX: 160, lamp: false });
  const { bowl, dish } = bowlRig(S, { spill: 0.15, caught: 0.12 });
  lowered(S, 'gold', { x: 0, y0: -55.5, y1: -55.5, w: 10, top: 5.5 });
  S.every((t) => { bowl.spill = lerp(0.15, 0, span(t, 0, S.dur * 0.6)); dish.caught = lerp(0.12, 0.2, span(t, 0, S.dur * 0.6)); });
  S.subject([-34, -60, 34, -40], { name: 'dish' });
  S.cam.push({ x: -4, y: S.wide ? -52 : -48, from: S.wide ? 104 : 145, to: S.wide ? 90 : 128 });
};
// 19. then your crown goes in
scenes.yours = (S) => {
  S.set('workshop', { gel: 'dusk', shelfX: -140, lampX: 90 });
  const { bowl } = bowlRig(S, { spill: 0 });
  lowered(S, 'crown', { x: 0, y0: -118, y1: -56, t0: 0, t1: S.dur * 0.75, w: 18, top: 9 });
  S.every((t) => { bowl.spill = lerp(0, 0.3, span(t, S.dur * 0.7, S.dur)); });
  S.sfx('pour', S.dur * 0.7, { dur: 0.6, gain: 0.5 });
  S.subject([-34, -90, 34, -40], { name: 'bowl' });
  S.cam.push({ x: 0, y: S.wide ? -60 : -54, from: S.wide ? 134 : 176, to: S.wide ? 116 : 156 });
};
// 20. silver is lighter than gold: same-size lumps, the silver pan rises
scenes.silver = (S) => {
  S.set('workshop', { gel: 'amber', shelfX: 140, lampX: -80 });
  balanceRig(S, { item: 'gold', w: 12 }, { item: 'silver', w: 12 }, (t) => lerp(0, -13, span(t, 0.1, S.dur * 0.6, 'out3')) + settle(t, 2, S.dur * 0.6, S.dur));
  S.sfx('clink', 0.1, { gain: 0.5 });
  S.subject([-52, -120, 52, -42], { name: 'balance' });
  S.cam.push({ x: 0, y: S.wide ? -70 : -64, from: S.wide ? 150 : 215, to: S.wide ? 130 : 196 });
};
// 21. so your crown is bigger than the gold that weighs the same
scenes.bigger = (S) => {
  S.set('workshop', { gel: 'dusk', shelfX: -150, lamp: false });
  S.prop('plinth', { x: -22, y: 0, w: 24, h: 48 }); S.prop('plinth', { x: 24, y: 0, w: 34, h: 48 });
  S.prop('gold', { x: -22, y: -48, w: 11 });
  S.prop('crown', { x: 24, y: -48, w: 30 });
  S.subject([-36, -72, 42, -46], { name: 'crown and gold' });
  S.cam.push({ x: 3, y: S.wide ? -54 : -47, from: S.wide ? 120 : 168, to: S.wide ? 100 : 146 });
};
// 22. it spills more water
scenes.spill = (S) => {
  S.set('workshop', { gel: 'dusk', shelfX: 140, lampX: -90 });
  const { bowl, dish } = bowlRig(S, { spill: 0.4 });
  lowered(S, 'crown', { x: 0, y0: -56, y1: -56, w: 18, top: 9 });
  S.every((t) => { bowl.spill = lerp(0.4, 1, span(t, 0, S.dur * 0.6)); dish.caught = lerp(0.12, 0.62, span(t, 0, S.dur)); });
  S.sfx('pour', 0, { dur: S.dur, gain: 0.45 }); S.sfx('splash', 0.2, { gain: 0.35 });
  S.subject([-36, -80, 36, -40], { name: 'bowl' });
  S.cam.push({ x: 0, y: S.wide ? -56 : -50, from: S.wide ? 124 : 166, to: S.wide ? 106 : 146 });
};
// 23. to the scales, your crown was perfect
scenes.pair = (S) => {
  S.set('palace', { gel: 'amber', curtainY: -175 });
  balanceRig(S, { item: 'crown', w: 20 }, { item: 'gold', w: 12 }, (t) => settle(t, 3, 0.1, S.dur * 0.8));
  S.sfx('clink', S.dur * 0.45, { gain: 0.3 });
  S.subject([-52, -120, 52, -42], { name: 'balance' });
  S.cam.push({ x: 0, y: S.wide ? -70 : -64, from: S.wide ? 132 : 196, to: S.wide ? 148 : 216 });
};
// 24. to the water, it was too big
scenes.water = (S) => {
  S.set('palace', { gel: 'dusk', curtainY: -150 });
  const { bowl, dish } = bowlRig(S, { spill: 1, caught: 0.6 });
  lowered(S, 'crown', { x: 0, y0: -56, y1: -56, w: 18, top: 9 });
  S.every((t) => { dish.caught = lerp(0.6, 0.85, span(t, 0, S.dur * 0.8)); bowl.spill = lerp(1, 0.7, span(t, S.dur * 0.6, S.dur)); });
  S.sfx('pour', 0.4, { dur: S.dur * 0.7, gain: 0.4 });
  S.subject([-36, -80, 36, -40], { name: 'bowl' });
  S.cam.push({ x: 0, y: S.wide ? -56 : -50, from: S.wide ? 108 : 146, to: S.wide ? 126 : 168 });
};

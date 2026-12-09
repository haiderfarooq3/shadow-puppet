// A starter shadow-puppet piece: three shots, one per voice line. Replace the script, run voice, then build your scenes.
// Each scenes.<line id> builds a fresh shadow-theatre stage for that line. S.at('word') gives the local time of a spoken
// word. Units are cm, y points down, the stage floor line is y = 0 (a puppet's feet). See SKILL.md for the full API and
// examples/archimedes-crown/story.js for a full 24-shot story.
const { scenes, split, core, PROPS } = SHADOW;

const KING = { role: 'king', seed: 'king', name: 'king' };
const SMITH = { role: 'goldsmith', seed: 'smith', name: 'goldsmith' };

scenes.place = (S) => { // an establishing shot: the city on a warm screen with the wooden frame, the king walks in
  S.set('city', { gel: 'amber', frame: true, sun: { x: 120, y: -260, r: 22 } });
  const k = S.puppet({ ...KING, x: -60, pose: 'idle' });
  k.walk(-10, 0, S.dur * 0.7);
  S.title('A CITY BY THE SEA');
  S.cam.frame(k, { shot: 'fs', move: 'in', amt: 0.08 });
};

scenes.idea = (S) => { // two puppets: the king hands over a lump of gold
  S.set('palace', { gel: 'dusk' });
  const k = S.puppet({ ...KING, x: -45, pose: 'hold' });
  k.hold('gold', { w: 12, until: S.dur * 0.6 });
  k.pose('point', S.dur * 0.6, 0.4);
  const g = S.puppet({ ...SMITH, x: 45, facing: 'left', pose: 'listen' });
  g.pose('bow', S.dur * 0.65, 0.5);
  S.sfx('clink', S.dur * 0.55);
  S.cam.frame([k, g], { shot: 'fs', move: 'in', amt: 0.07 });
};

scenes.today = (S) => { // a prop close-up that changes: the balance tips, then settles
  S.set('workshop', { gel: 'amber' });
  S.prop('table', { x: 0, y: 0, w: 86, h: 40 });
  const b = S.prop('balance', { x: 0, y: -43, w: 74, h: 62, left: { item: 'crown', w: 20 }, right: { item: 'gold', w: 12 } });
  S.every((t) => { b.tilt = 8 * Math.exp(-t) * Math.cos(t * 6); });
  S.subject([-52, -120, 52, -42], { name: 'balance' });
  S.cam.push({ x: 0, y: S.wide ? -70 : -64, from: S.wide ? 150 : 215, to: S.wide ? 130 : 196 });
};

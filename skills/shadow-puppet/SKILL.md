---
name: "shadow-puppet"
description: "Make a narrated story video that looks like a shadow-puppet show on a warm backlit paper screen: jet-black jointed rod puppets with profile faces, cut-out patterns and coloured gel inserts (a gold crown, blue water, a red cloak), layered cut-paper scenery (cities, temples, palms, palaces, bath houses, waves), a slow lamp flicker, word-synced cream captions and a place card on a dark paper strip. Free and local: Canvas 2D in headless Chromium, Phonon voice, whisper.cpp word timing, ffmpeg, an original plucked-string score and sound effects synthesized in code. 9:16 and 16:9 from the same piece. Use when the user asks for a shadow-puppet, shadow-theatre or silhouette story video, a fable, myth, legend or history anecdote told with puppets, or this backlit paper-screen look."
argument-hint: "[story or topic] [9:16 | 16:9]"
---

# shadow-puppet

You make 40-90 s story videos staged as a shadow-puppet show. The whole frame is a translucent paper screen lit from behind
(a hot amber-white centre falling off to deep orange and brown, paper fibres, faint seams, a slow lamp flicker). Flat black
puppets on thin rods act in front of layered cut-paper scenery; light shows through cut holes in their clothes, and some
holes carry coloured gel that glows. The voice is the clock: each spoken line is a shot, and you cut again inside a line on
a word (a new shot every 2-3 s). Every shot moves (a slow push or pan).

Everything runs through `bin/shadow-puppet.mjs` in this skill folder: `SP="node <this skill dir>/bin/shadow-puppet.mjs"`.
Pieces live in the user's project, e.g. `<project>/pieces/<name>/`. `examples/archimedes-crown` is a full 24-shot piece
(read its `story.js` before writing a new one).

## 0. Setup check
`$SP doctor` checks Node, ffmpeg, Playwright + Chromium, whisper-cli + model and the narrator and prints the fix for anything
missing. No Phonon yet? `$SP voice --setup` installs it once into `~/.cache/phonon/venv` (free, Python 3.9 or newer). For the
older Kokoro voice (`--engine kokoro`) set `KOKORO_PY` to a Python that has
`kokoro-onnx` and `soundfile` (PowerShell: `$env:KOKORO_PY = 'C:/path/to/python.exe'`).

## 1. Script (facts first)
- 12-16 short lines for a 45-60 s Short (about 2.8-3 words a second), one idea per line.
- Check every claim against a primary source and two reliable secondary sources; keep them in `sources.md` next to the
  piece. When the record is unsure (old anecdotes, legends), say so in the script ("The story says ...").
- Digits in `text` (captions), the spoken form in `say` when the voice would misread a word or a name:
  `{ "id": "rumour", "text": "... the king, Hiero.", "say": "... the king, Hyeero." }`.
- `voice/script.json`: `{ "lead": 0.3, "tail": 1.0, "lines": [{ "id": "hook", "text": "...", "after": 0.3 }] }`. A line id
  can't be `voice`.

## 2. Voice + timing
`$SP new <project>/pieces/<name>` copies the starter (`--from archimedes-crown` copies the example). Edit the script, then
`$SP voice <piece> [--voice Preston] [--speed 1.15] [--only id1,id2]`: one Phonon take per line, joined, then every word
timed with whisper.cpp. `Preston` is low and steady (legends, history), `Miles` drops low and comes back up (twists), `Juniper` is a warm woman's voice (gentle, personal stories), `Sterling` a showman, `Micah` bright and quick (funny stories). English only (a line in another language, or a missing Phonon, goes to Kokoro). Phonon reads a year the way people say it (1849 is "eighteen forty-nine"); for a count, write 1,849 with the comma. `--only` takes single
lines again in the voice the piece already has (`--seed 1` = another reading), `--engine kokoro` or a Kokoro name (`--voice am_michael`) makes the older voice. Read the `align: N/M words heard` line (aim for 90%+); re-voice or reword misheard lines.

## 3. Scenes (`story.js`)
```js
const { scenes, split, core, PROPS } = SHADOW;      // TALE is an alias
split('hook', 'And', 1, 'kept');                     // cut inside line 'hook' on its 1st "And" -> new shot 'kept'
scenes.hook = (S) => {                               // one function per line id / split key
  S.set('city', { gel: 'amber', frame: true, sun: { x: -150, y: -270, r: 24 } });
  S.prop('table', { x: 62, w: 76, h: 40 }); S.prop('gold', { x: 50, y: -43, w: 15 });
  const g = S.puppet({ role: 'goldsmith', seed: 'smith', x: -6, pose: 'hold' });
  g.pose('holdup', 0.35, 0.6); g.hold('crown', { w: 26 });
  S.title('SYRACUSE, SICILY'); S.sfx('clink', 0.5);
  S.cam.frame(g, { shot: 'fs', move: 'in', amt: 0.08 });
};
```
World units are cm, y points down, the stage floor line is y = 0 (a puppet's feet), a puppet is about 170 tall. Times
(`at`, `t0`, `t1`) are seconds from the start of the shot or a spoken word (`'king'`); `S.dur` is the shot length.

Every shot needs: a screen (via `S.set` or `S.screen`), something that acts (a puppet that moves, or a prop that changes:
water rising, a beam tipping, a scroll opening), a moving camera, and (on prop close-ups) `S.subject(box)`.

### The screen
- `S.screen({ gel, frame, hot: [dx, dy], spread, fibres, seams })` lays the backlit paper. `gel`: `amber` (default),
  `dusk` (red), `night` (indigo), `sea` (teal), `dawn` (rose), or 5 colours `[centre, ..., edge]`. `frame: true` shows the
  dark wooden frame at the edges of the opening view (use on wide establishing shots). The lamp hotspot follows the
  camera; the flicker is slow and seeded (no strobing).
- `S.set(name, o)` = screen + scenery in one call: `city` (hills, skyline with temples and palms, clouds, `sun`/`moon`),
  `workshop` (shelf of jars and tools, hanging lamp; `shelfX`, `lampX`, `lamp: false`), `palace` (colonnade, valance;
  `curtainY`, `curtain: false`), `temple` (temple front; `w`, `h`), `bath` (big arch, vines; `archX`, `vineY`), `study`
  (shelf + valance), `street` (houses with lit windows). All take `gel` and `frame`.

### Scenery (`S.scenery(kind, o)`)
Cut-paper layers. `far: 0..1` makes a layer softer, lighter and slower (parallax); `z` orders layers (screen -10, far
scenery 0.5-0.9, puppets/props 1, the floor strip 50, valances 60). Kinds: `ground` (`kind: grass | street | floor |
plain`, `band` thickness; rods disappear into it and reappear below), `hills` (`h`, `trees`), `skyline` (`scale`,
`temples`, `palms`, `lit`), `temple` (`w`, `h`, `columns`, light between the columns), `house`, `palm`, `cypress`, `olive`,
`colonnade` (`top`, `gap`), `arch` (`w`, `h`, `gel`), `curtain` (`y`), `waves` (`y`, `amp`, `layers`, blue gel), `sun`,
`moon` (`stars`), `clouds`, `shelf`, `lamp` (hanging, gel flame), `brazier` (gel fire), `vines`.

### Puppets (`S.puppet(o)`)
`o`: `role` (`king` crown + beard + long robe + cloak with red gel; `scholar` curls + pointed beard + himation drape;
`goldsmith` pointed cap + tunic + apron; `servant`; `guard` crested helmet + spear; `writer` toga; `woman`; `citizen`;
`bather` plain silhouette, no detail), `x`, `y`, `scale`, `facing: 'right' | 'left'`, `pose`, `away` (0..1: pulled off the
screen = bigger, softer, greyer), `seed` (reuse to keep a person the same), `name`, `rods` (`false` or a list of
`'body' | 'F' | 'B'`), `plant` (`false` = don't stand the lowest foot on the floor, e.g. sinking in a tub), `costume`
(override any role field: `garment` tunic | robe | himation | toga | none, `sleeves` short | long | none, `head` crown |
curls | cap | band | helmet | short | bun, `beard` none | pointed | curly | short, `cloak`, `apron`, `pattern` hem | royal |
drape | stripe | armour | toga), `z`.
Methods (chainable; `at` = seconds or a word):
- `pose(name, at, blend = 0.35, opts)`: `idle`, `stand`, `point`, `raise` (arms up, mouth open), `hold` (both fists at the
  chest), `holdup` (one fist up at eye level), `offer`, `lower`, `bow`, `sit`, `sitpoint`, `step` (into a tub), `whisper`,
  `listen`, `think` (hand at the beard), `shrug`, `peer`, `bathe`. `opts` overrides angles (degrees, 0 = hanging down,
  90 = forward, 180 = up): `sF eF` front shoulder/elbow, `sB eB` back arm, `hF kF hB kB` hips/knees, `lean`, `nod`,
  `mouth` 0..1, `handF`/`handB` open | point | fist, `lockArms` (keep the pose's arms while walking).
- `walk(x, t0, t1)`, `run(x, t0, t1, { ease })`, `move({ to: [x, y], t0, t1, gait: 'walk' | 'run' | 'glide' })`: legs swing
  on their pins, the body bobs. `act('walk' | 'run', t0, t1)` = in place.
- `turn(at, dur)`: a flat puppet turns by going edge-on and flipping. `away(v, at, dur)`: pull off / press to the screen.
- `hold(item, { hand: 'F' | 'B' | 'both', at, until, dx, dy, rot, scale, ...prop options })`: a prop name or a draw function
  `(ctx, t) => {}` in the fist (origin = the prop's bottom centre at the grip).
- `gripAt(t, 'F' | 'B')` = world point of a hand.
- `S.crowd({ n, x0, x1, y, roles, facing (or i => facing), away, seed, turnAt, poseAt: [t, pose], scale })`: background
  people (not checked).

### Props (`S.prop(name, o)` -> handle; change handle fields in `S.every((t) => ...)`)
Origin at the bottom centre, `x, y, scale, rot, flip, away, z, hidden`. `crown` (laurel wreath of gold-gel leaves, `w`),
`gold` / `silver` (ingot, `w`), `pouch` (`open`), `balance` (`tilt` deg, + = right pan down; `left`/`right`:
`{ item, w }` sit on the pans; the needle stands straight when level), `bowl` (`fill`, `bulge`, `spill` 0..1, `side`,
`drop`; blue-gel water in a window, streams and drops over the rim), `dish` (`caught` 0..1, measure ticks), `tub` (`level`,
`spill`, `slosh`, `waterA`), `hammer`, `coins`, `scroll` (`open` 0..1, plain ruled marks only), `scrollRolled`, `table`
(`w`, `h`; top at y = -h - 3), `throne`, `altar`, `furnace` (`mix` 0..1 pales the melt), `spear`, `sceptre`, `amphora`,
`lamp` (gel flame), `cloth` (a flapping towel), `plinth`. `PROPS.name(ctx, o, t, S)` draws one inside your own `S.draw`.
`S.draw((ctx, t) => ..., { depth, iso: true, z })` for custom drawings (use `iso: true` when they cut holes).
Helpers: `SHADOW.sil(ctx, path)` (black fill with even-odd holes), `SHADOW.gel(ctx, path, colour)`, `SHADOW.GELS`
(gold, amber, red, blue, water, teal, green, silver, violet, rose, cream, fire).

### Camera, titles, sound
- People: `S.cam.frame(actor or [actors, boxes], { shot: 'cu' | 'mcu' | 'ms' | 'fs' | 'ws', move: 'in' | 'out' | 'left' |
  'right', amt, dx, dy, fill, at })` (`fill` = share of the frame height the subject fills, `at` = where its centre or eye
  line sits; lower it, e.g. `at: 0.5`, when a held prop would touch the place card). Props: `S.cam.push({ x, y, from, to })` (h = world height in view) or `S.cam.move({ from, to })`,
  `S.cam.fn((t) => ({ x, y, h }))` to follow a runner. The same h shows ~0.56 h of width in 9:16 and ~1.78 h in 16:9: pick
  per format with `S.wide` (e.g. `from: S.wide ? 150 : 215`). Keep the subject in the upper-middle; captions sit at 0.715.
- `S.title('SYRACUSE, SICILY')`: serif place card on a dark torn-paper strip (establishing shots only).
- `S.sfx(kind, at, { dur, gain })`: `splash`, `pour`, `clink`, `murmur`, `rustle`, `drum`, `whoosh`, `baa` (a goat; `pitch` 1.3 = a kid), `hiss` (a snake), `munch` (chewing). Paper rustles are
  added on every cut automatically (`"rustle": false` in piece.json to turn off). Keep effects soft (gain 0.3-0.5) or
  between words: a loud splash or murmur under a word makes it hard to hear.

## Presets (piece.json)
`{ "formats": ["9:16", "16:9"], "fps": 30, "preset": "shadow", "music": { "mood": "shadow", "seed": "...", "key": 50,
"bpm": 76 }, "musicDb": -16, "sfxDb": -6 }`.
- `music.mood`: `shadow` (plucked kithara-like strings, a low frame drum, a soft flute drone; seeded, `drum: false`,
  `flute: false`), or the older `storybook`, `story`, `tense`, `hopeful`; `"music": false` = voice only. The music ducks
  under the voice; the effects ride on top (`"sfx": false` to drop them).
- `"captions": { "size", "y", "uppercase", "reveal": "chunk" | "karaoke" | "pop" }`, `"title": { "size", "y", "color" }`,
  `"post": { "contrast", "saturate" }`, `"bloom": false`, `"grain": false`, `"vignette": false`.

## 4. Check, then export
- `$SP still <piece> shots sheet.png --scale 0.2 --cols 8` renders every shot (60% in); add `--format 16:9`. Look at the
  PNGs yourself, and at a few frames full size (`$SP still <piece> 4.2,16.9 detail.png --scale 0.45`).
- `$SP check <piece>` and `$SP check <piece> --format 16:9` must print `text: PASS`, `layout: PASS`,
  `deterministic: true` (captions and titles inside the Shorts safe zone; heads, raised hands and held props in frame;
  people and declared subjects centred).
- `$SP export <piece> out.mp4 [--format 16:9] [--workers 3]`: 1080x1920 (or 1920x1080), 30 fps, H.264 + AAC at about
  -14 LUFS, `out.srt` beside it, frame cache deleted. About 40 ms a frame on a laptop iGPU (a 55 s Short: ~1.5 min).
- You can't hear the mix: run whisper on the final MP4 and ffmpeg volumedetect on short windows, and ask the user to
  listen once.

## Gotchas
- Deterministic only: `core.RNG(...keys)`, `core.noise1` and the shot time `t`; never `Math.random()` or the clock.
- Layers are drawn in isolation (`iso`), so holes cut with `destination-out` only cut their own layer. A custom `S.draw`
  that cuts holes needs `{ iso: true }`.
- Put a puppet that stands inside a tub behind it (`z: 0.98` puppet, `z: 1.01` tub); the water gel is translucent, so the
  body shows through it as a shadow.
- Hand close-ups that leave the head out of frame fail the check; frame `ms` with a bigger `fill` instead.
- Your own shapes in `S.draw`: don't put `roundRect` in one path together with `arc` or capsule shapes. In headless Chromium
  the shapes drawn after it can go missing without an error. Use a plain polygon, or two fills.
- Long captions are fitted to 69% of the 9:16 width (left of the Shorts buttons). Keep chunks short.
- Readable text belongs in captions and the place card only; props carry no writing (the scroll has plain ruled marks).
- The look is an original take on the genre: never copy a specific tradition's puppet designs, religious figures, or
  another channel's characters, logos or frames.

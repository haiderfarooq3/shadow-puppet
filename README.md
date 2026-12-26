# shadow-puppet

Narrated story videos that look like a shadow-puppet show on a warm backlit paper screen, drawn entirely in code. Flat
black jointed puppets on rods, cut-out patterns and coloured gel inserts that glow with the backlight, layered cut-paper
scenery, a slow lamp flicker, word-synced captions, an original plucked-string score and sound effects. One piece renders
to 9:16 (Shorts, Reels, TikTok) and 16:9.

It is a Claude Code skill: you describe a story, Claude writes the script, voices it, stages it shot by shot in
`story.js`, checks every frame and exports the MP4. Everything is free and runs locally.

Demo: https://youtube.com/shorts/NTFu00o3aU4 (the Eureka story, public Dec 11, 2026)

![frames from the demo](docs/demo-frames.jpg)

## What you get

- A backlit paper screen: hot amber-white centre, deep orange and brown edges, paper fibres and seams, colour gels per
  scene (amber, dusk red, night indigo, sea teal, dawn rose), an optional wooden frame on wide shots.
- Rod puppets with profile faces (nose, lips, chin, beards), cut eyes, pinned joints with rivets, clothes with cut-out
  patterns, gel crowns and cloaks, control rods that follow the hands. Roles: king, scholar, goldsmith, servant, guard,
  writer, woman, citizen, bather. Poses: idle, walk, run, point, raise, hold, hold up, offer, lower, bow, sit, step,
  whisper, think and more. Puppets pulled away from the screen get bigger, softer and greyer.
- Scenery: skylines with temples, hills, palms, cypresses, olive trees, houses, palace colonnades, a bath house arch,
  curtains, waves, sun, moon, clouds, shelves, lamps, braziers.
- Props: a laurel-wreath crown, gold and silver ingots, a pouch, a two-pan balance that tips, a basin that overflows into a
  dish, a bath tub that spills, a furnace, a scroll that unrolls, tables, a throne, an altar and more.
- Captions timed to every word, a place card on a dark paper strip, a Shorts safe-zone and framing check, a determinism
  check, and an export at about -14 LUFS with an SRT file.

## Install

```bash
git clone <this repo> ~/.claude/skills/shadow-puppet
cd ~/.claude/skills/shadow-puppet
npm install
npx playwright install chromium
node bin/shadow-puppet.mjs voice --setup
```

You also need:

- Python 3.9 or newer for the narrator, Phonon: the last line above installs it once (free, about 100 MB with its model). The model
  and its voices are [Apache 2.0](https://huggingface.co/gradium/phonon-31m-en), so paid work is fine.
- Only for the older voice and lines that aren't in English (`--engine kokoro`): Python 3 with `kokoro-onnx` and `soundfile`, plus the Kokoro model files
  `kokoro-v1.0.onnx` and `voices-v1.0.bin` (from the kokoro-onnx releases) in `~/.cache/kokoro/models` and
  `~/.cache/kokoro/voices`. Set `KOKORO_PY` if your default `python` doesn't have them.
- whisper.cpp: `whisper-cli` on PATH (or in `~/.cache/whisper/`) and the `ggml-base.en.bin` model in `~/.cache/whisper/`.
- ffmpeg on PATH.

Run `node bin/shadow-puppet.mjs doctor` to check everything.

## Usage

Ask Claude Code for a shadow-puppet video ("make a shadow-puppet Short about ..."), or run the steps yourself:

```bash
SP="node ~/.claude/skills/shadow-puppet/bin/shadow-puppet.mjs"
$SP new pieces/my-story                     # or --from archimedes-crown for the full example
# edit pieces/my-story/voice/script.json
$SP voice pieces/my-story                   # Phonon voice + whisper word timing
# write pieces/my-story/story.js (see SKILL.md and examples/archimedes-crown/story.js)
$SP still pieces/my-story shots sheet.png --scale 0.2 --cols 8
$SP check pieces/my-story                   # and --format 16:9
$SP export pieces/my-story out-9x16.mp4
$SP export pieces/my-story out-16x9.mp4 --format 16:9
```

`SKILL.md` has the full scene API: the screen, scenery, puppets, poses, props, camera, sound effects and presets.

Tested on Windows 11; macOS and Linux untested.

## The voice

The narrator is `Preston`. Pick another one with `$SP voice pieces/my-story --voice Juniper`:

- `Miles`: drops low and comes back up. For stories, twists, how things work
- `Preston`: low, steady, clear. For facts, numbers, news, documentary
- `Juniper`: a warm woman's voice. For gentle and personal stories
- `Sterling`: a showman. For old newsreels, ads
- `Micah`: bright and quick. For light, funny videos

They read English only. A line in another language goes to Kokoro, the older voice.

## License

MIT, see `LICENSE`. Third-party notices (Playwright, Phonon, Kokoro, whisper.cpp, ffmpeg and the bundled OFL fonts) are in
`NOTICE.md`.

Want one made for your product or channel instead? [Pick a style and say what it's for](https://haiderfarooq.dev/content?style=shadow-puppet#start).

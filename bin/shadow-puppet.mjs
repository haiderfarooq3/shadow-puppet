#!/usr/bin/env node
// shadow-puppet: shadow-puppet theatre story videos drawn in code. Free and local (Canvas 2D in Chromium, Phonon or Kokoro, whisper.cpp, ffmpeg).
//   shadow-puppet doctor                                   check every dependency, print the fix for anything missing
//   shadow-puppet new <piece-dir> [--from archimedes-crown]  copy the starter (or an example) into <piece-dir>
//   shadow-puppet voice <piece> [--voice Preston] [--speed 1.15] [--only id1,id2] [--engine phonon|kokoro]
//                                                      one Phonon take per script line -> voice.wav + word times (whisper.cpp)
//   shadow-puppet still <piece> <t1,t2,..|shots> <out.png> [--format 9:16|16:9] [--scale 0.3] [--cols 7]
//   shadow-puppet check <piece> [--format F]               captions/callouts inside the safe zone, no overlaps, deterministic frames
//   shadow-puppet export <piece> [out.mp4] [--format F] [--workers 3]
//                                                      MP4 (H.264 + AAC, about -14 LUFS) + captions.srt, frame cache deleted
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = path.join(SKILL, 'tools'), HOME = os.homedir(), WIN = process.platform === 'win32';
const argv = process.argv.slice(2), cmd = argv[0] || 'help', rest = argv.slice(1);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d; };
const exists = (p) => { try { return fs.existsSync(p); } catch { return false; } };
const firstExisting = (...ps) => ps.find((p) => p && exists(p));

// tool locations (override with env vars)
const whisperDir = path.join(HOME, '.cache', 'whisper');
const WHISPER_CLI = process.env.WHISPER_CLI || firstExisting(path.join(whisperDir, WIN ? 'whisper-cli.exe' : 'whisper-cli')) || 'whisper-cli';
const WHISPER_MODEL = process.env.WHISPER_MODEL || path.join(whisperDir, 'ggml-base.en.bin');
const KOKORO_DIR = process.env.KOKORO_DIR || firstExisting(path.join(HOME, '.cache', 'kokoro'), path.join(HOME, '.cache', 'hyperframes', 'tts')) || path.join(HOME, '.cache', 'kokoro');
const pyOK = (py) => (WIN && /\.(cmd|bat)$/i.test(py) ? spawnSync(`"${py}" -c "import kokoro_onnx, soundfile"`, { stdio: 'ignore', shell: true }) : spawnSync(py, ['-c', 'import kokoro_onnx, soundfile'], { stdio: 'ignore' })).status === 0;
const KOKORO_PY = process.env.KOKORO_PY || [WIN ? 'python' : 'python3', 'python3', 'python'].find((p) => { try { return pyOK(p); } catch { return false; } }) || (WIN ? 'python' : 'python3');
const PHONON_PY = process.env.PHONON_PY || firstExisting(path.join(HOME, '.cache', 'phonon', 'venv', WIN ? 'Scripts/python.exe' : 'bin/python')) || (WIN ? 'python' : 'python3');
const env = { ...process.env, WHISPER_CLI, WHISPER_MODEL, KOKORO_DIR, PYTHONUTF8: '1' };
delete env.NODE_PATH;
const q = (a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
const run = (bin, args, o = {}) => { const sh = WIN && /\.(cmd|bat)$/i.test(bin); const r = sh ? spawnSync([q(bin), ...args.map(q)].join(' '), { stdio: 'inherit', env, shell: true, ...o }) : spawnSync(bin, args, { stdio: 'inherit', env, ...o }); if (r.error) { console.error(`${bin}: ${r.error.message}`); return 1; } return r.status ?? 1; };
const node = (script, args) => run(process.execPath, [path.join(T, script), ...args]);

switch (cmd) {
  case 'doctor': {
    let ok = true; const line = (good, what, fix) => { console.log(`  ${good ? 'ok     ' : 'MISSING'} ${what}${good ? '' : `  ->  ${fix}`}`); if (!good) ok = false; };
    console.log(`shadow-puppet doctor (${SKILL})`);
    line(+process.versions.node.split('.')[0] >= 18, `node ${process.versions.node}`, 'install Node 18+');
    line(spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0, 'ffmpeg', WIN ? 'winget install Gyan.FFmpeg' : 'brew install ffmpeg / apt install ffmpeg');
    const req = createRequire(path.join(SKILL, 'package.json'));
    let pw = null; try { pw = req('playwright'); } catch {}
    line(!!pw, 'playwright (skill)', `cd "${SKILL}" && npm install`);
    line(!!pw && exists(pw.chromium.executablePath()), 'chromium for playwright', `cd "${SKILL}" && npx playwright install chromium`);
    line(spawnSync(WHISPER_CLI, ['-h'], { stdio: 'ignore' }).status === 0, `whisper-cli (${WHISPER_CLI})`, 'build whisper.cpp or download a release; put whisper-cli on PATH or set WHISPER_CLI');
    line(exists(WHISPER_MODEL), `whisper model (${WHISPER_MODEL})`, 'download ggml-base.en.bin from huggingface.co/ggerganov/whisper.cpp into ~/.cache/whisper/');
    line(spawnSync(PHONON_PY, ['-c', 'import ptts, soundfile'], { stdio: 'ignore', env }).status === 0, `phonon python (${PHONON_PY})`, 'pip install ptts==0.10.0 soundfile into a venv at ~/.cache/phonon/venv, or set PHONON_PY (the model, 65 MB, downloads itself the first time)');
    if (process.env.KOKORO_PY) line(pyOK(KOKORO_PY), `kokoro python (${KOKORO_PY}), only for --engine kokoro`, 'pip install kokoro-onnx soundfile (or set KOKORO_PY to a python that has them)');
    if (process.env.KOKORO_PY) line(exists(path.join(KOKORO_DIR, 'models', 'kokoro-v1.0.onnx')) && exists(path.join(KOKORO_DIR, 'voices', 'voices-v1.0.bin')), `kokoro model files (${KOKORO_DIR})`, 'download kokoro-v1.0.onnx and voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx releases into <KOKORO_DIR>/models and <KOKORO_DIR>/voices');
    if (pw && exists(pw.chromium.executablePath())) {
      const args = WIN ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu', '--ignore-gpu-blocklist'];
      const b = await pw.chromium.launch({ args }); const p = await b.newPage();
      const r = await p.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'none'; const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); });
      await b.close();
      const soft = /swiftshader|llvmpipe|software|none/i.test(r);
      console.log(`  ${soft ? 'slow   ' : 'ok     '} WebGL: ${r}${soft ? '  (software rendering: correct but slower)' : ''}`);
    }
    console.log(ok ? 'all good' : 'fix the MISSING lines above'); process.exit(ok ? 0 : 1);
  }
  case 'new': {
    const dest = path.resolve(rest[0] || ''); if (!rest[0]) { console.error('usage: shadow-puppet new <piece-dir> [--from archimedes-crown]'); process.exit(2); }
    const from = opt('from') ? path.join(SKILL, 'examples', opt('from')) : path.join(SKILL, 'templates', 'starter');
    if (exists(dest)) { console.error(`${dest} already exists`); process.exit(1); }
    fs.cpSync(from, dest, { recursive: true, filter: (s) => !/[\\/](renders|frames-[^\\/]*)$/.test(s) });
    console.log(`new piece: ${dest} (from ${path.relative(SKILL, from)}). Next: edit voice/script.json, then: shadow-puppet voice ${rest[0]}`); break;
  }
  case 'voice': {
    const piece = rest[0]; if (!piece) { console.error('usage: shadow-puppet voice <piece> [--voice Preston] [--speed 1.15] [--only ids] [--engine phonon|kokoro]'); process.exit(2); }
    // a line taken again (--only) keeps the engine and the voice of the other lines; script.json remembers them. Voiced pieces from before Dec 24, 2026 don't say it: they are Kokoro ones
    const SJ = path.join(piece, 'voice', 'script.json'), S0 = JSON.parse(fs.readFileSync(SJ, 'utf8').replace(/^\uFEFF/, '')), only = opt('only');
    const had = S0.engine ?? (S0.lines.some((L) => L.file) ? 'kokoro' : null), keep = only && had ? S0 : {}, engine = opt('engine', only && had ? had : 'phonon');
    const E = { phonon: { py: PHONON_PY, tool: 'phonon_lines.py', voice: 'Preston' }, kokoro: { py: KOKORO_PY, tool: 'kokoro_lines.py', voice: 'am_michael' } }[engine];
    if (!E) { console.error('--engine phonon or --engine kokoro'); process.exit(2); }
    if (only && had && had !== engine) { console.error(`the other lines of this piece are ${had} takes: run the whole voice step, or leave --engine away`); process.exit(2); }
    const voice = opt('voice', keep.voice ?? E.voice), speed = String(opt('speed', keep.speed ?? '1.15'));
    if (run(E.py, ['-u', path.join(T, E.tool), piece, '--voice', voice, '--speed', speed, ...(opt('seed') ? ['--seed', opt('seed')] : []), ...(only ? ['--only', only] : [])])) process.exit(1);
    if (!only) { const S = JSON.parse(fs.readFileSync(SJ, 'utf8')); Object.assign(S, { engine, voice, speed: Number(speed) }); fs.writeFileSync(SJ, JSON.stringify(S, null, 1)); }
    if (node('voice.mjs', [piece])) process.exit(1);
    process.exit(node('align.mjs', [piece]));
  }
  case 'still': case 'check': case 'export':
    process.exit(node('render.mjs', [cmd, ...rest]));
  default:
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 11).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
}

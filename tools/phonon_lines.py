"""Free local voice: Phonon 31m (ptts) takes, one wav per script line. Same arguments and same files as kokoro_lines.py.
usage: python tools/phonon_lines.py pieces/<name> [--voice Preston] [--speed 1.15] [--only id1,id2] [--seed 0]
Writes <piece>/voice/<id>.wav (24 kHz mono, silence trimmed) and sets "file" on each line in script.json.
--voice  Preston, Miles, Juniper, Sterling, Micah or any other English Phonon voice. A Kokoro name such as am_michael (the
         skills always pass one) becomes Preston, or Juniper for a female one; the PHONON_VOICE variable picks another voice.
--speed  on Kokoro's scale, so a skill can keep its number: 1.15 is Phonon's natural pace. It works from 0.98 to 1.50.
--seed   the same seed gives the same take; another number gives another reading (with --only, a retake of one line).
A line in script.json may set its own "voice", "speed" or "seed"; "say" is spoken instead of "text".
Any Python can run it: it restarts itself in ~/.cache/phonon/venv (PHONON_PY names another Python). Use ptts==0.10.0:
Windows Smart App Control blocked 0.10.1. The model is pinned to the 31m English one (Apache 2.0, voices too); the 40m
models are CC BY-NC, so don't switch to them."""
import json, os, re, subprocess, sys
try:
    import ptts
except ImportError as e:
    py = os.environ.get('PHONON_PY') or os.path.expanduser('~/.cache/phonon/venv/' + ('Scripts/python.exe' if os.name == 'nt' else 'bin/python'))
    if os.environ.get('PHONON_CHILD') or not os.path.exists(py):
        sys.exit(f'Phonon did not load in {sys.executable}: {e}\nfix: {py} -m pip install ptts==0.10.0 soundfile')
    env = {k: v for k, v in os.environ.items() if k not in ('PYTHONHOME', 'PYTHONPATH')}
    sys.exit(subprocess.run([py, os.path.abspath(__file__), *sys.argv[1:]], env={**env, 'PHONON_CHILD': '1', 'PYTHONUTF8': '1'}).returncode)
import numpy as np, soundfile as sf
MODEL = 'hf://gradium/phonon-31m-en@92741c5b07d085ff840e26fea8ce43110b87852f'
VOICES = 'hf://gradium/phonon-voices@48cc4f312168a83651a71485b58640f09ad4bc36'
a = sys.argv[1:]; piece = a[0]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
voice, speed, only, seed = opt('--voice', 'am_michael'), float(opt('--speed', '1.15')), opt('--only', ''), int(opt('--seed', '0'))
note = lambda s: print('note: ' + s, file=sys.stderr, flush=True)
# measured: speech gets this much faster or slower at each duration_delta (Preston, Miles and Juniper, two texts)
RATE = [.849, .873, .891, .927, .962, 1, 1.032, 1.094, 1.150, 1.204, 1.256, 1.302]
DELTA = [.5, .3, .2, .1, .05, 0, -.05, -.1, -.2, -.3, -.4, -.5]
def pick(v):
    if not re.fullmatch(r'[a-z]{2}_[a-z]+', v): return v
    p = os.environ.get('PHONON_VOICE') or ('Juniper' if v[1] == 'f' else 'Preston')
    if v not in told: told.add(v); note(f'{v} is a Kokoro voice, using Phonon {p}')
    return p
def pace(s):
    want = s / 1.15
    if not RATE[0] <= want <= RATE[-1]: note(f'speed {s} is outside what Phonon can do (0.98 to 1.50), using the nearest')
    d = float(np.interp(want, RATE, DELTA)); return {'duration_delta': round(d, 3)} if d else {}
def trim(x, sr):   # Kokoro's takes come trimmed; Phonon leaves 0.6 s at the end, with a hiss 57 dB under the voice on short lines
    w = sr // 100; e = np.array([np.sqrt((x[i:i + w] ** 2).mean()) for i in range(0, len(x) - w + 1, w)]); on = np.nonzero(e > e.max() * 10 ** -2.5)[0]
    x = x[max(0, on[0] * w - sr * 3 // 100):(on[-1] + 1) * w + sr * 8 // 100].copy(); f = sr // 200; r = np.linspace(0, 1, f, dtype=x.dtype)
    x[:f] *= r; x[-f:] *= r[::-1]; return x
told = set()
ptts.set_num_threads(1)   # more threads give a different reading each time, even with the same seed
tts = ptts.TTS(MODEL, lang='en', quant='q8', voice_catalog=VOICES)
sp = os.path.join(piece, 'voice', 'script.json'); S = json.load(open(sp, encoding='utf-8-sig')); sr = tts.sample_rate
for L in S['lines']:
    if L['id'] == 'voice': sys.exit('a line id cannot be "voice" (voice/voice.wav is the assembled track); rename it')
    if only and L['id'] not in only.split(','): continue
    text = L.get('say', L['text'])
    tts.set_conditions(pace(float(L.get('speed', speed))))
    s = trim(tts.synth(text, voice=pick(L.get('voice', voice)), seed=int(L.get('seed', seed))), sr)
    sf.write(os.path.join(piece, 'voice', L['id'] + '.wav'), s, sr); L['file'] = L['id'] + '.wav'
    print(f"{L['id']}: {len(s)/sr:.2f}s  {len(text.split())/(len(s)/sr):.2f} w/s", flush=True)
json.dump(S, open(sp, 'w'), indent=1)

"""Kokoro-82M narration voice (kokoro-onnx), with pronunciation fixes.

Settings come from environment variables, with these defaults:
  KOKORO_MODEL_DIR  models/   (kokoro-v1.0.onnx and voices-v1.0.bin)
  KOKORO_VOICE      af_heart
  KOKORO_SPEED      0.95

Check a word's phonemes:  python pipeline/voicelib.py --phonemes "Ximena Catrone"
"""
import os, re, sys, subprocess, tempfile, importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = Path(os.environ.get('KOKORO_MODEL_DIR', ROOT / 'models'))
VOICE = os.environ.get('KOKORO_VOICE', 'af_heart')
SPEED = float(os.environ.get('KOKORO_SPEED', '0.95'))

def _load(path):
    if not Path(path).is_file(): return None
    spec = importlib.util.spec_from_file_location(Path(path).stem + '_pron', path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

_shared = _load(Path(__file__).with_name('pronunciations.py'))
# run.py copies modules/<slug>/pronunciations.py into the work folder as module_pronunciations.py
_mod = _load(Path.cwd() / 'module_pronunciations.py')
def _get(name):
    out = []
    for m in (_mod, _shared):
        if m is not None: out += list(getattr(m, name, []))
    return out
TEXT, WORDS, PHONEMES = _get('TEXT'), _get('WORDS'), _get('PHONEMES')
CHECKS = {}
for m in (_shared, _mod):
    if m is not None: CHECKS.update(getattr(m, 'CHECKS', {}))

_tts = None
def tts():
    global _tts
    if _tts is None:
        from kokoro_onnx import Kokoro
        onnx, voices = MODEL_DIR / 'kokoro-v1.0.onnx', MODEL_DIR / 'voices-v1.0.bin'
        if not onnx.is_file() or not voices.is_file():
            sys.exit(f'Kokoro model files not found in {MODEL_DIR}. See README, "Get the voice model".')
        _tts = Kokoro(str(onnx), str(voices))
    return _tts

def spoken(s):
    """Return the text the voice should read. Captions keep the original."""
    s = re.sub(r'\bMrs\.\s+', 'Missus ', s); s = re.sub(r'\bMs\.\s+', 'Mizz ', s)
    for a, b in TEXT: s = s.replace(a, b)
    for a, b in WORDS: s = re.sub(r'\b' + re.escape(a) + r'\b', b, s)
    s = s.replace('SΔs', 'S deltas').replace('SΔ', 'S delta').replace('S-delta', 'S delta')
    s = re.sub(r'\bSD\b', 'S D', s)
    s = re.sub(r'\bDr\.\s+', 'Doctor ', s).replace("'no'", 'no').replace("'later.'", 'later.').replace('R B Ts', 'R B Tees')
    return s.replace('"', '')

def phonemes(text):
    t = spoken(text)
    ph = tts().tokenizer.phonemize(t, 'en-us')
    for word, expect in CHECKS.items():
        if word in t: assert expect in ph, f'{word}: expected {expect!r} in {ph!r}; update pronunciations.py'
    for a, b in PHONEMES: ph = ph.replace(a, b)
    return ph

def synth(text):
    a, sr = tts().create(phonemes(text), voice=VOICE, speed=SPEED, lang='en-us', is_phonemes=True)
    return a, sr

def say(text, path):
    """Render text to an MP3 clip, one sentence at a time with short pauses."""
    import numpy as np, soundfile as sf
    parts = [p for p in re.split(r'(?<!\bMr\.)(?<!\bMs\.)(?<!\bMrs\.)(?<!\bDr\.)(?<=[.:?!])\s+', text) if p.strip()]
    ch = []
    for p in parts:
        a, sr = synth(p); ch += [a, np.zeros(int(sr * 0.3), dtype=a.dtype)]
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, 'clip.wav'); sf.write(wav, np.concatenate(ch), sr)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '64k', path], check=True)

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--phonemes':
        t = ' '.join(sys.argv[2:]); print('spoken:  ', spoken(t)); print('phonemes:', phonemes(t))
    else:
        print(__doc__)

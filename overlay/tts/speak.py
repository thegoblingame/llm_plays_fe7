"""Turns commentary into speech for the stream overlay. Started by overlay/speech.mjs.

Reads one JSON object per line on stdin, {"id": 7, "text": "...", "out": "C:/.../3.wav"}, and
answers each with one on stdout: {"id": 7, "ok": true, "seconds": 12.3} or {"id", "ok", "error"}.
Exits when stdin closes, so it never outlives the overlay server.

voice.txt names the voice and is read again for every line, so it can be changed mid-stream:
    kokoro:am_michael        any Kokoro voice (am_* / af_* American, bm_* / bf_* British)
    piper:en_US-ryan-high    any Piper voice whose .onnx and .onnx.json are in models/
say_as.json respells words the voices get wrong. By hand:
    .venv/Scripts/python speak.py "Some text" out.wav [voice]
"""
import json
import re
import sys
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODELS = HERE / "models"
DEFAULT_VOICE = "kokoro:am_michael"
THREADS = 4  # leave the rest of the CPU to the emulator and OBS

# Game shorthand, as it should be read out. Applied in order.
RULES = [
    (r"\bCh(?:apter)?\.\s*(?=\d)", "Chapter "),
    (r"\bLv\.?\s*(?=\d)", "level "),
    (r"(\d+)\s*/\s*(\d+)", r"\1 of \2"),
    (r"(\d+)\s*[x×]\s*(\d+)", r"\1 times \2"),
    (r"\s*(?:->|→)\s*", " to "),
    (r"~\s*(?=\d)", "about "),
    (r"\bE?XP\b", "experience"),
    (r"\bDef\b", "defense"), (r"\bRes\b", "resistance"), (r"\bStr\b", "strength"),
    (r"\bSpd\b", "speed"), (r"\bSkl\b", "skill"), (r"\bAtk\b", "attack"),
    (r"[*_`#]", ""),
]


def speakable(text):
    for pattern, spoken in RULES:
        text = re.sub(pattern, spoken, text)
    try:
        words = json.loads((HERE / "say_as.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        words = {}
    for word, spoken in words.items():
        text = re.sub(rf"\b{re.escape(word)}\b", lambda _m, s=spoken: s, text)
    return re.sub(r"\s+", " ", text).strip()


_kokoro = None
_piper = {}


def synthesize(text, voice, out):
    """Write `text` to the WAV file `out`; return its length in seconds."""
    engine, _, name = voice.partition(":")
    text = speakable(text)
    if engine == "kokoro":
        global _kokoro
        import numpy as np
        if _kokoro is None:
            import onnxruntime as ort
            from kokoro_onnx import Kokoro
            options = ort.SessionOptions()
            options.intra_op_num_threads = THREADS
            options.inter_op_num_threads = 1
            session = ort.InferenceSession(str(MODELS / "kokoro-v1.0.onnx"), options, providers=["CPUExecutionProvider"])
            _kokoro = Kokoro.from_session(session, str(MODELS / "voices-v1.0.bin"))
        audio, rate = _kokoro.create(text, voice=name, speed=1.0, lang="en-gb" if name.startswith("b") else "en-us")
        pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes()
        with wave.open(out, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(pcm)
    elif engine == "piper":
        if name not in _piper:
            from piper_tts import PiperVoice
            _piper[name] = PiperVoice.load(str(MODELS / f"{name}.onnx"))
        with wave.open(out, "wb") as w:
            _piper[name].synthesize_wav(text, w)
    else:
        raise ValueError(f"voice '{voice}' should start with kokoro: or piper:")
    with wave.open(out, "rb") as w:
        return round(w.getnframes() / w.getframerate(), 1)


def current_voice():
    try:
        return (HERE / "voice.txt").read_text(encoding="utf-8-sig").split()[0]
    except (OSError, IndexError):
        return DEFAULT_VOICE


def say(text, out):
    """A bad voice.txt should cost the chosen voice, not the commentary."""
    voice = current_voice()
    try:
        return synthesize(text, voice, out)
    except Exception as e:
        if voice == DEFAULT_VOICE:
            raise
        print(f"voice '{voice}' failed ({e}); using {DEFAULT_VOICE}", file=sys.stderr, flush=True)
        return synthesize(text, DEFAULT_VOICE, out)


def main():
    if len(sys.argv) > 2:
        print(synthesize(sys.argv[1], sys.argv[3] if len(sys.argv) > 3 else current_voice(), sys.argv[2]), "seconds")
        return
    sys.stdin.reconfigure(encoding="utf-8")
    replies = sys.stdout
    sys.stdout = sys.stderr  # nothing a library prints may land among the replies
    for line in sys.stdin:
        job = json.loads(line)
        try:
            reply = {"id": job["id"], "ok": True, "seconds": say(job["text"], job["out"])}
        except Exception as e:
            reply = {"id": job["id"], "ok": False, "error": f"{type(e).__name__}: {e}"}
        replies.write(json.dumps(reply) + "\n")
        replies.flush()


if __name__ == "__main__":
    main()

"""Piper 1.9.2, Russian Dmitri medium. Build narration without a web speech service."""

from scripts import SHORTS
from pathlib import Path
import wave, sys
from piper_tts import PiperVoice, SynthesisConfig
import numpy as np
from hashlib import sha256

OUT = Path("/tmp/dub")
voice = PiperVoice.load(OUT / "dmitri.onnx")
folder = Path(__file__).parent / "voice"
folder.mkdir(exist_ok=True)
for key in sys.argv[1:] or SHORTS:
    if key == "story":
        import runpy

        runpy.run_module("story_voice", run_name="__main__")
        continue
    _, _, edits, lines = SHORTS[key]
    duration = sum(e[2] for e in edits)
    rate = 22050
    audio = np.zeros(round(duration * rate))
    subs = ["WEBVTT", ""]

    def fmt(t):
        m, s = divmod(t, 60)
        return f"00:{int(m):02}:{s:06.3f}"

    for i, (start, text) in enumerate(lines):
        end = lines[i + 1][0] if i + 1 < len(lines) else duration
        spoken = (
            text.replace("Ронин", "Ро́нин")
            .replace("ронина", "ро́нина")
            .replace("Ая ", "А́я ")
        )
        tmp = OUT / (sha256(spoken.encode()).hexdigest()[:16] + ".wav")
        if not tmp.exists():
            with wave.open(str(tmp), "wb") as w:
                voice.synthesize_wav(
                    spoken,
                    w,
                    syn_config=SynthesisConfig(
                        length_scale=0.94, noise_scale=0.48, noise_w_scale=0.29
                    ),
                )
        with wave.open(str(tmp)) as w:
            x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(float)
        active = np.flatnonzero(abs(x) > 170)
        x = x[max(0, active[0] - 900) : active[-1] + 1600]
        limit = end - start - 0.12
        if len(x) > rate * limit:
            import subprocess

            speed = len(x) / (rate * limit)
            print(key, i, round(speed, 2), text, flush=True)
            data = subprocess.check_output(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-f",
                    "s16le",
                    "-ar",
                    str(rate),
                    "-i",
                    "-",
                    "-af",
                    f"atempo={speed:.5f}",
                    "-f",
                    "s16le",
                    "-",
                ],
                input=x.astype("<i2").tobytes(),
            )
            x = np.frombuffer(data, dtype="<i2").astype(float)
        offset = round((start + 0.04) * rate)
        x = x[: round((end - start - 0.05) * rate)]
        x[-120:] *= np.linspace(1, 0, 120)
        x = x / max(1, np.sqrt(np.mean(x * x)))
        audio[offset : offset + len(x)] = np.tanh(0.205 * x) * 29800
        subs.extend(
            [f"{fmt(start)} --> {fmt(min(end-.02,start+len(x)/rate+.23))}", text, ""]
        )
    (folder / (key + ".vtt")).write_text("\n".join(subs))
    with wave.open(str(folder / (key + ".wav")), "wb") as out:
        out.setparams((1, 2, rate, 0, "NONE", ""))
        out.writeframes(audio.astype("<i2").tobytes())
    print(key, "ready", flush=True)

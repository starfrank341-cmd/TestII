"""Direct Dmitri's performance. A slower reading with intact gaps, no time compression."""

import hashlib
from subprocess import run
from pathlib import Path
import wave
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig
from parselmouth import Sound
from parselmouth.praat import call
from scripts import SHORTS

work = Path("/tmp/dub")
dest = Path(__file__).parent / "voice"
voice = PiperVoice.load(work / "dmitri.onnx")
rate = voice.config.sample_rate
# Settings by line: length multiplier, pitch contour (semitones), relative level.
directions = {
    0: (1.05, (-0.8, -0.4, 1.3), 1),
    2: (1.13, (0.3, 1.4, -0.3), 1.12),
    4: (1.05, (0.5, 1.3, 0.5), 1.05),
    5: (1.08, (-0.3, 0.4, 1), 0.93),
    6: (1.1, (0.2, 1.3, 0.1), 1.08),
    7: (1.17, (0.5, 1.3, -1), 1.12),
    13: (1.17, (0.2, 1.2, -0.4), 1.07),
    17: (1.05, (0.1, 1.35, 0.2), 1.08),
    20: (1.11, (-0.8, -0.2, -1), 0.95),
    21: (1.10, (-0.3, 0.2, -0.9), 0.98),
    22: (1.2, (0.6, 1.7, -0.1), 1.17),
    23: (1.17, (-0.2, 0.7, -0.5), 1.02),
}


def phrase(text, i):
    tempo, contour, level = directions.get(i, (1.14, None, 1))
    spoken = (
        text.replace("«", "")
        .replace("»", "")
        .replace("Алый ронин", "А́лый, ро́нин")
        .replace("хор теней", "хор, тене́й")
        .replace("спины", "спины́")
        .replace("зеркало", "зе́ркало")
    )
    cfg = SynthesisConfig(length_scale=tempo, noise_scale=0.40, noise_w_scale=0.22)
    path = work / (
        "story-"
        + hashlib.sha256((spoken + str(cfg)).encode()).hexdigest()[:16]
        + ".wav"
    )
    if not path.exists():
        with wave.open(str(path), "wb") as w:
            voice.synthesize_wav(spoken, w, syn_config=cfg)
    with wave.open(str(path)) as w:
        x = (
            np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(float)
            / 32768
        )
    active = np.flatnonzero(abs(x) > 0.003)
    x = x[max(0, active[0] - 960) : active[-1] + 2600]
    if contour:
        # Adjust the voiced pitch tier only, keeping consonants and timing.
        m = call(Sound(x, rate), "To Manipulation", 0.01, 70, 380)
        tier = call(m, "Extract pitch tier")
        count = call(tier, "Get number of points")
        for j in range(1, count + 1):
            t = call(tier, "Get time from index", j)
            f = call(tier, "Get value at index", j)
            delta = np.interp(t * rate / len(x), [0, 0.55, 1], contour)
            call(tier, "Remove point", j)
            call(tier, "Add point", t, f * 2 ** (delta / 12))
        call([m, tier], "Replace pitch tier")
        x = call(m, "Get resynthesis (overlap-add)").values[0].copy()
    x[:120] *= np.linspace(0, 1, 120)
    x[-250:] *= np.linspace(1, 0, 250)
    return 0.94 * np.tanh(x * level * 0.178 / np.sqrt(np.mean(x * x)))


def stamp(t):
    return f"00:00:{t:06.3f}"


_, _, edits, lines = SHORTS["story"]
duration = sum(e[2] for e in edits)
track = np.zeros(round(duration * rate))
captions = ["WEBVTT", ""]
ok = True
for i, (start, text) in enumerate(lines):
    end = lines[i + 1][0] if i + 1 < len(lines) else duration
    x = phrase(text, i)
    stop = start + len(x) / rate
    print(i, round(end - stop, 2), text, flush=True)
    ok &= end - stop > 0.08
    j = round(start * rate)
    track[j : j + len(x)] = x
    captions.extend(
        [stamp(start) + " --> " + stamp(min(end - 0.03, stop + 0.17)), text, ""]
    )
if not ok:
    raise ValueError("Move the cues to leave at least 80 ms between takes.")
(dest / "story.vtt").write_text("\n".join(captions))
with wave.open(str(dest / "story.wav"), "wb") as w:
    w.setparams((1, 2, rate, 0, "NONE", ""))
    w.writeframes((track * 32767).astype("<i2").tobytes())

run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        str(dest / "story.wav"),
        "-b:a",
        "160k",
        str(dest / "story.mp3"),
    ],
    check=True,
)

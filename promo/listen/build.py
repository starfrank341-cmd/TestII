"""Make five matched Russian samples in a separate directory from the game media."""

from pathlib import Path
from hashlib import sha256
from subprocess import run
import io
import json
import sys
import wave
import numpy as np
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parent
SR = 48000
LENGTH = 10
LINES = [
    (0.12, "Это п+ервый босс +Алого р+онина.", (2.1, 4.0)),
    (2.45, "Он брос+ается вперёд.", (5.0, 6.36)),
    (4.35, "Я ухож+у в ст+орону.", (6.49, 8.0)),
    (6.15, "У б+осса од+иннадцать.", (10.36, 11.6)),
    (7.95, "У мен+я одн+о с+ердце!", (11.98, 13.38)),
]
ORDER = ["eugene", "kseniya", "aidar", "denis", "original"]


def pcm(w):
    return (
        np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(float) / 32768
    )


def parts(model_dir):
    import torch
    from piper_tts import PiperVoice, SynthesisConfig

    torch.set_num_threads(3)
    torch.manual_seed(42)
    file = model_dir / "v5_6_ru.pt"
    assert (
        sha256(file.read_bytes()).hexdigest()
        == "04cc9b1d08ce38bcaa9d02c488d80d3e6806d17f7eaa7c95982f36a3cbf50b2e"
    )
    model = torch.package.PackageImporter(str(file)).load_pickle("tts_models", "model")
    for voice in ORDER[:3]:
        yield voice, [
            model.apply_tts(
                text=t,
                speaker=voice,
                sample_rate=SR,
                put_accent=False,
                put_stress_homo=False,
            ).numpy()
            for _, t, _ in LINES
        ]
    piper = PiperVoice.load(model_dir / "denis.onnx")
    samples = []
    for _, text, _ in LINES:
        for ch in "аеёиоуыэюяА":
            text = text.replace("+" + ch, ch + "\u0301")
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            piper.synthesize_wav(
                text,
                w,
                syn_config=SynthesisConfig(
                    length_scale=1, noise_scale=0.46, noise_w_scale=0.29
                ),
            )
        buf.seek(0)
        with wave.open(buf, "rb") as w:
            samples.append(resample_poly(pcm(w), SR, w.getframerate()))
    yield "denis", samples
    with wave.open(str(ROOT.parent / "voice" / "boss.wav"), "rb") as w:
        ref = resample_poly(pcm(w), SR, w.getframerate())
    yield "original", [ref[round(a * SR) : round(b * SR)] for _, _, (a, b) in LINES]


def render(name, samples):
    sound = np.zeros(SR * LENGTH)
    for (time, _, _), x in zip(LINES, samples, strict=True):
        active = np.flatnonzero(abs(x) > 0.004)
        x = x[max(0, active[0] - 1800) : active[-1] + 4200].copy()
        print(name, time, round(len(x) / SR, 3), flush=True)
        start = round(time * SR)
        assert not np.any(sound[start - 2400 : start + len(x)])
        x[:240] *= np.linspace(0, 1, 240)
        x[-480:] *= np.linspace(1, 0, 480)
        sound[start : start + len(x)] = x * 0.1 / np.sqrt(np.mean(x * x))
    args = [
        "ffmpeg",
        "-v",
        "error",
        "-f",
        "f32le",
        "-ar",
        str(SR),
        "-ac",
        "1",
        "-i",
        "-",
        "-af",
    ]
    # Round off very brief peaks before measuring the whole clip.
    sound = 0.6 * np.tanh(sound / 0.6)
    raw = sound.astype("<f4").tobytes()
    target = "loudnorm=I=-17.6:TP=-1:LRA=7"
    stats = run(
        args[:2]
        + ["info"]
        + args[3:]
        + [target + ":print_format=json", "-f", "null", "-"],
        input=raw,
        capture_output=True,
        check=True,
    )
    m = json.loads(
        stats.stderr[stats.stderr.rfind(b"{") : stats.stderr.rfind(b"}") + 1]
    )
    # Apply the same integrated loudness without time stretching or dynamic gain.
    gain = -17.6 - float(m["input_i"])
    assert float(m["input_tp"]) + gain < -0.75
    return (sound * 10 ** (gain / 20)).astype("<f4").tobytes()


def encode(name, raw):
    run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ac",
            "1",
            "-ar",
            str(SR),
            "-i",
            "-",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "160k",
            str(ROOT / (name + ".mp3")),
        ],
        input=raw,
        check=True,
    )


if __name__ == "__main__":
    clips = []
    for name, samples in parts(Path(sys.argv[1])):
        audio = render(name, samples)
        encode(name, audio)
        clips.append(audio)
    encode("all", b"".join(clips))

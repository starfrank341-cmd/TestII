"""Verify the spoken segments, loudness and order in the comparison MP3."""

from subprocess import check_output, run
import json
import numpy as np
from build import ROOT, LENGTH, SR, ORDER, LINES


def read(name):
    command = ["ffmpeg", "-hide_banner", "-i", str(ROOT / (name + ".mp3"))]
    data = check_output(command + ["-v", "error", "-f", "f32le", "-"])
    out = run(
        command + ["-af", "loudnorm=print_format=json", "-f", "null", "-"],
        capture_output=True,
        check=True,
    )
    stats = json.loads(out.stderr[out.stderr.rfind(b"{") : out.stderr.rfind(b"}") + 1])
    loudness = float(stats["input_i"])
    print(name, loudness, "LUFS", stats["input_tp"], "dBTP")
    assert float(stats["input_tp"]) < -0.5
    return np.frombuffer(data, "<f4"), loudness


if __name__ == "__main__":
    combined, _ = read("all")
    n = LENGTH * SR
    assert len(combined) == n * len(ORDER)
    levels = []
    for i, name in enumerate(ORDER):
        clip, loudness = read(name)
        levels.append(loudness)
        assert len(clip) == n
        assert np.corrcoef(clip, combined[i * n : (i + 1) * n])[0, 1] > 0.99
        for start, _, _ in LINES:
            assert np.std(clip[round(start * SR) : round((start + 0.75) * SR)]) > 0.015
    assert max(levels) - min(levels) < 0.6

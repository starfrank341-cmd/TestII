"""Package ready-to-use media without private saves or local machine paths."""

from pathlib import Path
from scripts import SHORTS
from zipfile import ZipFile, ZipInfo

folder = Path(__file__).resolve().parent
items = [
    *(key + ".mp4" for key in SHORTS if key != "trailer"),
    *("voice/" + key + "." + ext for key in SHORTS for ext in ["wav", "vtt"]),
    "posts.txt",
    "sessions.csv",
    "../play/cover.jpg",
    "../play/avatar.png",
    "../play/first-sun.png",
    "../play/trailer.mp4",
]
with ZipFile(folder / "kit.zip", "w") as archive:
    for name in items:
        file = folder / name
        archive.writestr(ZipInfo(file.name), file.read_bytes())
with ZipFile(folder / "kit.zip") as archive:
    assert archive.testzip() is None
    print(archive.namelist())

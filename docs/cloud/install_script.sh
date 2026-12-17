#!/bin/bash
set -eu
cd /workspace/TestII
test -e index.html && test -e bundle.py && test -e smoke.py
command -v chromium
command -v curl
command -v unzip
command -v java
command -v node
java --list-modules | grep '^jdk.compiler@'
python3 -c 'from playwright.sync_api import sync_playwright; import numpy'
export ANDROID_HOME=/workspace/.ronin-sdk
python3 - <<'PY'
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib, os, subprocess
sdk = Path(os.environ["ANDROID_HOME"])
archives = [
  ("platform-36_r02.zip","37607369a28c5b640b3a7998868d45898ebcb777565a0e85f9acf36f29631d2e","android-36","platforms/android-36"),
  ("build-tools_r36_linux.zip","5d9ac77fb6ff43d9da518a337b4fcf8f9097113df531d99ccefe80ef7ce8250b","android-16","build-tools/36.0.0"),
  ("platform-tools_r37.0.4-linux.zip","dc3b78d8707b2163a510bc6a4715315e7735df71282d5112544fceeb96ad9ec8","platform-tools","platform-tools"),
]
for name, sha256, source, dest in archives:
    package = sdk / dest
    if package.exists():
        continue
    package.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=sdk) as root:
        path = Path(root) / name
        subprocess.run(["curl","-fsSL","--retry","3","--max-time","450",
                        "https://dl.google.com/android/repository/"+name,"-o",str(path)],check=True)
        if hashlib.sha256(path.read_bytes()).hexdigest() != sha256:
            raise RuntimeError("Bad SHA-256 for "+name)
        subprocess.run(["unzip","-q",str(path),"-d",root],check=True)
        (Path(root)/source).rename(package)
PY
test -s "$ANDROID_HOME/platforms/android-36/android.jar"
"$ANDROID_HOME/build-tools/36.0.0/aapt2" version
"$ANDROID_HOME/build-tools/36.0.0/d8" --version
"$ANDROID_HOME/build-tools/36.0.0/apksigner" version
"$ANDROID_HOME/platform-tools/adb" version

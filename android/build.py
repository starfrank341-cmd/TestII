"""Build and sign an offline APK with Android SDK tools, a JDK and Python 3."""

import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SDK = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT", ""))
TOOLS = SDK / "build-tools/36.0.0"
ANDROID = SDK / "platforms/android-36/android.jar"
OUT = ROOT / "dist/ronin.apk"


def run(*args):
    subprocess.run([str(x) for x in args], check=True)


def assets():
    """Package the same sources as the web entry point, without base64 expansion."""
    names = {"index.html", "art/OFL.txt"}
    pattern = r"(?:(?:art|music)/[\w-]+\.(?:webp|mp3|svg|woff2)|[\w-]+\.(?:css|js))"
    html = (ROOT / "index.html").read_text()
    names.update(re.findall(r'(?:src|href)="([\w./-]+)"', html))
    for file in list(names):
        if file.endswith((".css", ".js")):
            names.update(
                re.findall(
                    r"(?:art|music)/[\w-]+\.(?:webp|mp3|svg|woff2)",
                    (ROOT / file).read_text(),
                )
            )
    for name in sorted(names):
        if name not in ("index.html", "art/OFL.txt") and not re.fullmatch(
            pattern, name
        ):
            raise ValueError(f"Unexpected asset: {name}")
        yield name, (ROOT / name).read_bytes()


def build(temp, key, password):
    if not ANDROID.exists() or not (TOOLS / "aapt2").exists():
        raise SystemExit(
            "Set ANDROID_HOME to an SDK with platforms;android-36 and build-tools;36.0.0"
        )
    if not key.is_file() or not password.is_file():
        raise SystemExit("Missing signing files. See android/README.md")
    if ROOT in key.parents or ROOT in password.parents:
        raise SystemExit("Keep the signing key and password outside this repository.")
    resources = temp / "resources.zip"
    unsigned = temp / "unsigned.apk"
    aligned = temp / "aligned.apk"
    classes = temp / "classes"
    classes.mkdir()
    run(TOOLS / "aapt2", "compile", "--dir", HERE / "res", "-o", resources)
    run(
        TOOLS / "aapt2",
        "link",
        "--manifest",
        HERE / "AndroidManifest.xml",
        "-I",
        ANDROID,
        "-o",
        unsigned,
        resources,
    )
    javac = (
        ["javac"]
        if shutil.which("javac")
        else ["java", "-m", "jdk.compiler/com.sun.tools.javac.Main"]
    )
    run(
        *javac,
        "-encoding",
        "UTF-8",
        "-source",
        "8",
        "-target",
        "8",
        "-Xlint:-options",
        "-bootclasspath",
        os.pathsep.join(map(str, [TOOLS / "core-lambda-stubs.jar", ANDROID])),
        "-d",
        classes,
        *sorted((HERE / "src").glob("*.java")),
    )
    run(
        TOOLS / "d8",
        "--release",
        "--lib",
        ANDROID,
        "--min-api",
        "26",
        "--output",
        temp,
        *sorted(classes.rglob("*.class")),
    )
    with ZipFile(unsigned, "a") as z:
        z.writestr(
            ZipInfo("classes.dex"),
            (temp / "classes.dex").read_bytes(),
            compress_type=ZIP_DEFLATED,
        )
        for name, data in assets():
            method = (
                ZIP_STORED
                if name.endswith((".mp3", ".webp", ".woff2"))
                else ZIP_DEFLATED
            )
            z.writestr(ZipInfo("assets/" + name), data, compress_type=method)
    run(TOOLS / "zipalign", "-f", "4", unsigned, aligned)
    signed = temp / "ronin.apk"
    run(
        TOOLS / "apksigner",
        "sign",
        "--ks",
        key,
        "--ks-pass",
        "file:" + str(password),
        "--v4-signing-enabled",
        "false",
        "--out",
        signed,
        aligned,
    )
    run(TOOLS / "apksigner", "verify", "--verbose", "--print-certs", signed)
    run(TOOLS / "zipalign", "-c", "4", signed)
    with ZipFile(signed) as apk:
        for name, data in assets():
            if apk.read("assets/" + name) != data:
                raise ValueError(f"Incorrect asset: {name}")
    OUT.parent.mkdir(exist_ok=True)
    shutil.copyfile(signed, OUT)
    checksum = hashlib.sha256(OUT.read_bytes()).hexdigest() + "  " + OUT.name + "\n"
    OUT.with_suffix(".apk.sha256").write_text(checksum)
    print(checksum, end="")


if __name__ == "__main__":
    with TemporaryDirectory() as work:
        build(
            Path(work),
            Path(os.environ["RONIN_KEYSTORE"]).resolve(),
            Path(os.environ["RONIN_PASSWORD_FILE"]).resolve(),
        )

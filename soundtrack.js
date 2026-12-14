"use strict";
const scoresheets = {
  dawn: "music/dawn.mp3",
  maple: "music/maple.mp3",
  moon: "music/moon.mp3",
  gate: "music/gate.mp3",
};
let musicOn = true,
  playingTrack = null,
  requestedTrack = "",
  audioUnlocked = false;
try {
  musicOn =
    localStorage.roninMusic !== "off" &&
    !(localStorage.roninMusic == null && !sound);
} catch {}
function musicIcon() {
  const b = $("#music");
  b.setAttribute("aria-pressed", String(musicOn));
  b.title = b.ariaLabel = musicOn ? "Выключить музыку" : "Включить музыку";
}
function musicLevel(gain, volume, fade) {
  const at = ac.currentTime;
  gain.cancelScheduledValues(at);
  gain.setValueAtTime(gain.value, at);
  gain.linearRampToValueAtTime(volume, at + fade);
}
async function scoreBuffer(key) {
  const url = scoresheets[key];
  let bytes;
  if (url.startsWith("data:")) {
    const raw = atob(url.slice(url.indexOf(",") + 1));
    bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    bytes = bytes.buffer;
  } else bytes = await (await fetch(url)).arrayBuffer();
  return ac.decodeAudioData(bytes);
}
let requestNumber = 0;
async function syncMusic() {
  if (!audioUnlocked || !ac) return;
  const key =
    !musicOn || document.hidden
      ? ""
      : !$("main").hidden
        ? "dawn"
        : hero?.day
          ? "moon"
          : wave === 5
            ? "gate"
            : "maple";
  const level =
    mode === "run"
      ? 0.38
      : mode === "scene"
        ? 0.29
        : !$("main").hidden
          ? 0.34
          : 0.105;
  if (key === requestedTrack) {
    if (playingTrack) musicLevel(playingTrack.volume.gain, level, 0.24);
    return;
  }
  const current = ++requestNumber;
  requestedTrack = key;
  if (playingTrack) {
    const fade = key ? 0.42 : 0.06;
    musicLevel(playingTrack.volume.gain, 0, fade);
    playingTrack.node.stop(ac.currentTime + fade + 0.02);
    playingTrack = null;
  }
  if (!key) return;
  try {
    const buffer = await scoreBuffer(key);
    if (current !== requestNumber) return;
    const node = ac.createBufferSource(),
      volume = ac.createGain();
    node.buffer = buffer;
    node.loop = true;
    volume.gain.value = 0;
    node.connect(volume);
    volume.connect(ac.destination);
    node.onended = () => {
      node.disconnect();
      volume.disconnect();
    };
    playingTrack = { node, volume, key };
    node.start();
    syncMusic();
  } catch (err) {
    if (current === requestNumber) {
      requestedTrack = "";
      console.warn("Музыка недоступна", err);
    }
  }
}
function unlockScore() {
  if (audioUnlocked && ac?.state === "running") return;
  audio();
  audioUnlocked = !!ac;
  syncMusic();
}
$("#music").onclick = () => {
  musicOn = !musicOn;
  musicIcon();
  try {
    localStorage.roninMusic = musicOn ? "on" : "off";
  } catch {}
  unlockScore();
  syncMusic();
};
musicIcon();
addEventListener("pointerdown", unlockScore, true);
addEventListener("click", unlockScore, true);
addEventListener("keydown", unlockScore, true);
document.addEventListener("visibilitychange", syncMusic);

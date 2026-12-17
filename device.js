"use strict";

// The Android shell loads only packaged resources and supplies a system file picker.
const nativeGame = location.origin === "https://appassets.androidplatform.net";
if (nativeGame) {
  touch = true;
  document.body.classList.add("nativeGame");
  $("#expand").hidden = true;
}

function exportJson(name, data) {
  const raw = JSON.stringify(data);
  if (nativeGame) {
    window.prompt(
      name === "ronin-runs.json" ? "ronin:log" : "ronin:export",
      raw,
    );
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([raw], { type: "application/json" }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function androidBack() {
  if (mode === "menu") return false;
  window.dispatchEvent(
    new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }),
  );
  return true;
}

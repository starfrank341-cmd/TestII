"use strict";
const form = document.querySelector("form");
form.querySelector('button[type="submit"]').disabled = false;
const draft = document.querySelector("#draft");
const result = document.querySelector("#result");
const statusLine = draft.querySelector('[role="status"]');
const issue = document.querySelector("#issue");
const note = form.elements.note;
form.addEventListener("input", () => {
  draft.hidden = true;
  note.setCustomValidity("");
  issue.removeAttribute("href");
  statusLine.textContent = "";
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!note.value.trim()) {
    note.setCustomValidity("Напиши пару слов об игре.");
    note.reportValidity();
    return;
  }
  const d = new FormData(form);
  const msg = [
    "Алый ронин 11.1.2 · " + d.get("platform"),
    d.get("wave") ? "Волна " + d.get("wave") : "",
    "Ещё один забег? " + d.get("again"),
    note.value.trim(),
  ]
    .filter(Boolean)
    .join("\n");
  result.value = msg;
  const url = new URL("https://github.com/starfrank341-cmd/TestII/issues/new");
  url.searchParams.set("title", "Отзыв об игре 11.1.2");
  url.searchParams.set("body", msg);
  issue.href = url.href;
  draft.hidden = false;
  result.focus();
  result.scrollIntoView({ block: "center" });
});
document.querySelector("#copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(result.value);
    statusLine.textContent = "Скопировано. Теперь можно отправить автору.";
  } catch {
    result.focus();
    result.select();
    statusLine.textContent =
      "Выделил текст. Скопируй его через меню устройства.";
  }
});

const { ipcRenderer } = require("electron");

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

function report() {
  ipcRenderer.send("input:typing", isTypingTarget(document.activeElement));
}

window.addEventListener("focusin", report, true);
window.addEventListener("focusout", () => setTimeout(report, 0), true);
window.addEventListener("DOMContentLoaded", report);

const view = document.getElementById("view");
const urlLabel = document.getElementById("urlLabel");
const cursorEl = document.getElementById("cursor");

function normalizeUrl(raw) {
  const text = String(raw || "").trim();
  if (!text) return "https://www.google.com";
  if (/^https?:\/\//i.test(text)) return text;
  if (text.includes(" ") || !text.includes(".")) {
    return "https://www.google.com/search?q=" + encodeURIComponent(text);
  }
  return "https://" + text;
}

const params = new URLSearchParams(location.search);
if (params.get("url")) view.src = normalizeUrl(params.get("url"));

function report() {
  window.tvbrowser.report({ url: view.getURL ? view.getURL() : view.src });
}

view.addEventListener("dom-ready", () => {
  if (view.getWebContentsId) window.tvbrowser.guestId(view.getWebContentsId());
  report();
});
view.addEventListener("did-navigate", report);
view.addEventListener("did-navigate-in-page", report);
view.addEventListener("page-title-updated", report);
view.addEventListener("did-navigate", () => {
  urlLabel.textContent = view.getURL();
});
view.addEventListener("did-navigate-in-page", () => {
  urlLabel.textContent = view.getURL();
});

window.tvbrowser.onCommand((cmd, payload = {}) => {
  if (cmd === "navigate") view.src = normalizeUrl(payload.url);
  if (cmd === "back" && view.canGoBack()) view.goBack();
  if (cmd === "forward" && view.canGoForward()) view.goForward();
  if (cmd === "reload") view.reload();
});

window.tvbrowser.onCursor((pos) => {
  cursorEl.classList.add("on");
  cursorEl.style.left = pos.x + "px";
  cursorEl.style.top = pos.y + "px";
});

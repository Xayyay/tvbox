const lock = document.getElementById("lock");
const pad = document.getElementById("pad");
const status = document.getElementById("status");
const title = document.getElementById("title");
const appsEl = document.getElementById("apps");
const proto = location.protocol === "https:" ? "wss" : "ws";
const ws = new WebSocket(`${proto}://${location.host}/ws`);
let ready = false;

function send(command, payload) {
  if (!ready) return;
  ws.send(JSON.stringify({ type: "command", command, payload }));
}

function renderState(state) {
  if (!state) return;
  title.textContent = state.deviceName || "TV Box";
  status.textContent =
    state.surface === "browser"
      ? "Browser is on the TV — type a site, drag the pad, or scroll."
      : "Use arrows on the home screen, or open Browser to surf from this phone.";
  appsEl.innerHTML = "";
  for (const app of state.apps || []) {
    const b = document.createElement("button");
    b.textContent = app.title;
    b.addEventListener("click", () => send("open", { id: app.id }));
    appsEl.appendChild(b);
  }
}

ws.addEventListener("message", (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.type === "auth") {
    ready = msg.ok;
    lock.classList.toggle("hidden", msg.ok);
    pad.classList.toggle("hidden", !msg.ok);
    status.textContent = msg.ok ? "Connected" : "Wrong PIN";
    if (msg.state) renderState(msg.state);
  }
  if (msg.type === "state") renderState(msg.state);
});

lock.addEventListener("submit", (e) => {
  e.preventDefault();
  ws.send(JSON.stringify({ type: "auth", pin: document.getElementById("pin").value }));
});

document.getElementById("go").addEventListener("submit", (e) => {
  e.preventDefault();
  const url = document.getElementById("url").value.trim();
  if (url) send("navigate", { url });
});

document.getElementById("typeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = document.getElementById("typeText").value;
  if (text) send("text", { text });
  document.getElementById("typeText").value = "";
});

document.querySelectorAll("[data-cmd]").forEach((btn) => {
  btn.addEventListener("click", () => send(btn.dataset.cmd));
});

document.getElementById("scrollUp").addEventListener("click", () => send("scroll", { dy: 420 }));
document.getElementById("scrollDown").addEventListener("click", () => send("scroll", { dy: -420 }));

const surface = document.getElementById("padSurface");
let last = null;
surface.addEventListener("pointerdown", (e) => {
  last = { x: e.clientX, y: e.clientY, moved: false };
  surface.setPointerCapture(e.pointerId);
});
surface.addEventListener("pointermove", (e) => {
  if (!last) return;
  const dx = (e.clientX - last.x) * 2.2;
  const dy = (e.clientY - last.y) * 2.2;
  if (Math.abs(dx) + Math.abs(dy) > 2) last.moved = true;
  last = { ...last, x: e.clientX, y: e.clientY };
  send("pointer", { dx, dy });
});
function endPointer() {
  if (last && !last.moved) send("click");
  last = null;
}
surface.addEventListener("pointerup", endPointer);
surface.addEventListener("pointercancel", () => {
  last = null;
});

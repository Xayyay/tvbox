const tilesEl = document.getElementById("tiles");
const modal = document.getElementById("modal");
const captureModal = document.getElementById("captureModal");
const appName = document.getElementById("appName");
const appUrl = document.getElementById("appUrl");
const homeView = document.getElementById("homeView");
const settingsView = document.getElementById("settingsView");
const airplayView = document.getElementById("airplayView");
const moonlightView = document.getElementById("moonlightView");
const keymapEl = document.getElementById("keymap");
let state = null;
let focusIndex = 0;
let settingsIndex = 0;
let view = "home";
let capturing = null;

const KEY_LABELS = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Enter: "Enter",
  NumpadEnter: "Num Enter",
  Escape: "Esc",
  Backspace: "Backspace",
  Home: "Home",
  Space: "Space",
  MediaPlayPause: "Play/Pause",
  AudioVolumeUp: "Vol +",
  AudioVolumeDown: "Vol −",
  AudioVolumeMute: "Mute",
  Equal: "=",
  Minus: "−",
  F2: "F2",
  F5: "F5",
};

function clock() {
  const now = new Date();
  document.getElementById("clock").textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
clock();
setInterval(clock, 1000);

function tileMeta(app) {
  if (app.kind === "browser") return "Phone-controlled";
  if (app.kind === "airplay") return state?.airplay?.running ? "Ready to cast" : "iPhone / iPad";
  if (app.kind === "moonlight") return state?.moonlight?.installed ? "Game streaming" : "Install Moonlight";
  if (app.kind === "settings") return "Remap keys";
  if (app.kind === "command") return "Program";
  return "Opens full screen";
}

function labelForCode(code) {
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith("Key") && code.length === 4) return code.slice(3);
  if (code.startsWith("Digit") && code.length === 6) return code.slice(5);
  return code;
}

function setView(next) {
  view = next;
  homeView.classList.toggle("hidden", view !== "home");
  settingsView.classList.toggle("hidden", view !== "settings");
  airplayView.classList.toggle("hidden", view !== "airplay");
  moonlightView.classList.toggle("hidden", view !== "moonlight");
  if (view === "settings") {
    settingsIndex = 0;
    renderSettings();
  } else if (view === "airplay") {
    renderAirplay();
  } else if (view === "moonlight") {
    renderMoonlight();
  } else if (state) {
    renderHome();
  }
}

function renderAirplay() {
  if (!state) return;
  document.getElementById("airplayName").textContent = state.deviceName;
  const running = state.airplay.running;
  document.getElementById("airplayTitle").textContent = state.airplay.client
    ? state.airplay.client
    : running
      ? "Waiting for iPhone"
      : "AirPlay is off";
  document.getElementById("airplayStatus").textContent = running
    ? `Visible as ${state.airplay.deviceName}`
    : state.airplay.error || "Receiver stopped";
  document.getElementById("airplayPin").textContent = state.airplay.pin ? `PIN ${state.airplay.pin}` : "";
  document.getElementById("airplayHint").textContent = state.airplay.hint || state.airplay.error || "Phone and TV Box must be on the same Wi‑Fi.";
  document.getElementById("toggleAirplay").textContent = running ? "Turn AirPlay off" : "Turn AirPlay on";
}

function renderMoonlight() {
  if (!state) return;
  document.getElementById("moonlightHint").textContent = state.moonlight.installed
    ? "Moonlight will open full screen. Quit Moonlight to return here."
    : state.moonlight.hint;
}

function render(next) {
  state = next;
  document.getElementById("deviceName").textContent = state.deviceName;
  document.getElementById("pin").textContent = state.remotePin;
  document.getElementById("remoteUrl").textContent = state.remoteUrls[0] || "No LAN address yet";
  document.getElementById("qr").src = state.remoteQr || "";
  const chip = document.getElementById("airplayChip");
  chip.textContent = state.airplay.running
    ? `AirPlay: ${state.airplay.deviceName}`
    : state.airplay.installed
      ? "AirPlay ready"
      : "AirPlay needs UxPlay";
  chip.classList.toggle("on", state.airplay.running);
  if (state.surface === "settings") setView("settings");
  else if (state.surface === "airplay") setView("airplay");
  else if (state.surface === "moonlight") setView("moonlight");
  else if (state.surface === "home") setView("home");
  else if (view === "settings") renderSettings();
  else if (view === "airplay") renderAirplay();
  else if (view === "moonlight") renderMoonlight();
  else renderHome();
}

function renderHome() {
  const apps = [...state.apps, { id: "add", title: "Add site", kind: "add", color: "#6b6258" }];
  tilesEl.innerHTML = "";
  apps.forEach((app, i) => {
    const btn = document.createElement("button");
    btn.className = "tile" + (i === focusIndex ? " focused" : "");
    btn.dataset.index = String(i);
    btn.innerHTML = `<span class="swatch" style="background:${app.color || "#c4a574"}"></span>
      <div><h3>${app.title}</h3><p>${tileMeta(app)}</p></div>`;
    btn.addEventListener("click", () => activate(i));
    tilesEl.appendChild(btn);
  });
  const focused = tilesEl.children[focusIndex];
  if (focused) focused.focus();
}

function settingsRows() {
  return [
    { id: "autolaunch", label: "Start when computer turns on", kind: "toggle" },
    ...(state?.actions || []).map((action) => ({ ...action, kind: "key" })),
    { id: "reset", label: "Reset keys to defaults", kind: "reset" },
    { id: "close", label: "Back to home", kind: "close" },
  ];
}

function renderSettings() {
  if (!state) return;
  keymapEl.innerHTML = "";
  settingsRows().forEach((row, i) => {
    if (row.kind === "reset" || row.kind === "close") return;
    const btn = document.createElement("button");
    btn.className = "map-row" + (i === settingsIndex ? " focused" : "");
    if (row.kind === "toggle") {
      btn.innerHTML = `<span>${row.label}</span><strong>${state.autoLaunch ? "On" : "Off"}</strong>`;
      btn.addEventListener("click", () => {
        settingsIndex = i;
        window.tvbox.setAutoLaunch(!state.autoLaunch);
      });
    } else {
      const keys = (state.keymap[row.id] || []).map(labelForCode).join("  ·  ") || "Unassigned";
      btn.innerHTML = `<span>${row.label}</span><strong>${keys}</strong>`;
      btn.addEventListener("click", () => {
        settingsIndex = i;
        startCapture(row);
      });
    }
    keymapEl.appendChild(btn);
  });
  const extraStart = settingsRows().length - 2;
  document.getElementById("resetKeys").classList.toggle("focused", settingsIndex === extraStart);
  document.getElementById("closeSettings").classList.toggle("focused", settingsIndex === extraStart + 1);
  const focused =
    settingsIndex < extraStart
      ? keymapEl.children[settingsIndex]
      : settingsIndex === extraStart
        ? document.getElementById("resetKeys")
        : document.getElementById("closeSettings");
  if (focused) focused.focus();
}

function currentApps() {
  return [...(state?.apps || []), { id: "add", title: "Add site", kind: "add" }];
}

function activate(index) {
  const app = currentApps()[index];
  if (!app) return;
  if (app.kind === "add") {
    modal.classList.remove("hidden");
    appName.value = "";
    appUrl.value = "";
    appName.focus();
    window.tvbox.reportTyping(true);
    return;
  }
  if (app.kind === "settings") {
    window.tvbox.openSettings();
    return;
  }
  window.tvbox.openApp(app.id);
}

function move(delta) {
  const n = tilesEl.children.length;
  if (!n) return;
  focusIndex = (focusIndex + delta + n) % n;
  [...tilesEl.children].forEach((el, i) => el.classList.toggle("focused", i === focusIndex));
  tilesEl.children[focusIndex].focus();
  tilesEl.children[focusIndex].scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
}

function moveSettings(delta) {
  const n = settingsRows().length;
  settingsIndex = (settingsIndex + delta + n) % n;
  renderSettings();
}

async function startCapture(action) {
  capturing = action;
  document.getElementById("captureTitle").textContent = `Press a key for ${action.label}`;
  captureModal.classList.remove("hidden");
  document.getElementById("settingsHint").textContent = "Press the new key now";
  await window.tvbox.setCapture(true);
}

async function stopCapture() {
  capturing = null;
  captureModal.classList.add("hidden");
  document.getElementById("settingsHint").textContent = "Arrows to move · OK to remap · Back to return";
  await window.tvbox.setCapture(false);
  renderSettings();
}

let binding = false;
async function bindCaptured(code) {
  if (!capturing || !code || binding) return;
  binding = true;
  try {
    await bindCapturedNow(code);
  } finally {
    binding = false;
  }
}

async function bindCapturedNow(code) {
  if (!capturing || !code) return;
  if (["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"].includes(code)) {
    return;
  }
  if (code === "Escape") {
    await stopCapture();
    return;
  }
  const next = { ...state.keymap };
  for (const action of state.actions) {
    next[action.id] = (next[action.id] || []).filter((k) => k !== code);
  }
  next[capturing.id] = [code];
  await window.tvbox.setKeymap(next);
  await stopCapture();
}

function activateSettings() {
  const rows = settingsRows();
  const row = rows[settingsIndex];
  if (!row) return;
  if (row.id === "autolaunch") {
    window.tvbox.setAutoLaunch(!state.autoLaunch);
    return;
  }
  if (row.id === "reset") {
    window.tvbox.resetKeymap();
    return;
  }
  if (row.id === "close") {
    window.tvbox.closeSettings();
    return;
  }
  startCapture(row);
}

function handleAction(action) {
  if (!modal.classList.contains("hidden")) {
    if (action === "back" || action === "home") {
      modal.classList.add("hidden");
      window.tvbox.reportTyping(false);
    }
    return;
  }
  if (capturing || action === "cancel-capture") {
    if (action === "back" || action === "cancel-capture") stopCapture();
    return;
  }
  if (view === "settings") {
    if (action === "up") moveSettings(-1);
    else if (action === "down") moveSettings(1);
    else if (action === "ok") activateSettings();
    else if (action === "back" || action === "home") window.tvbox.closeSettings();
    return;
  }
  if (view === "airplay" || view === "moonlight") {
    if (action === "ok" && view === "airplay") window.tvbox.toggleAirPlay(!state.airplay.running);
    if (action === "ok" && view === "moonlight") window.tvbox.openApp("moonlight");
    if (action === "back" || action === "home") window.tvbox.goHome();
    return;
  }
  if (action === "left") move(-1);
  else if (action === "right") move(1);
  else if (action === "ok") activate(focusIndex);
  else if (action === "settings") window.tvbox.openSettings();
}

document.addEventListener("keydown", (e) => {
  if (capturing) {
    e.preventDefault();
    bindCaptured(e.code);
    return;
  }
  if (!modal.classList.contains("hidden")) {
    if (e.key === "Escape") {
      modal.classList.add("hidden");
      window.tvbox.reportTyping(false);
    }
  }
});

window.tvbox.onCapturedKey((code) => {
  if (capturing) bindCaptured(code);
});

document.getElementById("cancelAdd").addEventListener("click", () => {
  modal.classList.add("hidden");
  window.tvbox.reportTyping(false);
});
document.getElementById("saveAdd").addEventListener("click", async () => {
  if (!appName.value.trim() || !appUrl.value.trim()) return;
  let url = appUrl.value.trim();
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  await window.tvbox.addApp({ title: appName.value.trim(), url });
  modal.classList.add("hidden");
  window.tvbox.reportTyping(false);
});
document.getElementById("resetKeys").addEventListener("click", () => window.tvbox.resetKeymap());
document.getElementById("closeSettings").addEventListener("click", () => window.tvbox.closeSettings());
document.getElementById("closeAirplay").addEventListener("click", () => window.tvbox.goHome());
document.getElementById("toggleAirplay").addEventListener("click", () => window.tvbox.toggleAirPlay(!state.airplay.running));
document.getElementById("closeMoonlight").addEventListener("click", () => window.tvbox.goHome());
document.getElementById("launchMoonlight").addEventListener("click", () => window.tvbox.openApp("moonlight"));

appName.addEventListener("focus", () => window.tvbox.reportTyping(true));
appUrl.addEventListener("focus", () => window.tvbox.reportTyping(true));

window.tvbox.getState().then(render);
window.tvbox.onState(render);
window.tvbox.onAction(handleAction);
window.tvbox.onView(setView);

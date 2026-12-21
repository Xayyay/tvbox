const { app, BrowserWindow, ipcMain, webContents } = require("electron");
const path = require("path");
const { spawn } = require("child_process");
const store = require("./store");
const { AirPlay } = require("./airplay");
const { Moonlight } = require("./moonlight");
const autostart = require("./autostart");
const { startRemoteServer } = require("./remote-server");
const { ACTIONS, mergeKeymap, actionForCode, isModifierCode } = require("./keymap");

const REMOTE_PORT = 8787;
const rendererDir = path.join(__dirname, "..", "renderer");
const guestPreload = path.join(__dirname, "guest-preload.js");

let config;
let mainWindow;
let browserWindow;
let browserGuest;
let cursorWin;
let pendingBrowserUrl = "https://www.google.com";
let browserUrl = "https://www.google.com";
let airplay;
let moonlight;
let remote;
const appWindows = new Map();
const cursor = { x: 640, y: 360, visible: false };
let surface = "home";
let remapCapture = false;
let typing = false;
const CHROME_H = 56;

function publicState() {
  return {
    surface,
    deviceName: config.deviceName,
    remotePin: config.remotePin,
    remoteUrls: remote?.urls || [],
    remoteQr: remote?.qrDataUrl || "",
    apps: config.apps,
    airplay: airplay?.status || { installed: false, running: false },
    moonlight: moonlight?.status || { installed: false, running: false },
    autoLaunch: Boolean(config?.autoLaunch),
    keymap: config.keymap,
    actions: ACTIONS,
    browser: {
      open: Boolean(browserWindow && !browserWindow.isDestroyed()),
      url: browserUrl,
    },
  };
}

function broadcast() {
  const state = publicState();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("state", state);
  if (remote) remote.broadcast(state);
}

function focusedContent() {
  if (surface === "browser" && browserGuest && !browserGuest.isDestroyed()) {
    return browserGuest;
  }
  const extra = [...appWindows.values()].find((w) => w.isFocused());
  if (extra) return extra.webContents;
  const focused = BrowserWindow.getFocusedWindow();
  if (focused) return focused.webContents;
  return mainWindow?.webContents;
}

function sendKey(key, modifiers = []) {
  const wc = focusedContent();
  if (!wc) return;
  wc.sendInputEvent({ type: "keyDown", keyCode: key, modifiers });
  wc.sendInputEvent({ type: "keyUp", keyCode: key, modifiers });
}

function typeText(text) {
  const wc = focusedContent();
  if (!wc) return;
  for (const ch of String(text)) {
    if (ch === "\n") {
      sendKey("Return");
      continue;
    }
    wc.sendInputEvent({ type: "char", keyCode: ch });
  }
}

function clampCursor(win) {
  const [w, h] = win.getContentSize();
  cursor.x = Math.max(8, Math.min(w - 8, cursor.x));
  cursor.y = Math.max(8, Math.min(h - 8, cursor.y));
}

function moveCursor(dx, dy) {
  const win = surface === "browser" ? browserWindow : BrowserWindow.getFocusedWindow() || mainWindow;
  if (!win || win.isDestroyed()) return;
  cursor.visible = true;
  cursor.x += dx;
  cursor.y += dy;
  clampCursor(win);
  win.webContents.send("browser:cursor", cursor);
  placeCursorOverlay();
}

function guestPoint() {
  return { x: Math.round(cursor.x), y: Math.round(Math.max(0, cursor.y - CHROME_H)) };
}

function clickCursor() {
  const wc = focusedContent();
  if (!wc) return;
  const { x, y } = guestPoint();
  wc.sendInputEvent({ type: "mouseMove", x, y });
  wc.sendInputEvent({ type: "mouseDown", x, y, button: "left", clickCount: 1 });
  wc.sendInputEvent({ type: "mouseUp", x, y, button: "left", clickCount: 1 });
}

function scroll(dy, dx = 0) {
  const wc = focusedContent();
  if (!wc) return;
  const { x, y } = guestPoint();
  wc.sendInputEvent({
    type: "mouseWheel",
    x,
    y,
    deltaX: dx,
    deltaY: dy,
    canScroll: true,
  });
}

function placeCursorOverlay() {
  if (!cursorWin || cursorWin.isDestroyed() || !browserWindow || browserWindow.isDestroyed()) return;
  const [wx, wy] = browserWindow.getPosition();
  cursorWin.setBounds({
    x: Math.round(wx + cursor.x - 12),
    y: Math.round(wy + cursor.y - 12),
    width: 24,
    height: 24,
  });
  if (cursor.visible && !cursorWin.isVisible()) cursorWin.showInactive();
}

function showHomeView(view) {
  surface = view;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send("tv:view", view);
  }
  broadcast();
}

function goHome() {
  for (const [, win] of appWindows) {
    if (!win.isDestroyed()) win.close();
  }
  appWindows.clear();
  if (browserWindow && !browserWindow.isDestroyed()) browserWindow.close();
  if (cursorWin && !cursorWin.isDestroyed()) cursorWin.close();
  browserGuest = null;
  remapCapture = false;
  typing = false;
  showHomeView("home");
}

function openAirPlay() {
  for (const [, win] of appWindows) {
    if (!win.isDestroyed()) win.close();
  }
  appWindows.clear();
  if (browserWindow && !browserWindow.isDestroyed()) browserWindow.close();
  if (cursorWin && !cursorWin.isDestroyed()) cursorWin.close();
  browserGuest = null;
  typing = false;
  if (config.airplayEnabled) airplay.start(config.deviceName);
  showHomeView("airplay");
}

async function openMoonlight() {
  await moonlight.detect();
  if (!moonlight.status.installed) {
    showHomeView("moonlight");
    return;
  }
  surface = "moonlight";
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
  await moonlight.launch();
  broadcast();
}

function openSettings() {
  for (const [, win] of appWindows) {
    if (!win.isDestroyed()) win.close();
  }
  appWindows.clear();
  if (browserWindow && !browserWindow.isDestroyed()) browserWindow.close();
  if (cursorWin && !cursorWin.isDestroyed()) cursorWin.close();
  browserGuest = null;
  typing = false;
  showHomeView("settings");
}

function openWebApp(found) {
  const existing = appWindows.get(found.id);
  if (existing && !existing.isDestroyed()) {
    existing.focus();
    surface = "app";
    broadcast();
    return;
  }
  const win = new BrowserWindow({
    fullscreen: true,
    backgroundColor: "#000000",
    autoHideMenuBar: true,
    title: found.title,
    webPreferences: {
      partition: `persist:${found.id}`,
      contextIsolation: true,
      preload: path.join(__dirname, "app-preload.js"),
    },
  });
  if (found.id === "youtube") {
    win.webContents.setUserAgent(
      "Mozilla/5.0 (Linux; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 SmartTV"
    );
  }
  attachKeys(win.webContents);
  win.loadURL(found.url);
  win.on("closed", () => {
    appWindows.delete(found.id);
    if (surface === "app") {
      surface = "home";
      typing = false;
      broadcast();
    }
  });
  appWindows.set(found.id, win);
  surface = "app";
  broadcast();
}

function ensureCursorOverlay() {
  if (cursorWin && !cursorWin.isDestroyed()) return;
  cursorWin = new BrowserWindow({
    parent: browserWindow,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    width: 24,
    height: 24,
    backgroundColor: "#00000000",
    webPreferences: { contextIsolation: true },
  });
  cursorWin.setIgnoreMouseEvents(true);
  cursorWin.loadURL(
    "data:text/html," +
      encodeURIComponent(
        `<div style="width:18px;height:18px;margin:2px;border:3px solid #e8c27a;border-radius:50%;background:rgba(232,194,122,.4)"></div>`
      )
  );
}

function openBrowser(startUrl) {
  pendingBrowserUrl = startUrl || pendingBrowserUrl || "https://www.google.com";
  if (browserWindow && !browserWindow.isDestroyed()) {
    browserWindow.focus();
    browserWindow.webContents.send("browser:command", "navigate", { url: pendingBrowserUrl });
    surface = "browser";
    broadcast();
    return;
  }
  browserWindow = new BrowserWindow({
    fullscreen: true,
    backgroundColor: "#0b0d12",
    autoHideMenuBar: true,
    title: "Browser",
    webPreferences: {
      preload: path.join(__dirname, "browser-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });
  attachKeys(browserWindow.webContents);
  browserWindow.webContents.on("will-attach-webview", (_e, prefs) => {
    prefs.preload = guestPreload;
    prefs.contextIsolation = true;
  });
  browserWindow.loadFile(path.join(rendererDir, "browser.html"), {
    query: { url: pendingBrowserUrl },
  });
  const [w, h] = browserWindow.getContentSize();
  cursor.x = Math.round(w / 2);
  cursor.y = Math.round(h / 2);
  ensureCursorOverlay();
  placeCursorOverlay();
  browserWindow.on("move", placeCursorOverlay);
  browserWindow.on("resize", () => {
    clampCursor(browserWindow);
    placeCursorOverlay();
  });
  browserWindow.on("closed", () => {
    browserWindow = null;
    browserGuest = null;
    if (cursorWin && !cursorWin.isDestroyed()) cursorWin.close();
    cursorWin = null;
    if (surface === "browser") {
      surface = "home";
      typing = false;
      broadcast();
    }
  });
  surface = "browser";
  broadcast();
}

function openApp(id) {
  const found = config.apps.find((a) => a.id === id);
  if (!found) return;
  if (found.kind === "web") openWebApp(found);
  else if (found.kind === "browser") openBrowser();
  else if (found.kind === "settings") openSettings();
  else if (found.kind === "airplay") openAirPlay();
  else if (found.kind === "moonlight") openMoonlight();
  else if (found.kind === "command" && found.command) {
    spawn(found.command, found.args || [], { shell: true, detached: true, stdio: "ignore" }).unref();
  }
}

function sendUiAction(action) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("tv:action", action);
  }
}

function handleCommand(command, payload = {}) {
  if (command === "settings") {
    openSettings();
    return;
  }
  if (surface === "home" || surface === "settings" || surface === "airplay" || surface === "moonlight") {
    if (command === "home") {
      goHome();
      return;
    }
    if (command === "back" && (surface === "settings" || surface === "airplay" || surface === "moonlight")) {
      if (surface === "settings" && remapCapture) {
        remapCapture = false;
        sendUiAction("cancel-capture");
        return;
      }
      goHome();
      return;
    }
    if (command === "open") {
      openApp(payload.id);
      return;
    }
    sendUiAction(command);
    return;
  }

  switch (command) {
    case "up":
      sendKey("Up");
      break;
    case "down":
      sendKey("Down");
      break;
    case "left":
      sendKey("Left");
      break;
    case "right":
      sendKey("Right");
      break;
    case "ok":
      if (cursor.visible && surface === "browser") clickCursor();
      else sendKey("Return");
      break;
    case "back":
      if (surface === "browser") {
        if (browserWindow) browserWindow.webContents.send("browser:command", "back");
      } else {
        goHome();
      }
      break;
    case "home":
      goHome();
      break;
    case "forward":
      if (browserWindow) browserWindow.webContents.send("browser:command", "forward");
      break;
    case "reload":
      if (surface === "browser" && browserWindow) browserWindow.webContents.send("browser:command", "reload");
      else if (focusedContent()) focusedContent().reload();
      break;
    case "navigate":
      openBrowser(payload.url);
      break;
    case "open":
      openApp(payload.id);
      break;
    case "text":
      typeText(payload.text || "");
      break;
    case "tab":
      sendKey("Tab");
      break;
    case "delete":
      sendKey("Backspace");
      break;
    case "scroll":
      scroll(payload.dy || 0, payload.dx || 0);
      break;
    case "pointer":
      moveCursor(payload.dx || 0, payload.dy || 0);
      break;
    case "click":
      clickCursor();
      break;
    case "escape":
      sendKey("Escape");
      break;
    case "playpause":
      sendKey("Space");
      break;
    case "volumeup":
      sendKey("VolumeUp");
      break;
    case "volumedown":
      sendKey("VolumeDown");
      break;
    case "mute":
      sendKey("VolumeMute");
      break;
    default:
      break;
  }
}

function attachKeys(wc) {
  if (!wc || wc.isDestroyed() || wc.__tvboxKeys) return;
  wc.__tvboxKeys = true;
  wc.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    if (remapCapture) {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("keymap:captured", input.code);
      }
      return;
    }
    if (isModifierCode(input.code)) return;
    const action = actionForCode(config.keymap, input.code);
    if (!action) return;
    if (typing && !["home", "settings", "playpause", "volumeup", "volumedown", "mute"].includes(action)) {
      return;
    }
    event.preventDefault();
    handleCommand(action);
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    fullscreen: true,
    backgroundColor: "#0b0d12",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  attachKeys(mainWindow.webContents);
  mainWindow.loadFile(path.join(rendererDir, "index.html"));
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.handle("state:get", () => publicState());
ipcMain.handle("apps:open", (_e, id) => {
  openApp(id);
  return publicState();
});
ipcMain.handle("apps:add", (_e, found) => {
  const id = `app-${Date.now()}`;
  config.apps.push({
    id,
    title: String(found.title || "App").slice(0, 40),
    kind: "web",
    url: String(found.url || "https://www.google.com"),
    color: found.color || "#c4a574",
    builtin: false,
  });
  store.save(config);
  broadcast();
  return publicState();
});
ipcMain.handle("apps:remove", (_e, id) => {
  config.apps = config.apps.filter((a) => a.id !== id || a.builtin);
  store.save(config);
  broadcast();
  return publicState();
});
ipcMain.handle("settings:name", (_e, name) => {
  config.deviceName = String(name || "TV Box").slice(0, 32);
  store.save(config);
  if (config.airplayEnabled) airplay.start(config.deviceName);
  broadcast();
  return publicState();
});
ipcMain.handle("settings:autolaunch", (_e, on) => {
  config.autoLaunch = Boolean(on);
  autostart.apply(config.autoLaunch);
  store.save(config);
  broadcast();
  return publicState();
});
ipcMain.handle("airplay:toggle", async (_e, on) => {
  config.airplayEnabled = Boolean(on);
  store.save(config);
  if (config.airplayEnabled) await airplay.start(config.deviceName);
  else airplay.stop();
  broadcast();
  return publicState();
});
ipcMain.handle("nav:home", () => {
  goHome();
  return publicState();
});
ipcMain.handle("nav:settings", () => {
  openSettings();
  return publicState();
});
ipcMain.handle("nav:settings-close", () => {
  goHome();
  return publicState();
});
ipcMain.handle("keymap:set", (_e, keymap) => {
  config.keymap = mergeKeymap(keymap);
  store.save(config);
  broadcast();
  return publicState();
});
ipcMain.handle("keymap:reset", () => {
  config.keymap = mergeKeymap();
  store.save(config);
  broadcast();
  return publicState();
});
ipcMain.handle("keymap:capture", (_e, on) => {
  remapCapture = Boolean(on);
  return remapCapture;
});
ipcMain.on("input:typing", (_e, value) => {
  typing = Boolean(value);
});
ipcMain.on("browser:report", (_e, info) => {
  if (info?.url) browserUrl = info.url;
  broadcast();
});
ipcMain.on("browser:guest", (_e, id) => {
  browserGuest = webContents.fromId(id);
  if (browserGuest) attachKeys(browserGuest);
});

app.whenReady().then(async () => {
  config = store.load();
  if (config.autoLaunch !== false) {
    config.autoLaunch = true;
    autostart.apply(true);
    store.save(config);
  } else {
    autostart.apply(false);
  }
  airplay = new AirPlay();
  airplay.onChange = () => broadcast();
  await airplay.detect();
  if (config.airplayEnabled) await airplay.start(config.deviceName);

  moonlight = new Moonlight();
  moonlight.onChange = () => broadcast();
  moonlight.onExit = () => goHome();
  await moonlight.detect();

  remote = await startRemoteServer({
    port: REMOTE_PORT,
    rendererDir,
    getPin: () => config.remotePin,
    onCommand: handleCommand,
    getState: publicState,
  });

  createMainWindow();
  broadcast();
});

app.on("window-all-closed", () => {
  airplay?.stop();
  remote?.close();
  app.quit();
});

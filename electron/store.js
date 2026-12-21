const fs = require("fs");
const path = require("path");
const { app } = require("electron");
const { mergeKeymap } = require("./keymap");

const DEFAULT_APPS = [
  {
    id: "youtube",
    title: "YouTube",
    kind: "web",
    url: "https://www.youtube.com/tv",
    color: "#ff2d2d",
    builtin: true,
  },
  {
    id: "spotify",
    title: "Spotify",
    kind: "web",
    url: "https://open.spotify.com",
    color: "#1db954",
    builtin: true,
  },
  {
    id: "browser",
    title: "Browser",
    kind: "browser",
    color: "#4aa3ff",
    builtin: true,
  },
  {
    id: "airplay",
    title: "AirPlay",
    kind: "airplay",
    color: "#d4d4d8",
    builtin: true,
  },
  {
    id: "moonlight",
    title: "Moonlight",
    kind: "moonlight",
    color: "#76b900",
    builtin: true,
  },
  {
    id: "settings",
    title: "Settings",
    kind: "settings",
    color: "#c4a574",
    builtin: true,
  },
];

function filePath() {
  return path.join(app.getPath("userData"), "tvbox-config.json");
}

function randomPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function defaults() {
  return {
    deviceName: "TV Box",
    remotePin: randomPin(),
    airplayEnabled: true,
    autoLaunch: true,
    apps: DEFAULT_APPS,
    keymap: mergeKeymap(),
  };
}

function load() {
  try {
    const raw = fs.readFileSync(filePath(), "utf8");
    const data = JSON.parse(raw);
    const base = defaults();
    const builtinIds = new Set(DEFAULT_APPS.map((a) => a.id));
    const custom = (data.apps || []).filter((a) => !a.builtin && !builtinIds.has(a.id));
    return {
      ...base,
      ...data,
      apps: [...DEFAULT_APPS, ...custom],
      keymap: mergeKeymap(data.keymap),
    };
  } catch {
    const data = defaults();
    save(data);
    return data;
  }
}

function save(data) {
  fs.mkdirSync(path.dirname(filePath()), { recursive: true });
  fs.writeFileSync(filePath(), JSON.stringify(data, null, 2));
}

module.exports = { load, save, DEFAULT_APPS };

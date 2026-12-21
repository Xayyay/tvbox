const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

function exists(file) {
  try {
    return Boolean(file) && fs.existsSync(file);
  } catch {
    return false;
  }
}

function which(cmd) {
  return new Promise((resolve) => {
    const finder = process.platform === "win32" ? "where" : "which";
    execFile(finder, [cmd], { windowsHide: true }, (err, stdout) => {
      if (err) {
        resolve(null);
        return;
      }
      const first = String(stdout)
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find(Boolean);
      resolve(first || null);
    });
  });
}

async function findFirst(candidates) {
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (candidate.includes(path.sep) || candidate.includes("/") || candidate.includes("\\")) {
      if (exists(candidate)) return candidate;
      continue;
    }
    const found = await which(candidate);
    if (found) return found;
  }
  return null;
}

function home(...parts) {
  return path.join(require("os").homedir(), ...parts);
}

async function findUxPlay() {
  const winRoot = process.env["ProgramFiles"] || "C:\\Program Files";
  const winRootX86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)";
  return findFirst([
    "uxplay",
    "uxplay.exe",
    "/usr/bin/uxplay",
    "/usr/local/bin/uxplay",
    "/opt/homebrew/bin/uxplay",
    home(".local", "bin", "uxplay"),
    path.join(__dirname, "..", "vendor", "uxplay", process.platform === "win32" ? "uxplay.exe" : "uxplay"),
    process.resourcesPath ? path.join(process.resourcesPath, "uxplay", process.platform === "win32" ? "uxplay.exe" : "uxplay") : null,
    path.join(path.dirname(process.execPath), "uxplay.exe"),
    path.join(path.dirname(process.execPath), "resources", "uxplay", "uxplay.exe"),
    path.join(__dirname, "..", "vendor", "UxPlay-src", "uxplay"),
    path.join(winRoot, "uxplay-windows", "uxplay.exe"),
    path.join(winRoot, "uxplay-windows", "_internal", "bin", "uxplay.exe"),
    path.join(winRoot, "uxplay-windows", "bin", "uxplay.exe"),
    path.join(winRootX86, "uxplay-windows", "_internal", "bin", "uxplay.exe"),
    path.join(winRoot, "UxPlay", "uxplay.exe"),
  ]);
}

function uxplayEnv(binary) {
  const env = { ...process.env };
  if (process.platform !== "win32" || !binary) return env;
  const dir = path.dirname(binary);
  const root = dir.endsWith(`${path.sep}bin`) ? path.dirname(dir) : dir;
  const pluginDir = [
    path.join(root, "lib", "gstreamer-1.0"),
    path.join(root, "_internal", "lib", "gstreamer-1.0"),
    path.join(path.dirname(root), "lib", "gstreamer-1.0"),
  ].find(exists);
  env.PATH = `${dir};${root};${env.PATH || ""}`;
  if (pluginDir) env.GST_PLUGIN_PATH = pluginDir;
  return env;
}

async function findMoonlight() {
  const winRoot = process.env["ProgramFiles"] || "C:\\Program Files";
  const local = process.env.LOCALAPPDATA || "";
  return findFirst([
    "moonlight",
    "moonlight-qt",
    "moonlight.exe",
    "/usr/bin/moonlight",
    "/usr/bin/moonlight-qt",
    "/opt/homebrew/bin/moonlight",
    "/Applications/Moonlight.app/Contents/MacOS/Moonlight",
    home("Applications", "Moonlight.app", "Contents", "MacOS", "Moonlight"),
    path.join(winRoot, "Moonlight Game Streaming", "Moonlight.exe"),
    path.join(winRoot, "Moonlight Game Streaming Project", "Moonlight.exe"),
    local ? path.join(local, "Programs", "Moonlight Game Streaming", "Moonlight.exe") : null,
  ]);
}

module.exports = { which, findUxPlay, findMoonlight, uxplayEnv, exists };

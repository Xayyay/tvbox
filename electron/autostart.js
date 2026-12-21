const fs = require("fs");
const os = require("os");
const path = require("path");
const { app } = require("electron");

function linuxDesktopPath() {
  return path.join(os.homedir(), ".config", "autostart", "tvbox.desktop");
}

function launchTarget() {
  if (process.defaultApp) {
    return {
      path: process.execPath,
      args: [path.resolve(process.argv[1] || ".")],
    };
  }
  return { path: process.execPath, args: [] };
}

function applyLinux(enabled) {
  const file = linuxDesktopPath();
  if (!enabled) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return;
  }
  const target = launchTarget();
  const exec = [target.path, ...target.args].map((part) => `"${part}"`).join(" ");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `[Desktop Entry]
Type=Application
Name=TV Box
Comment=Start TV Box when this computer turns on
Exec=${exec}
X-GNOME-Autostart-enabled=true
Terminal=false
`
  );
}

function apply(enabled) {
  const on = Boolean(enabled);
  if (process.platform === "linux") {
    applyLinux(on);
    return on;
  }
  const target = launchTarget();
  app.setLoginItemSettings({
    openAtLogin: on,
    openAsHidden: false,
    path: target.path,
    args: target.args,
  });
  return on;
}

function isEnabled() {
  if (process.platform === "linux") return fs.existsSync(linuxDesktopPath());
  return Boolean(app.getLoginItemSettings().openAtLogin);
}

module.exports = { apply, isEnabled };

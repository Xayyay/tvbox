const { spawn } = require("child_process");
const { findUxPlay, uxplayEnv } = require("./find-bin");

class AirPlay {
  constructor() {
    this.proc = null;
    this.binary = null;
    this.wanted = false;
    this.restartTimer = null;
    this.starting = null;
    this.status = {
      installed: false,
      running: false,
      deviceName: "TV Box",
      pin: "",
      client: "",
      log: "",
      error: null,
      hint: "",
    };
    this.onChange = () => {};
  }

  emit() {
    this.onChange({ ...this.status });
  }

  hintForMissing() {
    if (process.platform === "win32") {
      return "Install the UxPlay Windows package from github.com/leapbtw/uxplay-windows, then restart TV Box. Phone and PC must be on the same Wi‑Fi.";
    }
    if (process.platform === "darwin") {
      return "UxPlay is not installed yet. On this Mac, TV Box looks for vendor/uxplay/uxplay after GStreamer is installed. First launch can take up to a minute while GStreamer scans plugins.";
    }
    return "Install UxPlay and Avahi: sudo apt install uxplay avahi-daemon  (or sudo dnf install uxplay). Then restart TV Box.";
  }

  async detect() {
    this.binary = await findUxPlay();
    this.status.installed = Boolean(this.binary);
    this.status.hint = this.status.installed ? "" : this.hintForMissing();
    if (!this.status.installed) this.status.error = this.status.hint;
    else if (!this.status.running) this.status.error = null;
    this.emit();
    return this.status;
  }

  parseLog(text) {
    const pin = text.match(/\b(?:PIN|pin)[:\s]+(\d{4})\b/) || text.match(/\b(\d{4})\b.*(?:PIN|pin)/);
    if (pin) this.status.pin = pin[1];
    if (/connection from|accepted|client/i.test(text) && /mirror|airplay|raop/i.test(text)) {
      this.status.client = "iPhone / iPad connected";
    }
    if (/teardown|disconnect|client closed|connection closed/i.test(text)) {
      this.status.client = "";
      this.status.pin = "";
    }
  }

  async start(deviceName) {
    this.wanted = true;
    if (this.starting) return this.starting;
    this.starting = this.startNow(deviceName).finally(() => {
      this.starting = null;
    });
    return this.starting;
  }

  async startNow(deviceName) {
    await this.detect();
    if (!this.binary) return this.status;
    const name = deviceName || "TV Box";
    if (this.proc && this.status.running && this.status.deviceName === name) {
      return this.status;
    }
    this.stop(false);
    this.status.deviceName = name;
    this.status.pin = "";
    this.status.client = "";
    const args = ["-n", this.status.deviceName, "-nh"];
    if (process.platform !== "darwin") args.push("-fs");
    this.proc = spawn(this.binary, args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: false,
      env: uxplayEnv(this.binary),
    });
    this.status.running = true;
    this.status.log = "";
    this.status.error = null;
    const onData = (buf) => {
      const text = buf.toString();
      this.status.log = (this.status.log + text).slice(-4000);
      this.parseLog(text);
      this.emit();
    };
    this.proc.stdout.on("data", onData);
    this.proc.stderr.on("data", onData);
    this.proc.on("error", (err) => {
      this.status.running = false;
      this.status.error = err.message;
      this.proc = null;
      this.emit();
    });
    this.proc.on("exit", (code) => {
      this.status.running = false;
      this.proc = null;
      if (this.wanted && code && code !== 0) {
        this.status.error = `AirPlay receiver stopped (code ${code}). Retrying…`;
        this.restartTimer = setTimeout(() => {
          if (this.wanted) this.start(this.status.deviceName);
        }, 2500);
      } else if (code && code !== 0) {
        this.status.error = `UxPlay exited with code ${code}`;
      }
      this.emit();
    });
    this.emit();
    return this.status;
  }

  stop(clearWanted = true) {
    if (clearWanted) this.wanted = false;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.proc) {
      this.proc.kill();
      this.proc = null;
    }
    this.status.running = false;
    this.status.client = "";
    this.emit();
  }
}

module.exports = { AirPlay };

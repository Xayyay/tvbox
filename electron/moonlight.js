const { spawn } = require("child_process");
const { findMoonlight } = require("./find-bin");

class Moonlight {
  constructor() {
    this.proc = null;
    this.binary = null;
    this.status = {
      installed: false,
      running: false,
      error: null,
      hint: "Install Moonlight from moonlight-stream.org, then restart TV Box.",
    };
    this.onChange = () => {};
    this.onExit = () => {};
  }

  emit() {
    this.onChange({ ...this.status });
  }

  async detect() {
    this.binary = await findMoonlight();
    this.status.installed = Boolean(this.binary);
    this.status.error = this.status.installed ? null : this.status.hint;
    this.emit();
    return this.status;
  }

  async launch() {
    await this.detect();
    if (!this.binary) return this.status;
    if (this.proc) return this.status;
    this.proc = spawn(this.binary, [], {
      detached: false,
      stdio: "ignore",
      windowsHide: false,
    });
    this.status.running = true;
    this.status.error = null;
    this.proc.on("exit", () => {
      this.proc = null;
      this.status.running = false;
      this.emit();
      this.onExit();
    });
    this.proc.on("error", (err) => {
      this.proc = null;
      this.status.running = false;
      this.status.error = err.message;
      this.emit();
      this.onExit();
    });
    this.emit();
    return this.status;
  }
}

module.exports = { Moonlight };

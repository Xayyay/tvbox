const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { WebSocketServer } = require("ws");
const QRCode = require("qrcode");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function lanAddresses() {
  const nets = os.networkInterfaces();
  const out = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family !== "IPv4" && net.family !== 4) continue;
      if (net.internal) continue;
      out.push(net.address);
    }
  }
  return out;
}

function startRemoteServer({ port, rendererDir, getPin, onCommand, getState }) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (url.pathname === "/api/state") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(getState()));
      return;
    }
    let file = url.pathname === "/" ? "/remote.html" : url.pathname;
    const safe = path.normalize(file).replace(/^(\.\.[/\\])+/, "");
    const full = path.join(rendererDir, safe);
    if (!full.startsWith(rendererDir)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    fs.readFile(full, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
      res.end(data);
    });
  });

  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (ws) => {
    let authed = false;
    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (msg.type === "auth") {
        authed = String(msg.pin) === String(getPin());
        ws.send(JSON.stringify({ type: "auth", ok: authed, state: authed ? getState() : null }));
        return;
      }
      if (!authed) {
        ws.send(JSON.stringify({ type: "auth", ok: false }));
        return;
      }
      if (msg.type === "command") onCommand(msg.command, msg.payload);
    });
  });

  function broadcast(state) {
    const payload = JSON.stringify({ type: "state", state });
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(payload);
    }
  }

  return new Promise((resolve) => {
    server.listen(port, "0.0.0.0", async () => {
      const urls = lanAddresses().map((ip) => `http://${ip}:${port}`);
      const primary = urls[0] || `http://127.0.0.1:${port}`;
      const qrDataUrl = await QRCode.toDataURL(primary, { margin: 1, width: 280, color: { dark: "#111111", light: "#ffffff" } });
      resolve({
        port,
        urls,
        primary,
        qrDataUrl,
        broadcast,
        close: () => {
          wss.close();
          server.close();
        },
      });
    });
  });
}

module.exports = { startRemoteServer, lanAddresses };

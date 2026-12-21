const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tvbrowser", {
  onCommand: (fn) => {
    const wrap = (_e, cmd, payload) => fn(cmd, payload);
    ipcRenderer.on("browser:command", wrap);
    return () => ipcRenderer.removeListener("browser:command", wrap);
  },
  onCursor: (fn) => {
    const wrap = (_e, pos) => fn(pos);
    ipcRenderer.on("browser:cursor", wrap);
    return () => ipcRenderer.removeListener("browser:cursor", wrap);
  },
  report: (info) => ipcRenderer.send("browser:report", info),
  guestId: (id) => ipcRenderer.send("browser:guest", id),
  reportTyping: (typing) => ipcRenderer.send("input:typing", typing),
});


const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tvbox", {
  getState: () => ipcRenderer.invoke("state:get"),
  onState: (fn) => {
    const wrap = (_e, state) => fn(state);
    ipcRenderer.on("state", wrap);
    return () => ipcRenderer.removeListener("state", wrap);
  },
  addApp: (app) => ipcRenderer.invoke("apps:add", app),
  removeApp: (id) => ipcRenderer.invoke("apps:remove", id),
  openApp: (id) => ipcRenderer.invoke("apps:open", id),
  setDeviceName: (name) => ipcRenderer.invoke("settings:name", name),
  toggleAirPlay: (on) => ipcRenderer.invoke("airplay:toggle", on),
  setAutoLaunch: (on) => ipcRenderer.invoke("settings:autolaunch", on),
  goHome: () => ipcRenderer.invoke("nav:home"),
  openSettings: () => ipcRenderer.invoke("nav:settings"),
  closeSettings: () => ipcRenderer.invoke("nav:settings-close"),
  setKeymap: (keymap) => ipcRenderer.invoke("keymap:set", keymap),
  resetKeymap: () => ipcRenderer.invoke("keymap:reset"),
  setCapture: (on) => ipcRenderer.invoke("keymap:capture", on),
  reportTyping: (typing) => ipcRenderer.send("input:typing", typing),
  onAction: (fn) => {
    const wrap = (_e, action) => fn(action);
    ipcRenderer.on("tv:action", wrap);
    return () => ipcRenderer.removeListener("tv:action", wrap);
  },
  onView: (fn) => {
    const wrap = (_e, view) => fn(view);
    ipcRenderer.on("tv:view", wrap);
    return () => ipcRenderer.removeListener("tv:view", wrap);
  },
  onCapturedKey: (fn) => {
    const wrap = (_e, code) => fn(code);
    ipcRenderer.on("keymap:captured", wrap);
    return () => ipcRenderer.removeListener("keymap:captured", wrap);
  },
});


const ACTIONS = [
  { id: "up", label: "Up" },
  { id: "down", label: "Down" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "ok", label: "OK / Select" },
  { id: "back", label: "Back" },
  { id: "home", label: "Home" },
  { id: "playpause", label: "Play / Pause" },
  { id: "volumeup", label: "Volume up" },
  { id: "volumedown", label: "Volume down" },
  { id: "mute", label: "Mute" },
  { id: "reload", label: "Reload" },
  { id: "settings", label: "Open settings" },
];

const DEFAULT_KEYMAP = {
  up: ["ArrowUp"],
  down: ["ArrowDown"],
  left: ["ArrowLeft"],
  right: ["ArrowRight"],
  ok: ["Enter", "NumpadEnter"],
  back: ["Escape", "Backspace"],
  home: ["Home"],
  playpause: ["MediaPlayPause", "Space"],
  volumeup: ["AudioVolumeUp", "Equal"],
  volumedown: ["AudioVolumeDown", "Minus"],
  mute: ["AudioVolumeMute"],
  reload: ["F5"],
  settings: ["F2"],
};

const LABELS = {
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

function mergeKeymap(saved) {
  const next = {};
  for (const action of ACTIONS) {
    const keys = saved && Array.isArray(saved[action.id]) ? saved[action.id] : DEFAULT_KEYMAP[action.id];
    next[action.id] = [...new Set(keys.filter(Boolean))];
  }
  return next;
}

function actionForCode(keymap, code) {
  if (!code) return null;
  for (const action of ACTIONS) {
    if ((keymap[action.id] || []).includes(code)) return action.id;
  }
  return null;
}

function labelForCode(code) {
  if (LABELS[code]) return LABELS[code];
  if (code.startsWith("Key") && code.length === 4) return code.slice(3);
  if (code.startsWith("Digit") && code.length === 6) return code.slice(5);
  return code;
}

function isModifierCode(code) {
  return ["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"].includes(
    code
  );
}

module.exports = {
  ACTIONS,
  DEFAULT_KEYMAP,
  mergeKeymap,
  actionForCode,
  labelForCode,
  isModifierCode,
};

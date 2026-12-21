# TV Box

Turns a Windows or Linux PC into a living-room TV box: a full-screen home screen, apps like YouTube and Spotify, a **phone-controlled browser**, and **AirPlay** (via [UxPlay](https://github.com/FDH2/UxPlay)).

## What you get

- Home screen you drive with a USB/Bluetooth keyboard or your phone
- Settings page to remap keyboard keys
- YouTube (TV site), Spotify, a full browser, Moonlight, plus your own site tiles
- Phone remote on the same Wi‑Fi: D-pad, URL bar, on-screen keyboard, touchpad cursor
- AirPlay receiver name shown on iPhone/iPad when UxPlay is installed

## Install on Windows

1. Build the installer once (or use a copy someone already built):

```bash
npm install
npm run dist:win
```

2. On the Windows PC, run **`dist/TVBox-1.0.0-x64.exe`** (installer) or **`dist/TVBox-Portable-1.0.0.exe`**.
3. Open **TV Box** from the desktop shortcut.

TV Box starts full screen. By default it also **starts when Windows turns on**. To change that: home screen → **Settings** → **Start when computer turns on**.

## Run from source

You need [Node.js](https://nodejs.org/) 20+.

```bash
cd tvbox
npm install
npm start
```

The PC goes full screen. On your phone, scan the QR code (or open the address shown) and type the PIN on the TV.

### Keyboard on the TV

- Arrows + Enter to open a tile
- Home / Escape from an app returns to the menu (phone **Home** does the same)
- Open **Settings** on the home screen to remap keys (Up, Down, OK, Back, Home, media keys, and more)
- While a text box is focused, letter keys type as usual; Home and media keys still work

### Phone browser control

1. Open **Browser** on the TV (or tap **Browser** on the phone).
2. Type a site or search in **Open on TV**.
3. Drag the touchpad to move the gold cursor, tap to click.
4. Use **Send text** to type into search boxes.

## AirPlay (iPhone / iPad / Mac)

TV Box starts **UxPlay** in full screen and advertises the name **TV Box**. Open the AirPlay tile to see status. On the phone: Control Center → Screen Mirroring → **TV Box**.

Phone and PC must share the same Wi‑Fi. Guest networks and AP isolation block discovery.

The first time UxPlay starts, GStreamer may take up to a minute to scan plugins. After that, **TV Box** should appear in Screen Mirroring.

### Linux

```bash
sudo apt install uxplay avahi-daemon
sudo systemctl enable --now avahi-daemon
```

Fedora: `sudo dnf install uxplay`

### Windows

Install [uxplay-windows](https://github.com/leapbtw/uxplay-windows/releases) (includes GStreamer and Bonjour). TV Box looks in `C:\Program Files\uxplay-windows` and on PATH.

## Moonlight

Install [Moonlight](https://moonlight-stream.org/) on this PC. The home screen **Moonlight** tile launches it so you can stream from a gaming PC running Sunshine. Quit Moonlight to return to TV Box.

## Add your own tiles

On the home screen open **Add site**, or later we can add more. Each tile is a full-screen website (Netflix, Discord, a local media server, etc.).

## Notes

- YouTube/Spotify are the official websites, not store apps. Sign in once; the session is remembered.
- Phone remote is for your home network. Anyone with the PIN can control the PC.
- Built and tested with Electron, so the same project runs on Windows and Linux (`npm start` on each).

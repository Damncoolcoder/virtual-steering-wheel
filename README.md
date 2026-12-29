# Virtual Steering Wheel — Real-Time Hand Tracking & Arcade Controller

A real-time webcam **Virtual Steering Wheel** powered by **MediaPipe Hands**, **OpenCV**, **Flask**, and **pynput** — allowing you to drive racing games in mid-air with zero external hardware. Includes a **live browser edition on GitHub Pages** with an on-screen rotating cockpit steering wheel, playable Neon Highway Racer, and built-in **720p composite demo video capture**, plus a **Python desktop controller** that drives any PC or browser game via native keyboard events.

[![Live Demo on Render](https://img.shields.io/badge/Live%20Demo-Render-46E3B7?style=for-the-badge&logo=render&logoColor=000)](https://virtual-steering-wheel-demo.onrender.com)
[![Live Demo on GitHub Pages](https://img.shields.io/badge/Mirror-GitHub%20Pages-00b4ff?style=for-the-badge)](https://damncoolcoder.github.io/virtual-steering-wheel/)
[![Watch Full 720p Demo](https://img.shields.io/badge/Watch%20Demo-720p%20Video-f43f5e?style=for-the-badge)](https://virtual-steering-wheel-demo.onrender.com/demo.html)
[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](#python-desktop-mode-control-any-pc-game)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Hands-10b981?style=for-the-badge)](#how-it-works)

---

## Live Recorded Demo

[![Virtual Steering Wheel — Live Webcam Hand-Tracking Demo](docs/assets/demo-preview.gif)](https://damncoolcoder.github.io/virtual-steering-wheel/demo.html)

> **Click the preview above** to watch the full 720p recording in the browser player ([demo.html](https://damncoolcoder.github.io/virtual-steering-wheel/demo.html)), or download the raw recording directly: [`docs/assets/virtual-steering-wheel-demo.webm`](docs/assets/virtual-steering-wheel-demo.webm).

---

## 3 Ways to Play (In-Built, Web & Local PC Games)

Switch modes anytime right from the top bar of the live app:

1. **🏁 In-Built Game (`Neon Highway Racer`):** Built-in 60 FPS HTML5 Canvas arcade racing game with an on-screen rotating **Cockpit Virtual Steering Wheel**, oncoming traffic, near-miss combos, gas/brake pedal HUD, and Arrow/WASD keyboard fallback.
2. **🌐 Web Game (Any Browser Racing Game):** Pick curated presets (**Slow Roads**, **HexGL**, **Car Simulator Arena**, **Poki Racing**, **CrazyGames Cars**) or paste any web game URL to load in the frame or open in a new tab.
3. **💻 Local PC Game (Asphalt, Trackmania, Forza, NFS, or Any `.exe`):** Browse for any installed `.exe` / `.lnk` game on your PC (or click presets like **Asphalt Legends Unite** / **Trackmania**), choose **Arrow Keys (`↑↓←→`)** or **WASD**, and launch directly through the **Local PC Key Bridge** (`python app.py`) — which safely streams your browser's MediaPipe hand steering into real OS keyboard events via `pynput` (with an automatic 1.5s dead-man key release).

## Project Overview

- **Browser Edition (Zero Install — GitHub Pages):** Try it live at **[https://damncoolcoder.github.io/virtual-steering-wheel/](https://damncoolcoder.github.io/virtual-steering-wheel/)**. MediaPipe Hands runs 100% locally in your browser via WebAssembly/WebGL (no video ever leaves your device).
- **Real-Time Hand-Axis Steering:** Detects 21 hand landmarks per hand, computes the angle between both wrists (`atan2(dy, dx)`), applies configurable dead-zone filtering & smoothing, and drives an on-screen rotating **Cockpit Virtual Steering Wheel** and telemetry gauges.
- **Built-In 720p Demo Video Recorder (`Record Demo Video` or `R` key):** Composites gameplay, webcam hand landmarks, and live steering telemetry onto a `1280×720` canvas stream via `MediaRecorder` for one-click `.webm` export.
- **Python Desktop Mode (`steering_wheel.py` & `app.py`):** Run `python app.py` to activate the Local PC Key Bridge + native Windows game file browser (`/api/bridge/browse`, `/api/bridge/launch`, `/api/bridge/control`), or run `python steering_wheel.py` for the standalone OpenCV + `pynput` window with `R`-key `.mp4` capture.

---

## How It Works

Hold both hands up to your webcam like gripping a steering wheel. Tilt your hands left or right to steer, close both fists to accelerate, and open both palms to brake.

### Gesture Controls

| Gesture | Action | Desktop Key (`pynput`) |
|---------|--------|------------------------|
| 👊 Both fists, hands level | Accelerate | `↑` UP |
| 👊 Both fists, tilt LEFT | Accelerate + steer left | `↑` + `←` |
| 👊 Both fists, tilt RIGHT | Accelerate + steer right | `↑` + `→` |
| 🖐️ Both palms open, level | Brake | `↓` DOWN |
| 🖐️ Both palms open, tilt LEFT | Brake + steer left | `↓` + `←` |
| 🖐️ Both palms open, tilt RIGHT | Brake + steer right | `↓` + `→` |
| 👊🖐️ One fist, one open | Neutral / Coast | — |
| No hands visible | Release all keys | — |

---

## Python Desktop Mode (Control Any PC Game)

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Run Native OpenCV Steering Controller

```bash
python steering_wheel.py
```

- Press **`R`** in the camera window to start/stop recording a demo video (`recordings/demo_capture_YYYYMMDD_HHMMSS.mp4`).
- Press **`Q`** or **`Esc`** to quit and release all held keys.

### 3. Run Local Web Server

```bash
python app.py
```

Open **`http://localhost:5000`** in your browser to launch the interactive Neon Highway Racer + browser MediaPipe webcam + demo video recorder. (Pass `--desktop-cv` to also run the server-side OpenCV/`pynput` thread and stream telemetry on `/api/steering`.)

---

## Project Structure

```text
virtual-steering-wheel/
├── docs/                                # GitHub Pages live web app
│   ├── index.html                       # Interactive MediaPipe Hands arcade + video recorder
│   ├── demo.html                        # Full 720p recorded demo player page
│   ├── styles.css                       # Responsive cockpit & sidebar HUD styles
│   ├── app.js                           # MediaPipe Hands CV, Neon Highway Racer, 720p MediaRecorder
│   └── assets/
│       ├── virtual-steering-wheel-demo.webm  # Full 720p recorded live demo
│       ├── demo-preview.gif             # Looping README preview
│       └── demo-preview.png             # Video poster frame
├── templates/
│   └── game.html                        # Legacy Flask iframe telemetry HUD (/legacy)
├── steering_wheel.py                    # Standalone OpenCV + MediaPipe + pynput desktop controller
├── app.py                               # Flask server serving docs/ and /api/steering
├── requirements.txt
└── README.md
```

---

## Configuration (`steering_wheel.py`)

| Setting | Default | Description |
|---------|---------|-------------|
| `CAMERA_INDEX` | `0` | `0` = built-in webcam, `1` = external USB camera |
| `DEAD_ZONE_DEG` | `12` | Degrees of tilt ignored at center to prevent jitter |
| `FLIP_CAMERA` | `True` | Mirror camera feed (selfie view) |
| `GRACE_FRAMES` | `8` | Frames before releasing keys if hands momentarily leave frame |
| `OPEN_FINGER_THRESH` | `3` | Extended fingers needed to register an open hand (brake) |

# Virtual Steering Wheel — Real-Time Hand Tracking & Arcade Controller

Control racing games using your hands in mid-air as a virtual steering wheel — powered by **MediaPipe Hands**, **OpenCV**, **Flask**, and **pynput**, plus a **zero-install browser edition** with an integrated arcade highway racer and **built-in 720p demo video capture**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-00b4ff?style=for-the-badge)](https://damncoolcoder.github.io/virtual-steering-wheel/)
[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](#python-desktop-mode-control-any-pc-game)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Hands-10b981?style=for-the-badge)](#how-it-works)

---

## Live Browser Demo (GitHub Pages)

Try it directly in your browser — **no installation needed** (webcam processing runs 100% locally on-device):

👉 **[https://damncoolcoder.github.io/virtual-steering-wheel/](https://damncoolcoder.github.io/virtual-steering-wheel/)**

### Browser Edition Features
- **Client-Side MediaPipe Hands:** Tracks 21 landmarks per hand in real time directly in your browser.
- **Playable Neon Highway Racer:** Built-in 60 FPS HTML5 Canvas arcade game with steering physics, oncoming traffic, near-miss combos, and high-score tracking (plus Arrow/WASD keyboard fallback).
- **Built-In Demo Video Capture (`Record Demo Video` or `R` key):** Composites your webcam + hand landmarks + live steering telemetry + gameplay into a `1280×720` `.webm` recording with instant in-browser preview & download.
- **Live Tuning:** Adjust dead zone, steering sensitivity, and selfie mirror flip in real time.

---

## How It Works

Hold both hands up to your webcam like gripping a steering wheel. Tilt your hands left or right to steer, make fists to accelerate, and open both palms to brake.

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

Use the local Python controller to drive **any desktop or browser racing game** that accepts Arrow Keys (Trackmania, TORCS, Hill Climb Racing, Chrome Dino, etc.) — now with built-in **`R`-key MP4 demo recording**.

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
├── docs/                  # GitHub Pages live web app (MediaPipe Hands + Canvas Racer + Video Recorder)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── templates/
│   └── game.html          # Original Flask iframe telemetry HUD (/legacy)
├── steering_wheel.py      # Standalone OpenCV + MediaPipe + pynput desktop controller (with R-key MP4 capture)
├── app.py                 # Flask server serving docs/ and /api/steering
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

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Camera won't open in browser | Use HTTPS (GitHub Pages) or `http://localhost:5000` and allow camera permissions |
| `[ERROR] Cannot open camera` in Python | Try `CAMERA_INDEX = 1` or `2` in `steering_wheel.py`, and close other apps using the webcam |
| Steering feels reversed | Toggle **Mirror Webcam** in the UI or `FLIP_CAMERA` in `steering_wheel.py` |
| Brake triggers too easily | Increase `OPEN_FINGER_THRESH = 4` in `steering_wheel.py` |

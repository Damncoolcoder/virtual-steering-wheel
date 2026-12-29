import argparse
import math
import os
import platform
import subprocess
import threading
import time
from flask import Flask, jsonify, render_template, request, send_from_directory
from flask_cors import CORS

# ==================== CONFIG ====================
CAMERA_INDEX       = 0
DEAD_ZONE_DEG      = 12
RELEASE_ZONE_DEG   = 6
SOFT_ZONE_DEG      = 25
FLIP_CAMERA        = True
MIN_DETECTION_CONF = 0.7
MIN_TRACKING_CONF  = 0.5
GRACE_FRAMES       = 8
OPEN_FINGER_THRESH = 3
BRIDGE_TIMEOUT_SEC = 1.5

steering_state = {
    'angle': 0.0,
    'direction': 'STRAIGHT',
    'strength': 0.0,
    'throttle': 'NEUTRAL',
    'both_hands': False,
    'left_open': False,
    'right_open': False,
    'fps': 0.0,
    'python_cv_active': False,
}
steering_lock = threading.Lock()


# ==================== OS KEY BRIDGE (FOR ASPHALT / PC & WEB GAMES) ====================
class DesktopKeyBridge:
    """Safely translates steering & throttle commands into OS-level keyboard presses via pynput."""

    def __init__(self):
        self.lock = threading.Lock()
        self.available = False
        self.keyboard = None
        self.Key = None
        self.held = set()
        self.enabled = False
        self.keymap = 'arrows'  # 'arrows' | 'wasd'
        self.last_heartbeat = 0.0
        self.last_state = {'direction': 'STRAIGHT', 'throttle': 'NEUTRAL'}

        try:
            from pynput.keyboard import Controller, Key
            self.keyboard = Controller()
            self.Key = Key
            self.available = True
        except Exception as exc:
            print(f"[WARN] pynput unavailable ({exc}); OS key injection disabled.")

        watchdog = threading.Thread(target=self._watchdog_loop, daemon=True)
        watchdog.start()

    def _keys_for_map(self, keymap):
        if keymap == 'wasd':
            return {'left': 'a', 'right': 'd', 'up': 'w', 'down': 's'}
        return {
            'left': self.Key.left,
            'right': self.Key.right,
            'up': self.Key.up,
            'down': self.Key.down,
        }

    def _release_all_locked(self):
        if not self.available:
            self.held.clear()
            return
        for k in list(self.held):
            try:
                self.keyboard.release(k)
            except Exception:
                pass
        self.held.clear()

    def release_all(self):
        with self.lock:
            self._release_all_locked()
            self.last_state = {'direction': 'STRAIGHT', 'throttle': 'NEUTRAL'}

    def apply(self, direction, throttle, keymap='arrows', enabled=True):
        with self.lock:
            if not self.available:
                return {'ok': False, 'error': 'pynput not installed'}

            keymap = 'wasd' if str(keymap).lower() == 'wasd' else 'arrows'
            if keymap != self.keymap or not enabled:
                self._release_all_locked()

            self.keymap = keymap
            self.enabled = bool(enabled)
            self.last_heartbeat = time.time()

            if not self.enabled:
                self.last_state = {'direction': 'STRAIGHT', 'throttle': 'NEUTRAL'}
                return {'ok': True, 'held': []}

            mapping = self._keys_for_map(keymap)
            desired = set()
            if direction == 'LEFT':
                desired.add(mapping['left'])
            elif direction == 'RIGHT':
                desired.add(mapping['right'])

            if throttle == 'ACCEL':
                desired.add(mapping['up'])
            elif throttle == 'BRAKE':
                desired.add(mapping['down'])

            # Release keys no longer desired
            for k in list(self.held - desired):
                try:
                    self.keyboard.release(k)
                except Exception:
                    pass
                self.held.discard(k)

            # Press newly desired keys
            for k in list(desired - self.held):
                try:
                    self.keyboard.press(k)
                    self.held.add(k)
                except Exception:
                    pass

            self.last_state = {'direction': direction, 'throttle': throttle}
            return {'ok': True, 'held': [str(k) for k in self.held]}

    def _watchdog_loop(self):
        """Dead-man switch: release all keys if browser stops sending updates."""
        while True:
            time.sleep(0.35)
            with self.lock:
                if self.held and (time.time() - self.last_heartbeat) > BRIDGE_TIMEOUT_SEC:
                    self._release_all_locked()
                    self.last_state = {'direction': 'STRAIGHT', 'throttle': 'NEUTRAL'}

    def status(self):
        with self.lock:
            return {
                'online': True,
                'pynput_available': self.available,
                'enabled': self.enabled,
                'keymap': self.keymap,
                'held': [str(k) for k in self.held],
                'os': platform.system(),
                'python_cv_active': steering_state['python_cv_active'],
            }


key_bridge = DesktopKeyBridge()


def start_python_cv_thread():
    """Optional server-side OpenCV + MediaPipe + pynput loop (--desktop-cv)."""
    import cv2
    import mediapipe as mp
    import numpy as np

    mp_hands = mp.solutions.hands

    def is_open_hand(hand_landmarks):
        tips = [8, 12, 16, 20]
        pips = [6, 10, 14, 18]
        extended = sum(
            1 for tip, pip in zip(tips, pips)
            if hand_landmarks.landmark[tip].y < hand_landmarks.landmark[pip].y
        )
        return extended >= OPEN_FINGER_THRESH

    def worker():
        backend = cv2.CAP_AVFOUNDATION if platform.system() == "Darwin" else cv2.CAP_ANY
        cap = cv2.VideoCapture(CAMERA_INDEX, backend)
        if not cap.isOpened():
            cap = cv2.VideoCapture(CAMERA_INDEX)
        if not cap.isOpened():
            print("[WARN] Python CV could not open camera. Browser webcam mode remains available.")
            return

        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        cap.set(cv2.CAP_PROP_FPS, 60)
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

        hands = mp_hands.Hands(
            static_image_mode=False,
            max_num_hands=2,
            model_complexity=0,
            min_detection_confidence=MIN_DETECTION_CONF,
            min_tracking_confidence=MIN_TRACKING_CONF,
        )

        prev_time = time.time()
        angle = 0.0
        direction = "STRAIGHT"
        strength = 0.0
        throttle_mode = "NEUTRAL"
        left_open = right_open = False
        lost_frames = 0

        with steering_lock:
            steering_state['python_cv_active'] = True

        try:
            while True:
                ret, frame = cap.read()
                if not ret or frame is None:
                    time.sleep(0.01)
                    continue
                if FLIP_CAMERA:
                    frame = cv2.flip(frame, 1)

                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                rgb.flags.writeable = False
                results = hands.process(rgb)
                rgb.flags.writeable = True

                both_visible = False
                if results.multi_hand_landmarks:
                    detected = [
                        (hl.landmark[0].x, hl.landmark[0].y, is_open_hand(hl))
                        for hl in results.multi_hand_landmarks
                    ]
                    if len(detected) >= 2:
                        detected.sort(key=lambda item: item[0])
                        both_visible = True
                        lost_frames = 0
                        lx_n, ly_n, left_open = detected[0]
                        rx_n, ry_n, right_open = detected[1]
                        dx = rx_n - lx_n
                        dy = ry_n - ly_n
                        angle = math.degrees(math.atan2(dy, dx))
                        direction = "LEFT" if angle < -DEAD_ZONE_DEG else ("RIGHT" if angle > DEAD_ZONE_DEG else "STRAIGHT")
                        strength = 0.0 if direction == "STRAIGHT" else min(1.0, (abs(angle) - DEAD_ZONE_DEG) / (SOFT_ZONE_DEG - DEAD_ZONE_DEG))
                        throttle_mode = "ACCEL" if (not left_open and not right_open) else ("BRAKE" if (left_open and right_open) else "NEUTRAL")
                        key_bridge.apply(direction, throttle_mode, keymap=key_bridge.keymap, enabled=True)
                    else:
                        lost_frames += 1
                        if lost_frames >= GRACE_FRAMES:
                            key_bridge.release_all()
                            angle, direction, strength = 0.0, "STRAIGHT", 0.0
                            throttle_mode = "NEUTRAL"
                            left_open = right_open = False
                else:
                    lost_frames += 1
                    if lost_frames >= GRACE_FRAMES:
                        key_bridge.release_all()
                        angle, direction, strength = 0.0, "STRAIGHT", 0.0
                        throttle_mode = "NEUTRAL"
                        left_open = right_open = False

                now = time.time()
                fps = 1.0 / max(now - prev_time, 1e-6)
                prev_time = now

                with steering_lock:
                    steering_state.update({
                        'angle': angle,
                        'direction': direction,
                        'strength': strength,
                        'throttle': throttle_mode,
                        'both_hands': both_visible,
                        'left_open': left_open,
                        'right_open': right_open,
                        'fps': fps,
                    })
        finally:
            key_bridge.release_all()
            hands.close()
            cap.release()
            with steering_lock:
                steering_state['python_cv_active'] = False

    thread = threading.Thread(target=worker, daemon=True)
    thread.start()


# ==================== FLASK APP ====================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DOCS_DIR = os.path.join(BASE_DIR, 'docs')

app = Flask(__name__, template_folder='templates')
CORS(app, resources={r"/api/*": {"origins": "*"}})


@app.route('/')
def index():
    return send_from_directory(DOCS_DIR, 'index.html')


@app.route('/<path:filename>')
def serve_docs_asset(filename):
    target = os.path.join(DOCS_DIR, filename)
    if os.path.isfile(target):
        return send_from_directory(DOCS_DIR, filename)
    return jsonify({'error': 'Not found'}), 404


@app.route('/legacy')
def legacy_view():
    return render_template('game.html')


@app.route('/api/steering')
def get_steering():
    with steering_lock:
        return jsonify(steering_state)


@app.route('/api/health')
def health():
    return jsonify({'status': 'ok', **key_bridge.status()})


@app.route('/api/bridge/status', methods=['GET'])
def bridge_status():
    return jsonify(key_bridge.status())


@app.route('/api/bridge/control', methods=['POST'])
def bridge_control():
    payload = request.get_json(silent=True) or {}
    direction = str(payload.get('direction', 'STRAIGHT')).upper()
    throttle = str(payload.get('throttle', 'NEUTRAL')).upper()
    keymap = str(payload.get('keymap', 'arrows')).lower()
    enabled = bool(payload.get('enabled', True))
    result = key_bridge.apply(direction, throttle, keymap=keymap, enabled=enabled)
    return jsonify(result)


@app.route('/api/bridge/release', methods=['POST'])
def bridge_release():
    key_bridge.release_all()
    return jsonify({'ok': True})


@app.route('/api/bridge/browse', methods=['POST'])
def bridge_browse():
    """Open a native OS file picker dialog in an isolated subprocess (thread-safe for Flask)."""
    try:
        if platform.system() == 'Windows':
            ps_script = (
                "Add-Type -AssemblyName System.Windows.Forms; "
                "$f = New-Object System.Windows.Forms.Form; "
                "$f.TopMost = $true; $f.StartPosition = 'CenterScreen'; "
                "$d = New-Object System.Windows.Forms.OpenFileDialog; "
                "$d.Title = 'Select Local PC Game Executable or Shortcut'; "
                "$d.Filter = 'Games & Shortcuts (*.exe;*.lnk;*.bat;*.cmd;*.url)|*.exe;*.lnk;*.bat;*.cmd;*.url|All Files (*.*)|*.*'; "
                "if ($d.ShowDialog($f) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }; "
                "$f.Dispose()"
            )
            proc = subprocess.run(
                ['powershell', '-NoProfile', '-STA', '-Command', ps_script],
                capture_output=True, text=True, timeout=180,
            )
            path = proc.stdout.strip()
        else:
            py_script = (
                "import tkinter as tk; from tkinter import filedialog; "
                "r = tk.Tk(); r.withdraw(); "
                "print(filedialog.askopenfilename(title='Select Local PC Game')); r.destroy()"
            )
            proc = subprocess.run(
                ['python3', '-c', py_script],
                capture_output=True, text=True, timeout=180,
            )
            path = proc.stdout.strip()

        if not path:
            return jsonify({'ok': False, 'cancelled': True})
        return jsonify({'ok': True, 'path': path, 'name': os.path.basename(path)})
    except Exception as exc:
        return jsonify({'ok': False, 'error': str(exc)}), 500


@app.route('/api/bridge/apps', methods=['GET'])
def bridge_list_apps():
    """List installed Windows Start Menu / Microsoft Store apps (e.g. Asphalt 8) via Get-StartApps."""
    if platform.system() != 'Windows':
        return jsonify({'ok': False, 'apps': [], 'error': 'Windows app scanning is only available on Windows.'})
    try:
        import json as _json
        cmd = [
            'powershell', '-NoProfile', '-Command',
            'Get-StartApps | Sort-Object Name | Select-Object Name, AppID | ConvertTo-Json -Compress'
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
        if proc.returncode != 0 or not proc.stdout.strip():
            return jsonify({'ok': False, 'apps': [], 'error': proc.stderr.strip() or 'Failed to query installed apps.'})
        raw = _json.loads(proc.stdout)
        if isinstance(raw, dict):
            raw = [raw]
        apps = [
            {
                'name': item.get('Name', ''),
                'appId': item.get('AppID', ''),
                'target': f"shell:AppsFolder\\{item.get('AppID', '')}",
            }
            for item in raw
            if item.get('Name') and item.get('AppID')
        ]
        return jsonify({'ok': True, 'apps': apps})
    except Exception as exc:
        return jsonify({'ok': False, 'apps': [], 'error': str(exc)}), 500


@app.route('/api/bridge/launch', methods=['POST'])
def bridge_launch():
    """Launch a selected local game executable, shortcut, Windows Store app (shell:AppsFolder\\...), or store URI."""
    payload = request.get_json(silent=True) or {}
    target = str(payload.get('target', '')).strip()
    if not target:
        return jsonify({'ok': False, 'error': 'No game path, Windows App ID, or launch URI provided.'}), 400

    allowed_schemes = (
        'steam://', 'xbox://', 'ms-windows-store://',
        'com.epicgames.launcher://', 'asphalt9://', 'shell:appsfolder\\',
    )
    lower_t = target.lower()
    is_uri = lower_t.startswith(allowed_schemes)

    if not is_uri and not os.path.exists(target):
        return jsonify({'ok': False, 'error': f'File not found: {target}'}), 404

    try:
        if platform.system() == 'Windows':
            if lower_t.startswith('shell:appsfolder\\'):
                subprocess.Popen(['explorer.exe', target])
            else:
                os.startfile(target)  # type: ignore[attr-defined]
        elif platform.system() == 'Darwin':
            subprocess.Popen(['open', target])
        else:
            subprocess.Popen(['xdg-open', target])
        return jsonify({'ok': True, 'launched': target})
    except Exception as exc:
        return jsonify({'ok': False, 'error': str(exc)}), 500


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Virtual Steering Wheel — Web Server & Desktop Key Bridge')
    parser.add_argument('--port', type=int, default=int(os.environ.get('PORT', 5000)))
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument(
        '--desktop-cv',
        action='store_true',
        default=os.environ.get('ENABLE_PYTHON_CV') == '1',
        help='Also start server-side Python OpenCV webcam thread (default uses browser MediaPipe + Local Key Bridge).',
    )
    args = parser.parse_args()

    if args.desktop_cv:
        start_python_cv_thread()

    print("=" * 66)
    print("  Virtual Steering Wheel — Web App + Local PC Key Bridge")
    print(f"  Open: http://localhost:{args.port}")
    print("  Desktop Key Bridge: ACTIVE (supports Asphalt, PC .exe & Web Games)")
    print("=" * 66)

    app.run(debug=False, port=args.port, host=args.host)

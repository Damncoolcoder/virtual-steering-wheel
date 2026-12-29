import argparse
import math
import os
import platform
import threading
import time
from flask import Flask, jsonify, render_template, send_from_directory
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


def start_python_cv_thread():
    """Optional server-side OpenCV + MediaPipe + pynput loop (--desktop-cv)."""
    import cv2
    import mediapipe as mp
    import numpy as np
    from pynput.keyboard import Key, Controller

    keyboard = Controller()
    mp_hands = mp.solutions.hands

    def is_open_hand(hand_landmarks):
        tips = [8, 12, 16, 20]
        pips = [6, 10, 14, 18]
        extended = sum(
            1 for tip, pip in zip(tips, pips)
            if hand_landmarks.landmark[tip].y < hand_landmarks.landmark[pip].y
        )
        return extended >= OPEN_FINGER_THRESH

    class SteeringController:
        def __init__(self):
            self.keys_held = {Key.left: False, Key.right: False, Key.up: False, Key.down: False}
            self.angle_history = []
            self.HISTORY_LEN = 1

        def _press(self, key):
            if not self.keys_held[key]:
                keyboard.press(key)
                self.keys_held[key] = True

        def _release(self, key):
            if self.keys_held[key]:
                keyboard.release(key)
                self.keys_held[key] = False

        def release_all(self):
            for key in list(self.keys_held.keys()):
                try:
                    keyboard.release(key)
                except Exception:
                    pass
                self.keys_held[key] = False
            self.angle_history.clear()

        def smooth_angle(self, raw_angle):
            self.angle_history.append(raw_angle)
            if len(self.angle_history) > self.HISTORY_LEN:
                self.angle_history.pop(0)
            return float(np.mean(self.angle_history))

        def update_steer(self, left_wrist, right_wrist):
            dx = right_wrist[0] - left_wrist[0]
            dy = right_wrist[1] - left_wrist[1]
            angle = self.smooth_angle(math.degrees(math.atan2(dy, dx)))

            direction = "STRAIGHT"
            if angle < -DEAD_ZONE_DEG:
                direction = "LEFT"
            elif angle > DEAD_ZONE_DEG:
                direction = "RIGHT"
            elif self.keys_held[Key.left] and angle > -RELEASE_ZONE_DEG:
                direction = "STRAIGHT"
            elif self.keys_held[Key.right] and angle < RELEASE_ZONE_DEG:
                direction = "STRAIGHT"

            strength = 0.0
            if direction == "LEFT":
                strength = min(1.0, (abs(angle) - DEAD_ZONE_DEG) / (SOFT_ZONE_DEG - DEAD_ZONE_DEG))
                self._press(Key.left)
                self._release(Key.right)
            elif direction == "RIGHT":
                strength = min(1.0, (abs(angle) - DEAD_ZONE_DEG) / (SOFT_ZONE_DEG - DEAD_ZONE_DEG))
                self._press(Key.right)
                self._release(Key.left)
            else:
                self._release(Key.left)
                self._release(Key.right)

            return angle, direction, strength

        def update_throttle(self, left_open, right_open):
            if (not left_open) and (not right_open):
                self._press(Key.up)
                self._release(Key.down)
                return "ACCEL"
            elif left_open and right_open:
                self._press(Key.down)
                self._release(Key.up)
                return "BRAKE"
            else:
                self._release(Key.up)
                self._release(Key.down)
                return "NEUTRAL"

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

        controller = SteeringController()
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
                        angle, direction, strength = controller.update_steer((lx_n, ly_n), (rx_n, ry_n))
                        throttle_mode = controller.update_throttle(left_open, right_open)
                    else:
                        lost_frames += 1
                        if lost_frames >= GRACE_FRAMES:
                            controller.release_all()
                            angle, direction, strength = 0.0, "STRAIGHT", 0.0
                            throttle_mode = "NEUTRAL"
                            left_open = right_open = False
                else:
                    lost_frames += 1
                    if lost_frames >= GRACE_FRAMES:
                        controller.release_all()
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
            controller.release_all()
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
CORS(app)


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
    return jsonify({'status': 'ok', 'python_cv_active': steering_state['python_cv_active']})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Virtual Steering Wheel Web Server')
    parser.add_argument('--port', type=int, default=int(os.environ.get('PORT', 5000)))
    parser.add_argument('--host', default='0.0.0.0')
    parser.add_argument(
        '--desktop-cv',
        action='store_true',
        default=os.environ.get('ENABLE_PYTHON_CV') == '1',
        help='Start server-side Python OpenCV/pynput webcam thread (instead of browser MediaPipe webcam).',
    )
    args = parser.parse_args()

    if args.desktop_cv:
        start_python_cv_thread()

    print("=" * 60)
    print("  Virtual Steering Wheel — Local Web Server")
    print(f"  Open: http://localhost:{args.port}")
    print("  Mode:", "Python Desktop CV + Web UI" if args.desktop_cv else "Browser MediaPipe Hands + Video Recorder")
    print("=" * 60)

    app.run(debug=False, port=args.port, host=args.host)

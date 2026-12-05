"""
Windows Hand Gesture Mouse Controller
-------------------------------------
Controls your Windows 10 / 11 cursor using hand gestures through your built-in
webcam with Python 3, OpenCV, MediaPipe Hands, and native Windows SendInput / PyAutoGUI.

Gestures:
  - Move index finger         -> Move cursor smoothly
  - Quick pinch (thumb+index) -> Left click (with cooldown)
  - Pinch & hold (thumb+index)-> Click & drag; release to drop
  - Pinch (thumb+middle)      -> Right click
  - Two fingers up, move Y    -> Vertical scroll
  - Closed fist (hold)        -> Pause / resume tracking
  - Press Q                   -> Quit
"""

from __future__ import annotations

import ctypes
import math
import platform
import sys
import time
from typing import Optional, Tuple

import cv2
import mediapipe as mp
import pyautogui


# ==============================================================================
# CONFIG — Tweak sensitivity, smoothing, pinch distance, and camera here
# ==============================================================================
CONFIG = {
    # Camera & Preview Window
    "CAMERA_INDEX": 0,                  # 0 = built-in laptop webcam
    "CAMERA_WIDTH": 1280,
    "CAMERA_HEIGHT": 720,
    "USE_DSHOW_ON_WINDOWS": True,       # Opens Windows built-in webcams faster via DirectShow
    "MIRROR_CAMERA": True,              # True = mirror horizontally so motion feels natural
    "SHOW_PREVIEW": True,               # Show small OpenCV preview window
    "PREVIEW_WIDTH": 520,               # Width of preview window in pixels
    "PREVIEW_TITLE": "Windows Gesture Mouse (Press Q to Quit)",

    # Active Comfort Zone (center area of camera mapped to full Windows screen)
    # Increase margins to reach every corner without stretching your arm.
    "FRAME_MARGIN_X": 0.22,             # 22% inset on left & right edges
    "FRAME_MARGIN_Y_TOP": 0.16,         # 16% inset from top
    "FRAME_MARGIN_Y_BOTTOM": 0.28,      # 28% inset from bottom (comfortable resting height)

    # Cursor Smoothing & Sensitivity
    "SENSITIVITY": 1.08,                # > 1.0 reaches edges faster; 1.0 = exact ROI mapping
    "SMOOTHING_MIN": 0.18,              # Heavy smoothing when moving slowly (stops jitter)
    "SMOOTHING_MAX": 0.58,              # Snappier tracking during fast hand sweeps
    "VELOCITY_THRESHOLD": 0.035,        # Normalized speed threshold between slow & fast smoothing
    "CURSOR_DEADZONE_PX": 1.5,          # Ignore micro movements smaller than this many pixels

    # Pinch & Click Detection (ratios relative to palm size so hand distance scales cleanly)
    "PINCH_THRESHOLD": 0.34,            # Thumb + Index pinch ratio to trigger click/drag
    "PINCH_RELEASE_HYSTERESIS": 1.32,   # Multiplier before releasing a pinch (prevents drop flicker)
    "RIGHT_CLICK_THRESHOLD": 0.34,      # Thumb + Middle pinch ratio for right click
    "PINCH_HOLD_SECONDS": 0.26,         # Hold pinch longer than this to start click-and-drag
    "CLICK_FREEZE_SECONDS": 0.12,       # Stabilize cursor briefly when pinch starts for accurate clicks
    "CLICK_COOLDOWN_SECONDS": 0.40,     # Minimum time between consecutive clicks

    # Scrolling (Index + Middle fingers up)
    "SCROLL_SENSITIVITY": 28.0,         # Higher = faster scrolling
    "SCROLL_DEADZONE": 0.004,           # Ignore tiny vertical tremors while holding two fingers
    "INVERT_SCROLL": False,             # False = standard Windows wheel; True = natural/touchpad style

    # Pause / Resume (Closed Fist)
    "FIST_HOLD_SECONDS": 0.55,          # Hold closed fist this long to toggle Pause / Resume
    "FIST_COOLDOWN_SECONDS": 1.20,      # Cooldown after toggling pause state

    # MediaPipe Detection Confidence
    "MIN_DETECTION_CONFIDENCE": 0.72,
    "MIN_TRACKING_CONFIDENCE": 0.72,

    # Windows Mouse Backend
    #   True  -> Uses native Win32 user32 mouse_event/SetCursorPos + DPI awareness (fastest)
    #   False -> Uses PyAutoGUI directly
    "USE_WIN32_BACKEND": True,
}
# ==============================================================================


IS_WINDOWS = platform.system() == "Windows"

# Prevent Windows 125%/150%/200% DPI scaling from offsetting cursor coordinates
if IS_WINDOWS:
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(2)  # Per-monitor DPI aware
    except Exception:
        try:
            ctypes.windll.user32.SetProcessDPIAware()
        except Exception:
            pass

pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0


def dist_2d(p1, p2) -> float:
    return math.hypot(p1.x - p2.x, p1.y - p2.y)


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


class WindowsMouseBackend:
    """Fast DPI-aware mouse backend for Windows (Win32 API with PyAutoGUI fallback)."""

    MOUSEEVENTF_LEFTDOWN = 0x0002
    MOUSEEVENTF_LEFTUP = 0x0004
    MOUSEEVENTF_RIGHTDOWN = 0x0008
    MOUSEEVENTF_RIGHTUP = 0x0010
    MOUSEEVENTF_WHEEL = 0x0800
    WHEEL_DELTA = 120

    def __init__(self, config: dict):
        self.cfg = config
        self.use_win32 = IS_WINDOWS and bool(config["USE_WIN32_BACKEND"])
        if self.use_win32:
            self.user32 = ctypes.windll.user32
            self.screen_w = int(self.user32.GetSystemMetrics(0))
            self.screen_h = int(self.user32.GetSystemMetrics(1))
        else:
            self.user32 = None
            self.screen_w, self.screen_h = pyautogui.size()

        self.is_dragging = False
        self.current_x = self.screen_w / 2
        self.current_y = self.screen_h / 2

    def move(self, x: float, y: float) -> None:
        ix = int(clamp(x, 0, self.screen_w - 1))
        iy = int(clamp(y, 0, self.screen_h - 1))
        self.current_x, self.current_y = ix, iy

        if self.use_win32 and self.user32 is not None:
            self.user32.SetCursorPos(ix, iy)
        else:
            pyautogui.moveTo(ix, iy, _pause=False)

    def left_click(self) -> None:
        if self.use_win32 and self.user32 is not None:
            self.user32.mouse_event(self.MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
            self.user32.mouse_event(self.MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
        else:
            pyautogui.click(button="left", _pause=False)

    def right_click(self) -> None:
        if self.use_win32 and self.user32 is not None:
            self.user32.mouse_event(self.MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, 0)
            self.user32.mouse_event(self.MOUSEEVENTF_RIGHTUP, 0, 0, 0, 0)
        else:
            pyautogui.click(button="right", _pause=False)

    def start_drag(self) -> None:
        if self.is_dragging:
            return
        self.is_dragging = True
        if self.use_win32 and self.user32 is not None:
            self.user32.mouse_event(self.MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
        else:
            pyautogui.mouseDown(button="left", _pause=False)

    def end_drag(self) -> None:
        if not self.is_dragging:
            return
        self.is_dragging = False
        if self.use_win32 and self.user32 is not None:
            self.user32.mouse_event(self.MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
        else:
            pyautogui.mouseUp(button="left", _pause=False)

    def scroll(self, clicks: int) -> None:
        if clicks == 0:
            return
        if self.use_win32 and self.user32 is not None:
            self.user32.mouse_event(self.MOUSEEVENTF_WHEEL, 0, 0, int(clicks * 40), 0)
        else:
            pyautogui.scroll(int(clicks), _pause=False)

    def close(self) -> None:
        if self.is_dragging:
            self.end_drag()


class GestureController:
    """Classifies MediaPipe hand landmarks into smooth Windows mouse actions."""

    def __init__(self, config: dict, mouse: WindowsMouseBackend):
        self.cfg = config
        self.mouse = mouse

        self.paused = False
        self.gesture_label = "Waiting for hand"

        # Smoothed cursor state
        self.smooth_x: Optional[float] = None
        self.smooth_y: Optional[float] = None
        self.prev_raw_x: Optional[float] = None
        self.prev_raw_y: Optional[float] = None

        # Pinch & drag state
        self.left_pinching = False
        self.left_pinch_start = 0.0
        self.last_left_click_time = 0.0

        # Right click latch
        self.right_pinching = False
        self.last_right_click_time = 0.0

        # Scroll state
        self.prev_scroll_y: Optional[float] = None

        # Fist pause/resume state
        self.fist_start_time: Optional[float] = None
        self.fist_toggled = False
        self.last_pause_toggle_time = 0.0

    @staticmethod
    def _is_finger_extended(lm, tip_idx: int, pip_idx: int) -> bool:
        wrist = lm[0]
        return dist_2d(wrist, lm[tip_idx]) > dist_2d(wrist, lm[pip_idx]) * 1.12

    @staticmethod
    def _is_finger_curled(lm, tip_idx: int, pip_idx: int) -> bool:
        wrist = lm[0]
        return dist_2d(wrist, lm[tip_idx]) < dist_2d(wrist, lm[pip_idx]) * 1.06

    def _map_to_screen(self, norm_x: float, norm_y: float) -> Tuple[float, float]:
        mx = self.cfg["FRAME_MARGIN_X"]
        my_top = self.cfg["FRAME_MARGIN_Y_TOP"]
        my_bot = self.cfg["FRAME_MARGIN_Y_BOTTOM"]

        rx = (norm_x - mx) / max(0.05, 1.0 - 2.0 * mx)
        ry = (norm_y - my_top) / max(0.05, 1.0 - my_top - my_bot)

        sens = self.cfg["SENSITIVITY"]
        rx = 0.5 + (rx - 0.5) * sens
        ry = 0.5 + (ry - 0.5) * sens

        rx = clamp(rx, 0.0, 1.0)
        ry = clamp(ry, 0.0, 1.0)

        return rx * self.mouse.screen_w, ry * self.mouse.screen_h

    def _update_cursor(self, norm_x: float, norm_y: float) -> None:
        target_x, target_y = self._map_to_screen(norm_x, norm_y)

        if self.smooth_x is None or self.smooth_y is None:
            self.smooth_x, self.smooth_y = target_x, target_y
            self.prev_raw_x, self.prev_raw_y = norm_x, norm_y
            self.mouse.move(self.smooth_x, self.smooth_y)
            return

        speed = math.hypot(
            norm_x - (self.prev_raw_x or norm_x),
            norm_y - (self.prev_raw_y or norm_y),
        )
        self.prev_raw_x, self.prev_raw_y = norm_x, norm_y

        t = clamp(speed / max(1e-5, self.cfg["VELOCITY_THRESHOLD"]), 0.0, 1.0)
        alpha = self.cfg["SMOOTHING_MIN"] + t * (
            self.cfg["SMOOTHING_MAX"] - self.cfg["SMOOTHING_MIN"]
        )

        next_x = self.smooth_x + alpha * (target_x - self.smooth_x)
        next_y = self.smooth_y + alpha * (target_y - self.smooth_y)

        if math.hypot(next_x - self.smooth_x, next_y - self.smooth_y) >= self.cfg["CURSOR_DEADZONE_PX"]:
            self.smooth_x, self.smooth_y = next_x, next_y
            self.mouse.move(self.smooth_x, self.smooth_y)

    def process_landmarks(self, lm) -> str:
        now = time.time()

        wrist = lm[0]
        middle_mcp = lm[9]
        palm_size = max(0.04, dist_2d(wrist, middle_mcp))

        index_up = self._is_finger_extended(lm, 8, 6)
        middle_up = self._is_finger_extended(lm, 12, 10)
        ring_up = self._is_finger_extended(lm, 16, 14)
        pinky_up = self._is_finger_extended(lm, 20, 18)

        index_curled = self._is_finger_curled(lm, 8, 6)
        middle_curled = self._is_finger_curled(lm, 12, 10)
        ring_curled = self._is_finger_curled(lm, 16, 14)
        pinky_curled = self._is_finger_curled(lm, 20, 18)

        thumb_index_ratio = dist_2d(lm[4], lm[8]) / palm_size
        thumb_middle_ratio = dist_2d(lm[4], lm[12]) / palm_size
        thumb_tucked = dist_2d(lm[4], lm[5]) / palm_size < 0.72

        # 1. Closed Fist -> Pause / Resume toggle
        is_fist = index_curled and middle_curled and ring_curled and pinky_curled and thumb_tucked
        if is_fist and not self.mouse.is_dragging:
            self.prev_scroll_y = None
            if self.fist_start_time is None:
                self.fist_start_time = now
                self.fist_toggled = False
            elif (
                not self.fist_toggled
                and (now - self.fist_start_time) >= self.cfg["FIST_HOLD_SECONDS"]
                and (now - self.last_pause_toggle_time) >= self.cfg["FIST_COOLDOWN_SECONDS"]
            ):
                self.paused = not self.paused
                self.fist_toggled = True
                self.last_pause_toggle_time = now
                if self.paused:
                    self.mouse.end_drag()
                    self.left_pinching = False

            self.gesture_label = "Paused (Fist)" if self.paused else "Fist -> Hold to Pause"
            return self.gesture_label
        else:
            self.fist_start_time = None
            self.fist_toggled = False

        if self.paused:
            self.gesture_label = "Paused (Make Fist to Resume)"
            return self.gesture_label

        # 2. Thumb + Index Pinch -> Quick Left Click OR Hold to Drag & Release to Drop
        pinch_enter = self.cfg["PINCH_THRESHOLD"]
        pinch_exit = pinch_enter * self.cfg["PINCH_RELEASE_HYSTERESIS"]

        if not self.left_pinching and thumb_index_ratio < pinch_enter:
            self.left_pinching = True
            self.left_pinch_start = now
            self.prev_scroll_y = None
        elif self.left_pinching and thumb_index_ratio > pinch_exit:
            held_duration = now - self.left_pinch_start
            if self.mouse.is_dragging:
                self.mouse.end_drag()
                self.gesture_label = "Drop"
            elif (
                held_duration < self.cfg["PINCH_HOLD_SECONDS"]
                and (now - self.last_left_click_time) >= self.cfg["CLICK_COOLDOWN_SECONDS"]
            ):
                self.mouse.left_click()
                self.last_left_click_time = now
                self.gesture_label = "Left Click"
            self.left_pinching = False
            return self.gesture_label

        if self.left_pinching:
            held_duration = now - self.left_pinch_start
            if held_duration >= self.cfg["PINCH_HOLD_SECONDS"]:
                if not self.mouse.is_dragging:
                    self.mouse.start_drag()
                mid_x = (lm[4].x + lm[8].x) * 0.5
                mid_y = (lm[4].y + lm[8].y) * 0.5
                self._update_cursor(mid_x, mid_y)
                self.gesture_label = "Dragging (Release to Drop)"
            else:
                if held_duration > self.cfg["CLICK_FREEZE_SECONDS"]:
                    self._update_cursor(lm[8].x, lm[8].y)
                self.gesture_label = "Pinch (Hold to Drag)"
            return self.gesture_label

        # 3. Thumb + Middle Pinch -> Right Click
        right_enter = self.cfg["RIGHT_CLICK_THRESHOLD"]
        right_exit = right_enter * self.cfg["PINCH_RELEASE_HYSTERESIS"]

        if not self.right_pinching and thumb_middle_ratio < right_enter and thumb_index_ratio > pinch_exit:
            self.right_pinching = True
            self.prev_scroll_y = None
            if (now - self.last_right_click_time) >= self.cfg["CLICK_COOLDOWN_SECONDS"]:
                self.mouse.right_click()
                self.last_right_click_time = now
            self.gesture_label = "Right Click"
            return self.gesture_label
        elif self.right_pinching and thumb_middle_ratio > right_exit:
            self.right_pinching = False

        if self.right_pinching:
            self.gesture_label = "Right Click"
            return self.gesture_label

        # 4. Two Fingers Up (Index + Middle extended, Ring + Pinky curled) -> Scroll
        if index_up and middle_up and not ring_up and not pinky_up:
            scroll_y = (lm[8].y + lm[12].y) * 0.5
            if self.prev_scroll_y is not None:
                dy = scroll_y - self.prev_scroll_y
                if abs(dy) > self.cfg["SCROLL_DEADZONE"]:
                    direction = 1 if self.cfg["INVERT_SCROLL"] else -1
                    steps = int(dy * 100 * self.cfg["SCROLL_SENSITIVITY"] * 0.12 * direction)
                    if steps != 0:
                        self.mouse.scroll(steps)
            self.prev_scroll_y = scroll_y
            self.gesture_label = "Scroll (2 Fingers)"
            return self.gesture_label
        else:
            self.prev_scroll_y = None

        # 5. Move Index Finger -> Move Cursor
        if index_up:
            self._update_cursor(lm[8].x, lm[8].y)
            self.gesture_label = "Move Cursor"
            return self.gesture_label

        self.gesture_label = "Idle"
        return self.gesture_label


def open_windows_webcam(config: dict) -> cv2.VideoCapture:
    idx = int(config["CAMERA_INDEX"])
    if IS_WINDOWS and config["USE_DSHOW_ON_WINDOWS"]:
        cap = cv2.VideoCapture(idx, cv2.CAP_DSHOW)
        if cap.isOpened():
            return cap
        cap.release()
    return cv2.VideoCapture(idx)


def draw_preview_overlay(frame, gesture_name: str, paused: bool, cfg: dict) -> None:
    h, w, _ = frame.shape

    x1 = int(cfg["FRAME_MARGIN_X"] * w)
    x2 = int((1.0 - cfg["FRAME_MARGIN_X"]) * w)
    y1 = int(cfg["FRAME_MARGIN_Y_TOP"] * h)
    y2 = int((1.0 - cfg["FRAME_MARGIN_Y_BOTTOM"]) * h)

    box_color = (90, 90, 95) if paused else (235, 165, 65)
    cv2.rectangle(frame, (x1, y1), (x2, y2), box_color, 2)

    banner_color = (26, 26, 32) if not paused else (48, 30, 32)
    cv2.rectangle(frame, (0, 0), (w, 46), banner_color, -1)

    cv2.putText(
        frame,
        f"Gesture: {gesture_name}",
        (14, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.72,
        (245, 245, 245),
        2,
        cv2.LINE_AA,
    )
    cv2.putText(
        frame,
        "Q: Quit",
        (w - 110, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.58,
        (185, 190, 200),
        1,
        cv2.LINE_AA,
    )


def main() -> None:
    cap = open_windows_webcam(CONFIG)
    if not cap.isOpened():
        print("Error: Could not open webcam. Check Windows Camera Privacy settings and CAMERA_INDEX in CONFIG.")
        sys.exit(1)

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, CONFIG["CAMERA_WIDTH"])
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, CONFIG["CAMERA_HEIGHT"])

    mp_hands = mp.solutions.hands
    mp_draw = mp.solutions.drawing_utils
    mp_styles = mp.solutions.drawing_styles

    hands = mp_hands.Hands(
        static_image_mode=False,
        max_num_hands=1,
        model_complexity=1,
        min_detection_confidence=CONFIG["MIN_DETECTION_CONFIDENCE"],
        min_tracking_confidence=CONFIG["MIN_TRACKING_CONFIDENCE"],
    )

    mouse = WindowsMouseBackend(CONFIG)
    controller = GestureController(CONFIG, mouse)

    print(f"Windows Gesture Mouse running ({mouse.screen_w}x{mouse.screen_h}). Press 'Q' to quit.")

    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                continue

            if CONFIG["MIRROR_CAMERA"]:
                frame = cv2.flip(frame, 1)

            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            rgb.flags.writeable = False
            results = hands.process(rgb)
            rgb.flags.writeable = True

            if results.multi_hand_landmarks:
                hand_landmarks = results.multi_hand_landmarks[0]
                gesture = controller.process_landmarks(hand_landmarks.landmark)

                if CONFIG["SHOW_PREVIEW"]:
                    mp_draw.draw_landmarks(
                        frame,
                        hand_landmarks,
                        mp_hands.HAND_CONNECTIONS,
                        mp_styles.get_default_hand_landmarks_style(),
                        mp_styles.get_default_hand_connections_style(),
                    )
            else:
                if mouse.is_dragging:
                    mouse.end_drag()
                controller.left_pinching = False
                controller.right_pinching = False
                controller.prev_scroll_y = None
                gesture = "Paused (No hand)" if controller.paused else "No hand detected"

            if CONFIG["SHOW_PREVIEW"]:
                draw_preview_overlay(frame, gesture, controller.paused, CONFIG)
                target_w = CONFIG["PREVIEW_WIDTH"]
                aspect = frame.shape[0] / max(1, frame.shape[1])
                preview = cv2.resize(frame, (target_w, int(target_w * aspect)))
                cv2.imshow(CONFIG["PREVIEW_TITLE"], preview)

                key = cv2.waitKey(1) & 0xFF
                if key in (ord("q"), ord("Q")):
                    break
            else:
                time.sleep(0.005)
    except KeyboardInterrupt:
        pass
    finally:
        mouse.close()
        hands.close()
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()

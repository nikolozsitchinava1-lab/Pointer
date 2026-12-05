"""
Hand Gesture Mac / Desktop Mouse Controller
-----------------------------------------
Tracks hand landmarks from your built-in webcam using OpenCV + MediaPipe Hands
and translates natural hand gestures into smooth cursor movement, clicks, drag-and-drop,
scrolling, and pause/resume control.

Supports two target modes:
  1. "local"      -> Controls the computer running this script (macOS via Quartz/PyAutoGUI, or Windows).
  2. "remote_mac" -> Runs on your Windows PC webcam and streams low-latency mouse events
                     over Wi-Fi to `mac_receiver.py` running on your Mac.
"""

from __future__ import annotations

import json
import math
import platform
import socket
import sys
import time
from typing import Optional, Tuple

import cv2
import mediapipe as mp
import pyautogui

# Optional native macOS Quartz backend for lower-latency local mouse events
IS_MACOS = platform.system() == "Darwin"
QUARTZ_AVAILABLE = False
if IS_MACOS:
    try:
        from Quartz.CoreGraphics import (  # type: ignore
            CGEventCreateMouseEvent,
            CGEventCreateScrollWheelEvent,
            CGEventPost,
            kCGEventLeftMouseDown,
            kCGEventLeftMouseDragged,
            kCGEventLeftMouseUp,
            kCGEventMouseMoved,
            kCGEventRightMouseDown,
            kCGEventRightMouseUp,
            kCGHIDEventTap,
            kCGMouseButtonLeft,
            kCGMouseButtonRight,
            kCGScrollEventUnitPixel,
        )

        QUARTZ_AVAILABLE = True
    except Exception:
        QUARTZ_AVAILABLE = False


# ==============================================================================
# CONFIG — Tweak sensitivity, smoothing, pinch thresholds, and mode here
# ==============================================================================
CONFIG = {
    # Target Mode:
    #   "remote_mac" -> Run on Windows webcam, control Mac running mac_receiver.py
    #   "local"      -> Control this computer directly (Mac or Windows)
    "TARGET_MODE": "local",
    "REMOTE_MAC_HOST": "192.168.1.50",  # Your Mac's local IP address (for remote_mac mode)
    "REMOTE_MAC_PORT": 5055,            # UDP port matching mac_receiver.py

    # Camera & Preview Window
    "CAMERA_INDEX": 0,                  # 0 = built-in webcam
    "CAMERA_WIDTH": 1280,
    "CAMERA_HEIGHT": 720,
    "MIRROR_CAMERA": True,              # True = mirror horizontally so motion feels natural
    "SHOW_PREVIEW": True,               # Show small OpenCV preview window
    "PREVIEW_WIDTH": 520,               # Width of preview window in pixels (keeps it compact)
    "PREVIEW_TITLE": "Gesture Mouse Control (Press Q to Quit)",

    # Active Comfort Zone (center area of camera mapped to full screen)
    # Increase margins to cover the full screen with smaller hand movements.
    "FRAME_MARGIN_X": 0.22,             # 22% inset on left & right edges
    "FRAME_MARGIN_Y_TOP": 0.16,         # 16% inset from top
    "FRAME_MARGIN_Y_BOTTOM": 0.28,      # 28% inset from bottom (comfortable resting height)

    # Cursor Smoothing & Sensitivity
    "SENSITIVITY": 1.08,                # > 1.0 makes cursor reach corners faster; 1.0 = exact ROI map
    "SMOOTHING_MIN": 0.18,              # Heavy smoothing when hand is slow/still (reduces jitter)
    "SMOOTHING_MAX": 0.58,              # Lighter smoothing during fast flicks (reduces lag)
    "VELOCITY_THRESHOLD": 0.035,        # Normalized speed threshold between slow & fast smoothing
    "CURSOR_DEADZONE_PX": 1.5,          # Ignore micro movements smaller than this many pixels

    # Pinch & Click Detection (ratios relative to palm size so distance from camera scales well)
    "PINCH_THRESHOLD": 0.34,            # Thumb + Index pinch ratio to trigger click/drag
    "PINCH_RELEASE_HYSTERESIS": 1.32,   # Multiplier before releasing a pinch (prevents drop flicker)
    "RIGHT_CLICK_THRESHOLD": 0.34,      # Thumb + Middle pinch ratio for right click
    "PINCH_HOLD_SECONDS": 0.26,         # Hold pinch longer than this to start click-and-drag
    "CLICK_FREEZE_SECONDS": 0.12,       # Stabilize cursor briefly when pinch begins so clicks stay accurate
    "CLICK_COOLDOWN_SECONDS": 0.40,     # Minimum time between consecutive clicks

    # Scrolling (Index + Middle fingers up)
    "SCROLL_SENSITIVITY": 28.0,         # Higher = faster scrolling
    "SCROLL_DEADZONE": 0.004,           # Ignore tiny vertical hand tremors while scrolling
    "NATURAL_SCROLL": True,             # True = macOS natural scroll direction

    # Pause / Resume (Closed Fist)
    "FIST_HOLD_SECONDS": 0.55,          # Hold closed fist this long to toggle Pause / Resume
    "FIST_COOLDOWN_SECONDS": 1.20,      # Cooldown after toggling pause state

    # MediaPipe Detection Confidence
    "MIN_DETECTION_CONFIDENCE": 0.72,
    "MIN_TRACKING_CONFIDENCE": 0.72,

    # Backend Preference (local macOS)
    "USE_QUARTZ_ON_MAC": True,          # Uses native Quartz CGEvent on macOS if available
}
# ==============================================================================


pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0


def dist_2d(p1, p2) -> float:
    return math.hypot(p1.x - p2.x, p1.y - p2.y)


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


class MouseBackend:
    """Dispatches mouse actions locally (Quartz / PyAutoGUI) or over UDP to a Mac."""

    def __init__(self, config: dict):
        self.config = config
        self.target_mode = config["TARGET_MODE"]
        self.use_quartz = (
            self.target_mode == "local"
            and IS_MACOS
            and QUARTZ_AVAILABLE
            and config["USE_QUARTZ_ON_MAC"]
        )
        self.sock: Optional[socket.socket] = None
        self.remote_addr = (config["REMOTE_MAC_HOST"], int(config["REMOTE_MAC_PORT"]))

        if self.target_mode == "remote_mac":
            self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            # Default fallback dimensions until Mac receiver responds or standard 1440x900 logical
            self.screen_w, self.screen_h = 1440, 900
            self._query_remote_screen_size()
        else:
            self.screen_w, self.screen_h = pyautogui.size()

        self.is_dragging = False
        self.current_x = self.screen_w / 2
        self.current_y = self.screen_h / 2

    def _query_remote_screen_size(self) -> None:
        if not self.sock:
            return
        try:
            self.sock.settimeout(0.35)
            self.sock.sendto(json.dumps({"type": "hello"}).encode("utf-8"), self.remote_addr)
            data, _ = self.sock.recvfrom(1024)
            payload = json.loads(data.decode("utf-8"))
            if "screen_w" in payload and "screen_h" in payload:
                self.screen_w = int(payload["screen_w"])
                self.screen_h = int(payload["screen_h"])
                print(f"Connected to Mac receiver ({self.screen_w}x{self.screen_h})")
        except Exception:
            print(
                f"Streaming to {self.remote_addr[0]}:{self.remote_addr[1]} "
                "(start mac_receiver.py on your Mac to receive events)."
            )
        finally:
            self.sock.settimeout(None)

    def _send_remote(self, event: dict) -> None:
        if self.sock:
            try:
                self.sock.sendto(json.dumps(event).encode("utf-8"), self.remote_addr)
            except OSError:
                pass

    def move(self, x: float, y: float) -> None:
        x = clamp(x, 1, self.screen_w - 2)
        y = clamp(y, 1, self.screen_h - 2)
        self.current_x, self.current_y = x, y

        if self.target_mode == "remote_mac":
            # Send normalized coordinates so resolution differences stay exact
            self._send_remote(
                {
                    "type": "move",
                    "nx": round(x / self.screen_w, 5),
                    "ny": round(y / self.screen_h, 5),
                    "dragging": self.is_dragging,
                }
            )
            return

        if self.use_quartz:
            ev_type = kCGEventLeftMouseDragged if self.is_dragging else kCGEventMouseMoved
            ev = CGEventCreateMouseEvent(None, ev_type, (x, y), kCGMouseButtonLeft)
            CGEventPost(kCGHIDEventTap, ev)
        else:
            pyautogui.moveTo(int(x), int(y), _pause=False)

    def left_click(self) -> None:
        if self.target_mode == "remote_mac":
            self._send_remote({"type": "left_click"})
            return

        if self.use_quartz:
            pos = (self.current_x, self.current_y)
            down = CGEventCreateMouseEvent(None, kCGEventLeftMouseDown, pos, kCGMouseButtonLeft)
            up = CGEventCreateMouseEvent(None, kCGEventLeftMouseUp, pos, kCGMouseButtonLeft)
            CGEventPost(kCGHIDEventTap, down)
            CGEventPost(kCGHIDEventTap, up)
        else:
            pyautogui.click(button="left", _pause=False)

    def right_click(self) -> None:
        if self.target_mode == "remote_mac":
            self._send_remote({"type": "right_click"})
            return

        if self.use_quartz:
            pos = (self.current_x, self.current_y)
            down = CGEventCreateMouseEvent(None, kCGEventRightMouseDown, pos, kCGMouseButtonRight)
            up = CGEventCreateMouseEvent(None, kCGEventRightMouseUp, pos, kCGMouseButtonRight)
            CGEventPost(kCGHIDEventTap, down)
            CGEventPost(kCGHIDEventTap, up)
        else:
            pyautogui.click(button="right", _pause=False)

    def start_drag(self) -> None:
        if self.is_dragging:
            return
        self.is_dragging = True

        if self.target_mode == "remote_mac":
            self._send_remote({"type": "drag_start"})
            return

        if self.use_quartz:
            pos = (self.current_x, self.current_y)
            down = CGEventCreateMouseEvent(None, kCGEventLeftMouseDown, pos, kCGMouseButtonLeft)
            CGEventPost(kCGHIDEventTap, down)
        else:
            pyautogui.mouseDown(button="left", _pause=False)

    def end_drag(self) -> None:
        if not self.is_dragging:
            return
        self.is_dragging = False

        if self.target_mode == "remote_mac":
            self._send_remote({"type": "drag_end"})
            return

        if self.use_quartz:
            pos = (self.current_x, self.current_y)
            up = CGEventCreateMouseEvent(None, kCGEventLeftMouseUp, pos, kCGMouseButtonLeft)
            CGEventPost(kCGHIDEventTap, up)
        else:
            pyautogui.mouseUp(button="left", _pause=False)

    def scroll(self, amount: int) -> None:
        if amount == 0:
            return

        if self.target_mode == "remote_mac":
            self._send_remote({"type": "scroll", "amount": int(amount)})
            return

        if self.use_quartz:
            ev = CGEventCreateScrollWheelEvent(None, kCGScrollEventUnitPixel, 1, int(amount * 8))
            CGEventPost(kCGHIDEventTap, ev)
        else:
            pyautogui.scroll(int(amount), _pause=False)

    def close(self) -> None:
        if self.is_dragging:
            self.end_drag()
        if self.sock:
            self.sock.close()


class GestureController:
    """Classifies MediaPipe hand landmarks into smooth desktop mouse gestures."""

    def __init__(self, config: dict, mouse: MouseBackend):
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

        # Map comfortable center region [mx, 1 - mx] -> [0, 1]
        rx = (norm_x - mx) / max(0.05, 1.0 - 2.0 * mx)
        ry = (norm_y - my_top) / max(0.05, 1.0 - my_top - my_bot)

        # Apply sensitivity centered at 0.5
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

        # Adaptive EMA smoothing: steadier at low speed, responsive on fast sweeps
        speed = math.hypot(norm_x - (self.prev_raw_x or norm_x), norm_y - (self.prev_raw_y or norm_y))
        self.prev_raw_x, self.prev_raw_y = norm_x, norm_y

        t = clamp(speed / max(1e-5, self.cfg["VELOCITY_THRESHOLD"]), 0.0, 1.0)
        alpha = self.cfg["SMOOTHING_MIN"] + t * (self.cfg["SMOOTHING_MAX"] - self.cfg["SMOOTHING_MIN"])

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

        # Normalized pinch distances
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
            # Released pinch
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
                # Track midpoint between thumb and index smoothly while dragging
                mid_x = (lm[4].x + lm[8].x) * 0.5
                mid_y = (lm[4].y + lm[8].y) * 0.5
                self._update_cursor(mid_x, mid_y)
                self.gesture_label = "Dragging (Release to Drop)"
            else:
                # Stabilize cursor during initial pinch window so clicks don't drift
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
                    direction = -1 if self.cfg["NATURAL_SCROLL"] else 1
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


def draw_preview_overlay(frame, gesture_name: str, paused: bool, cfg: dict) -> None:
    h, w, _ = frame.shape

    # Draw active comfort zone rectangle
    x1 = int(cfg["FRAME_MARGIN_X"] * w)
    x2 = int((1.0 - cfg["FRAME_MARGIN_X"]) * w)
    y1 = int(cfg["FRAME_MARGIN_Y_TOP"] * h)
    y2 = int((1.0 - cfg["FRAME_MARGIN_Y_BOTTOM"]) * h)

    box_color = (90, 90, 95) if paused else (235, 165, 65)
    cv2.rectangle(frame, (x1, y1), (x2, y2), box_color, 2)

    # Top banner with current gesture label
    banner_color = (30, 30, 36) if not paused else (45, 32, 32)
    cv2.rectangle(frame, (0, 0), (w, 46), banner_color, -1)

    status_text = f"Gesture: {gesture_name}"
    mode_tag = "MAC REMOTE" if cfg["TARGET_MODE"] == "remote_mac" else "LOCAL"
    cv2.putText(frame, status_text, (14, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (245, 245, 245), 2, cv2.LINE_AA)
    cv2.putText(frame, f"[{mode_tag}] Q: Quit", (w - 235, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (185, 190, 200), 1, cv2.LINE_AA)


def main() -> None:
    cap = cv2.VideoCapture(CONFIG["CAMERA_INDEX"])
    if not cap.isOpened():
        print("Error: Could not open webcam. Check camera permissions and CAMERA_INDEX in CONFIG.")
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

    mouse = MouseBackend(CONFIG)
    controller = GestureController(CONFIG, mouse)

    print("Hand Gesture Controller running. Press 'Q' in the preview window to quit.")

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

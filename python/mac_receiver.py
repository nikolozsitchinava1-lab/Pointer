"""
Mac Receiver Daemon for Windows -> Mac Gesture Control
----------------------------------------------------
Run this lightweight script on your Mac when using TARGET_MODE = "remote_mac"
in gesture_control.py on your Windows PC.

Listens over local Wi-Fi/LAN on UDP port 5055 and translates incoming gesture
events into native macOS Quartz (or PyAutoGUI) mouse actions.
"""

from __future__ import annotations

import json
import platform
import socket

import pyautogui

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


LISTEN_HOST = "0.0.0.0"
LISTEN_PORT = 5055

pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0


def get_local_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def main() -> None:
    screen_w, screen_h = pyautogui.size()
    current_x, current_y = screen_w / 2, screen_h / 2
    dragging = False

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.bind((LISTEN_HOST, LISTEN_PORT))

    local_ip = get_local_ip()
    backend_name = "Quartz CoreGraphics" if QUARTZ_AVAILABLE else "PyAutoGUI"
    print(f"Mac Gesture Receiver listening on {local_ip}:{LISTEN_PORT} ({backend_name})")
    print(f"Screen resolution: {screen_w}x{screen_h}")
    print(f"Set REMOTE_MAC_HOST = \"{local_ip}\" in gesture_control.py on Windows.")

    try:
        while True:
            data, addr = sock.recvfrom(2048)
            try:
                msg = json.loads(data.decode("utf-8"))
            except json.JSONDecodeError:
                continue

            ev_type = msg.get("type")

            if ev_type == "hello":
                reply = json.dumps({"screen_w": screen_w, "screen_h": screen_h}).encode("utf-8")
                sock.sendto(reply, addr)

            elif ev_type == "move":
                nx = max(0.0, min(1.0, float(msg.get("nx", 0.5))))
                ny = max(0.0, min(1.0, float(msg.get("ny", 0.5))))
                current_x = nx * (screen_w - 1)
                current_y = ny * (screen_h - 1)
                dragging = bool(msg.get("dragging", dragging))

                if QUARTZ_AVAILABLE:
                    cg_type = kCGEventLeftMouseDragged if dragging else kCGEventMouseMoved
                    ev = CGEventCreateMouseEvent(None, cg_type, (current_x, current_y), kCGMouseButtonLeft)
                    CGEventPost(kCGHIDEventTap, ev)
                else:
                    pyautogui.moveTo(int(current_x), int(current_y), _pause=False)

            elif ev_type == "left_click":
                if QUARTZ_AVAILABLE:
                    pos = (current_x, current_y)
                    CGEventPost(kCGHIDEventTap, CGEventCreateMouseEvent(None, kCGEventLeftMouseDown, pos, kCGMouseButtonLeft))
                    CGEventPost(kCGHIDEventTap, CGEventCreateMouseEvent(None, kCGEventLeftMouseUp, pos, kCGMouseButtonLeft))
                else:
                    pyautogui.click(button="left", _pause=False)

            elif ev_type == "right_click":
                if QUARTZ_AVAILABLE:
                    pos = (current_x, current_y)
                    CGEventPost(kCGHIDEventTap, CGEventCreateMouseEvent(None, kCGEventRightMouseDown, pos, kCGMouseButtonRight))
                    CGEventPost(kCGHIDEventTap, CGEventCreateMouseEvent(None, kCGEventRightMouseUp, pos, kCGMouseButtonRight))
                else:
                    pyautogui.click(button="right", _pause=False)

            elif ev_type == "drag_start":
                dragging = True
                if QUARTZ_AVAILABLE:
                    ev = CGEventCreateMouseEvent(None, kCGEventLeftMouseDown, (current_x, current_y), kCGMouseButtonLeft)
                    CGEventPost(kCGHIDEventTap, ev)
                else:
                    pyautogui.mouseDown(button="left", _pause=False)

            elif ev_type == "drag_end":
                dragging = False
                if QUARTZ_AVAILABLE:
                    ev = CGEventCreateMouseEvent(None, kCGEventLeftMouseUp, (current_x, current_y), kCGMouseButtonLeft)
                    CGEventPost(kCGHIDEventTap, ev)
                else:
                    pyautogui.mouseUp(button="left", _pause=False)

            elif ev_type == "scroll":
                amount = int(msg.get("amount", 0))
                if amount != 0:
                    if QUARTZ_AVAILABLE:
                        ev = CGEventCreateScrollWheelEvent(None, kCGScrollEventUnitPixel, 1, amount * 8)
                        CGEventPost(kCGHIDEventTap, ev)
                    else:
                        pyautogui.scroll(amount, _pause=False)
    except KeyboardInterrupt:
        print("\nReceiver stopped.")
    finally:
        sock.close()


if __name__ == "__main__":
    main()

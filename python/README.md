# Windows Hand Gesture Mouse Controller

Control your Windows 10 or Windows 11 PC using hand gestures from your built-in webcam, powered by **Python 3**, **OpenCV**, **MediaPipe Hands**, and **Win32 / PyAutoGUI**.

## Features Built for Windows
- **Fast webcam startup**: Uses Windows DirectShow (`cv2.CAP_DSHOW`) so built-in laptop cameras open immediately.
- **High-DPI aware**: Calls `SetProcessDpiAwareness(2)` so cursor mapping stays accurate on 125%, 150%, and 200% Windows display scaling.
- **Smooth cursor tracking**: Velocity-adaptive smoothing removes jitter when aiming at small buttons while staying responsive on wide sweeps.
- **Comfortable center active zone**: Maps a center rectangle of the camera frame to your full screen so you never have to stretch your arm.

---

## Gesture Reference

| Gesture | Action |
| :--- | :--- |
| **Index finger up, move** | Moves cursor smoothly inside the center zone |
| **Quick pinch (Thumb + Index)** | Left click (with cooldown to prevent double-clicks) |
| **Pinch & hold (Thumb + Index)** | Click and drag; release pinch to drop |
| **Pinch (Thumb + Middle)** | Right click |
| **Two fingers up, move up/down** | Vertical scroll |
| **Closed fist (hold 0.55s)** | Pause / resume tracking |
| **Press `Q`** | Quit the preview window |

---

## Setup & Run on Windows

### 1. Prerequisites
- **Windows 10 or Windows 11** with a built-in or USB webcam.
- **Python 3.9 – 3.12** installed from [python.org](https://www.python.org/downloads/windows/) (check **"Add python.exe to PATH"** during installation; MediaPipe provides prebuilt wheels for Python 3.9–3.12).
- Ensure webcam access is enabled in **Windows Settings -> Privacy & security -> Camera**.

### 2. Quick Launch (Double-Click)
Double-click **`run_windows.bat`** in this folder. It automatically creates a virtual environment, installs `requirements.txt`, and starts `gesture_control.py`.

### 3. Manual PowerShell / Command Prompt Setup
```powershell
py -3.11 -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python gesture_control.py
```

### 4. Optional: Build a Standalone `.exe`
Run **`build_exe.bat`** or run:
```powershell
pip install pyinstaller
pyinstaller --onefile --name GestureMouseControl gesture_control.py
```
Your standalone Windows executable will be created at `dist\GestureMouseControl.exe`.

---

## Tuning Settings (`CONFIG` at top of `gesture_control.py`)

- `FRAME_MARGIN_X` / `FRAME_MARGIN_Y_TOP` / `FRAME_MARGIN_Y_BOTTOM`: Adjusts the center comfort box mapped to your full screen.
- `SMOOTHING_MIN` / `SMOOTHING_MAX`: Adjusts cursor smoothing (`0.15–0.22` for steady aiming; higher for faster response).
- `SENSITIVITY`: Multiplies cursor reach (`1.0` = exact box mapping, `> 1.0` = faster corner reach).
- `PINCH_THRESHOLD`: Pinch ratio relative to palm size (`0.28` = tighter pinch, `0.38` = easier pinch).
- `CLICK_COOLDOWN_SECONDS`: Prevents accidental double clicks (`0.40s` default).
- `USE_DSHOW_ON_WINDOWS`: Set `False` if your webcam driver prefers Windows Media Foundation over DirectShow.

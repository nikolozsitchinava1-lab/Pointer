# Hand Gesture Mac Controller

Control your Mac cursor using hand gestures from a built-in webcam powered by **Python 3**, **OpenCV**, **MediaPipe Hands**, and **PyAutoGUI / Quartz**.

Supports **two workflows**:
1. **Mac Standalone (`TARGET_MODE = "local"`)** — Run directly on your Mac using your MacBook's built-in webcam.
2. **Windows-to-Mac Bridge (`TARGET_MODE = "remote_mac"`)** — Run the webcam app on a Windows laptop/PC and stream low-latency gestures over Wi-Fi to your Mac.

---

## Gesture Reference

| Gesture | Action |
| :--- | :--- |
| **Index finger up, move** | Moves cursor smoothly within the center comfort zone |
| **Quick pinch (Thumb + Index)** | Left click (with cooldown to avoid double-triggers) |
| **Pinch & hold (Thumb + Index)** | Click and drag; release pinch to drop |
| **Pinch (Thumb + Middle)** | Right click |
| **Two fingers up, move up/down** | Vertical scroll |
| **Closed fist (hold 0.55s)** | Pause / resume tracking |
| **Press `Q`** | Quit the preview window |

---

## Option A: Run Directly on Your Mac

### 1. Prerequisites
- **Python 3.9 – 3.12** (MediaPipe prebuilt wheels work cleanly on 3.9–3.12).
- Terminal permissions on macOS:
  - **System Settings -> Privacy & Security -> Camera**: Enable Terminal / iTerm / VS Code.
  - **System Settings -> Privacy & Security -> Accessibility**: Enable Terminal / iTerm / VS Code (required for mouse movement & clicks).

### 2. Install & Run
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python gesture_control.py
```

---

## Option B: Run on Windows to Control Your Mac

### Step 1 — Start the Receiver on Your Mac
On your Mac:
```bash
python3 -m venv venv
source venv/bin/activate
pip install pyautogui pyobjc-framework-Quartz
python mac_receiver.py
```
The terminal will print your Mac's local IP address (for example `192.168.1.50`). Make sure Terminal has **Accessibility** permission on the Mac.

### Step 2 — Run the Webcam App on Windows
On your Windows PC (PowerShell or Command Prompt):
```powershell
py -3.11 -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```
Open `gesture_control.py` and set in the `CONFIG` section at the top:
```python
"TARGET_MODE": "remote_mac",
"REMOTE_MAC_HOST": "192.168.1.50",  # IP printed by mac_receiver.py
```
Then run:
```powershell
python gesture_control.py
```

### Optional: Package as a Windows `.exe`
```powershell
pip install pyinstaller
pyinstaller --onefile --name GestureMacControl gesture_control.py
```
Your standalone executable will be generated in `dist\GestureMacControl.exe`.

---

## Tuning Settings (`CONFIG` at top of `gesture_control.py`)

- `FRAME_MARGIN_X` / `FRAME_MARGIN_Y_TOP` / `FRAME_MARGIN_Y_BOTTOM`: Shrinks or expands the active box in the center of the camera frame mapped to your full screen.
- `SMOOTHING_MIN` / `SMOOTHING_MAX`: Adjusts cursor stabilization (`0.15–0.25` reduces jitter when aiming; higher values feel snappier).
- `SENSITIVITY`: Scales cursor reach speed (`1.0` = exact box mapping, `> 1.0` = faster reach).
- `PINCH_THRESHOLD`: Ratio relative to palm size (`0.28` requires a tighter pinch, `0.38` triggers earlier).
- `CLICK_COOLDOWN_SECONDS`: Prevents accidental double-clicks (`0.40s` default).
